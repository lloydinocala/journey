import { useEffect, useMemo, useState } from 'react'
import { supabase } from './utils/supabase'
import JourneyEmailComposer from './JourneyEmailComposer'
import JourneyAppointmentModal, { APPT_TYPES, CAL_THEME, TZ, canUseAdminCal, etDate, etTime, etToUtc, fmtPhone, label12, loadJourneyTeam } from './JourneyAppointmentModal'

// Journey Calendar — two calendars, each with its own colors so they're never mistaken for a job calendar:
//  • Customer calendar (teal): demos, lead and demo follow-ups, onboarding, support — everything with a
//    customer or prospect, including demo calls Clara and journey-hvac.com book. Seen by the Journey team.
//  • Admin calendar (rose, 🔒 private): vendor, outside and other administrative appointments. Seen only by
//    super admins and listed admin members (journey_admin_calendar_members).
// New appointments land on the right one by type (changeable in the form).
// Left shoulder "To schedule": demo requests, sign-ups waiting for onboarding, leads to call back, open
// follow-ups and anything saved as "not scheduled yet" — they stay until booked or closed. Drag a card onto the
// grid to book it there; drag a booked appointment to move it. "Just tell it" box: Claude fills in the form.
const H0 = 7, H1 = 19, PX = 52 // first hour, last hour, pixels per hour
const addDays = (s, n) => { const x = new Date(s + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const mondayOf = (s) => { const x = new Date(s + 'T12:00:00Z'); return addDays(s, -((x.getUTCDay() + 6) % 7)) }
const dayLabel = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const ago = (ts) => { const h = Math.round((Date.now() - new Date(ts).getTime()) / 3600e3); return h < 1 ? 'just now' : h < 24 ? `${h} hr waiting` : `${Math.round(h / 24)} day${h >= 48 ? 's' : ''} waiting` }
const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const minsOf = (d) => { const [h, m] = etTime(d).split(':').map(Number); return h * 60 + m }
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const LEAD_STATUS = { booked: { l: 'Booked', c: '#2F79C4' }, done: { l: 'Done', c: '#16A34A' }, no_answer: { l: 'No answer', c: '#D97706' }, canceled: { l: 'Canceled', c: '#94A3B8' } }
const FU_AS = { support: 'support', vendor: 'vendor', callback: 'lead_follow_up' }
const DEF_LEN = { demo: 60, setup: 60, vendor: 60, outside: 60, support: 30, lead_follow_up: 30, demo_follow_up: 30, re_engagement: 30, other: 60 }

export default function JourneyCalendar({ profile }) {
  const today = etDate(new Date())
  const narrow = typeof window !== 'undefined' && window.innerWidth < 900
  const [cal, setCal] = useState('customer')
  const [adminOk, setAdminOk] = useState(false)
  const [week, setWeek] = useState(() => mondayOf(today))
  const [dayIdx, setDayIdx] = useState(() => (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7)
  const [team, setTeam] = useState([])
  const [appts, setAppts] = useState([])
  const [calls, setCalls] = useState([])
  const [blocks, setBlocks] = useState([])
  const [tray, setTray] = useState(null)
  const [edit, setEdit] = useState(null)       // journey_appointments row or prefill → form
  const [lead, setLead] = useState(null)       // a booked demo call (sales_leads) → panel
  const [ask, setAsk] = useState('')
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const [dragOver, setDragOver] = useState(null)
  const T = CAL_THEME[cal]
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week])
  const shown = narrow ? [days[dayIdx]] : days
  const lloydId = team.find((t) => /lloyd/i.test(t.full_name || ''))?.id
  const nameOf = (id) => team.find((t) => t.id === (id || lloydId))?.full_name || 'Lloyd'

  useEffect(() => { loadJourneyTeam().then(setTeam); canUseAdminCal(profile).then(setAdminOk) }, [profile?.id])
  // Journey's standing Zoom link for demos and onboarding (goes into every confirmation and reminder).
  const [zoom, setZoom] = useState(null)
  const [zoomEdit, setZoomEdit] = useState(false)
  useEffect(() => { supabase.from('organizations').select('demo_meeting_url').eq('id', '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b').maybeSingle().then(({ data }) => setZoom(data?.demo_meeting_url || '')) }, [])
  const saveZoom = async (v) => {
    const url = v.trim()
    if (url && !/^https:\/\/([a-z0-9-]+\.)*zoom\.us\//i.test(url)) { setNote('That doesn’t look like a Zoom link (it should start with https:// and contain zoom.us).'); return }
    const { error } = await supabase.from('organizations').update({ demo_meeting_url: url || null }).eq('id', '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b')
    if (error) { setNote('Couldn’t save the Zoom link: ' + error.message); return }
    setZoom(url); setZoomEdit(false); setNote(url ? 'Zoom link saved — demos and onboarding confirmations and reminders now include it.' : 'Zoom link removed.')
  }

  const load = async () => {
    const from = etToUtc(days[0], '00:00').toISOString(), to = etToUtc(addDays(days[6], 1), '00:00').toISOString()
    const [{ data: a }, { data: c }, { data: b }] = await Promise.all([
      supabase.from('journey_appointments').select('*').neq('status', 'canceled').not('starts_at', 'is', null).gte('starts_at', from).lt('starts_at', to),
      supabase.from('sales_leads').select('id, kind, source, contact_name, company_name, phone, email, language, callback_at, callback_status, owner_id, notes, special_interests, team_size')
        .not('callback_at', 'is', null).neq('callback_status', 'canceled').gte('callback_at', from).lt('callback_at', to),
      supabase.from('sales_calendar_blocks').select('*').lt('starts_at', to).gt('ends_at', from),
    ])
    setAppts(a || []); setCalls(c || []); setBlocks(b || [])
  }
  const loadTray = async () => {
    const [{ data: leads }, { data: req }, { data: fus }, { data: linked }] = await Promise.all([
      supabase.from('sales_leads').select('id, kind, source, contact_name, company_name, phone, email, created_at, wants_followup, owner_id, special_interests, notes')
        .eq('status', 'new').is('callback_at', null).order('created_at', { ascending: true }).limit(200),
      supabase.from('journey_appointments').select('*').eq('status', 'requested').order('created_at', { ascending: true }),
      supabase.from('journey_followups').select('*').eq('status', 'open').is('appointment_id', null).order('due_date', { ascending: true }).limit(200),
      supabase.from('journey_appointments').select('sales_lead_id').not('sales_lead_id', 'is', null).neq('status', 'canceled'),
    ])
    const taken = new Set((linked || []).map((x) => x.sales_lead_id))
    const open = (leads || []).filter((l) => !taken.has(l.id))
    const reqC = (req || []).filter((r) => r.calendar !== 'admin').map((r) => ({ ...r, is_req: true }))
    setTray({
      demos: [...open.filter((l) => l.kind === 'demo'), ...reqC.filter((r) => r.type === 'demo')],
      onboarding: [...open.filter((l) => l.kind === 'signup'), ...reqC.filter((r) => r.type === 'setup')],
      leads: open.filter((l) => l.kind !== 'demo' && l.kind !== 'signup' && l.wants_followup !== false),
      other: reqC.filter((r) => r.type !== 'demo' && r.type !== 'setup'),
      followups: (fus || []).filter((r) => r.type !== 'vendor'),
      admin: [...(req || []).filter((r) => r.calendar === 'admin').map((r) => ({ ...r, is_req: true })), ...(fus || []).filter((r) => r.type === 'vendor').map((r) => ({ ...r, is_fu: true }))],
    })
  }
  const refresh = () => { load(); loadTray() }
  useEffect(() => { load() }, [week])
  useEffect(() => { loadTray() }, [])

  // ---- what's on the grid (only this calendar's items; blocked time shows on both) ----
  const items = useMemo(() => {
    const out = []
    for (const a of appts) {
      if ((a.calendar || 'customer') !== cal) continue
      const s = new Date(a.starts_at), t = APPT_TYPES[a.type] || APPT_TYPES.other
      out.push({ key: 'a' + a.id, appt: a, day: etDate(s), start: minsOf(s), len: a.duration_min, who: a.assigned_to, color: a.status === 'done' ? '#16A34A' : t.c,
        title: a.contact_name || a.company || t.l, sub: t.l + (a.company && a.contact_name ? ' · ' + a.company : ''), faded: a.status !== 'booked', open: () => setEdit(a) })
    }
    if (cal === 'customer') for (const c of calls) {
      const s = new Date(c.callback_at), onboarding = c.kind === 'signup'
      out.push({ key: 'c' + c.id, day: etDate(s), start: minsOf(s), len: 60, who: c.owner_id, color: c.callback_status === 'booked' || !c.callback_status ? (onboarding ? APPT_TYPES.setup.c : APPT_TYPES.demo.c) : LEAD_STATUS[c.callback_status]?.c,
        title: c.contact_name || c.company_name || 'Caller', sub: (onboarding ? 'Onboarding call' : 'Demo') + ' · ' + (String(c.source || '').startsWith('website') ? 'website' : 'Clara'),
        faded: c.callback_status && c.callback_status !== 'booked', open: () => setLead(c) })
    }
    for (const b of blocks) {
      const s = new Date(b.starts_at), e = new Date(b.ends_at)
      for (const d of days) {
        if (d < etDate(s) || d > etDate(e)) continue
        const st = d === etDate(s) ? minsOf(s) : H0 * 60, en = d === etDate(e) ? minsOf(e) : H1 * 60
        out.push({ key: 'b' + b.id + d, day: d, start: st, len: Math.max(15, en - st), who: lloydId, title: b.note || 'Blocked', sub: 'Blocked', block: true })
      }
    }
    return out
  }, [appts, calls, blocks, cal, team, days])

  const placed = (day) => {
    const list = items.filter((x) => x.day === day).sort((a, b) => a.start - b.start)
    const cols = []
    for (const it of list) {
      let c = cols.findIndex((end) => end <= it.start)
      if (c < 0) { c = cols.length; cols.push(0) }
      cols[c] = it.start + it.len; it.col = c
    }
    for (const it of list) it.cols = Math.max(1, ...list.filter((o) => o.start < it.start + it.len && it.start < o.start + o.len).map((o) => o.col + 1))
    return list
  }

  // Is this person free from..to? (their appointments on either calendar, their demo calls, Lloyd's blocked time)
  async function busyFor(person, from, to, skipId) {
    const who = person || lloydId
    const [{ data: a }, { data: s }, { data: b }] = await Promise.all([
      supabase.from('journey_appointments').select('id, assigned_to, starts_at, duration_min, contact_name').eq('status', 'booked').gt('starts_at', new Date(from.getTime() - 8 * 3600e3).toISOString()).lt('starts_at', to.toISOString()),
      supabase.from('sales_leads').select('owner_id, callback_at, contact_name').eq('callback_status', 'booked').gt('callback_at', new Date(from.getTime() - 3600e3).toISOString()).lt('callback_at', to.toISOString()),
      who === lloydId ? supabase.from('sales_calendar_blocks').select('note').lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString()).limit(1) : { data: [] },
    ])
    const hitA = (a || []).find((x) => x.id !== skipId && (x.assigned_to || lloydId) === who && new Date(x.starts_at).getTime() + x.duration_min * 60e3 > from.getTime())
    if (hitA) return hitA.contact_name || 'another appointment'
    const hitS = (s || []).find((x) => (x.owner_id || lloydId) === who && new Date(x.callback_at).getTime() + 3600e3 > from.getTime())
    if (hitS) return `a demo with ${hitS.contact_name || 'a caller'}`
    if (b && b[0]) return `blocked time (${b[0].note || 'blocked'})`
    return null
  }

  // ---- drag and drop ----
  const startDrag = (e, payload) => { e.dataTransfer.setData('text/plain', JSON.stringify(payload)); e.dataTransfer.effectAllowed = 'move' }
  async function drop(e, day, mins) {
    e.preventDefault(); setDragOver(null)
    let p; try { p = JSON.parse(e.dataTransfer.getData('text/plain')) } catch { return }
    const time = hhmm(mins)
    const from = etToUtc(day, time)
    const nowIso = new Date().toISOString()
    // Move a booked appointment.
    if (p.kind === 'move') {
      const a = appts.find((x) => x.id === p.id); if (!a) return
      const to = new Date(from.getTime() + a.duration_min * 60e3)
      const busy = await busyFor(a.assigned_to, from, to, a.id)
      if (busy && !window.confirm(`${nameOf(a.assigned_to)} already has ${busy} then. Move it anyway?`)) return
      await supabase.from('journey_appointments').update({ starts_at: from.toISOString(), updated_at: nowIso, confirm_sent_at: null, remind_day_sent_at: null, remind_hour_sent_at: null }).eq('id', a.id)
      setNote(`Moved ${a.contact_name || 'appointment'} to ${dayLabel(day)} ${label12(time)}.`); refresh(); return
    }
    // Book a waiting card right where it was dropped.
    const r = p.row
    const type = p.type
    const len = r.duration_min || DEF_LEN[type] || 60
    const person = r.assigned_to || r.owner_id || lloydId
    const to = new Date(from.getTime() + len * 60e3)
    const busy = await busyFor(person, from, to, r.is_req ? r.id : null)
    let assigned = person
    if (busy) {
      const free = team.find((t) => t.id !== person)
      const freeBusy = free ? await busyFor(free.id, from, to) : 'n/a'
      const msg = `${nameOf(person)} already has ${busy} then.` + (free && !freeBusy ? `\n\nOK = give it to ${free.full_name} (free then)\nCancel = don't book` : `\n\nBook it anyway?`)
      if (!window.confirm(msg)) return
      if (free && !freeBusy) assigned = free.id
    }
    let res
    if (r.is_req) {
      res = await supabase.from('journey_appointments').update({ starts_at: from.toISOString(), status: 'booked', assigned_to: assigned, updated_at: nowIso }).eq('id', r.id).select('id').single()
    } else {
      res = await supabase.from('journey_appointments').insert({
        type, calendar: p.calendar, starts_at: from.toISOString(), duration_min: len, status: 'booked', assigned_to: assigned, created_by: profile?.id || null,
        sales_lead_id: r.is_fu ? r.sales_lead_id || null : (p.lead ? r.id : r.sales_lead_id || null), customer_id: r.customer_id || null, followup_id: r.is_fu ? r.id : null,
        contact_name: r.contact_name || null, company: r.company_name || r.company || null, phone: String(r.phone || '').replace(/\D/g, '').slice(-10) || null, email: r.email || null,
        notes: (r.is_fu ? [r.title, r.notes] : [r.special_interests, r.notes]).filter(Boolean).join('\n').slice(0, 1500) || null, source: 'journey-calendar',
      }).select('id').single()
      if (!res.error && r.is_fu) await supabase.from('journey_followups').update({ appointment_id: res.data.id, updated_at: nowIso }).eq('id', r.id)
      if (!res.error && p.lead && type === 'demo') await supabase.from('sales_leads').update({ status: 'demo_booked', owner_id: assigned, updated_at: nowIso }).eq('id', r.id).eq('status', 'new')
    }
    if (res.error) { setNote('Couldn’t book that: ' + res.error.message); return }
    setNote(`Booked ${r.contact_name || r.company_name || r.company || r.title || 'it'} · ${(APPT_TYPES[type] || APPT_TYPES.other).l} · ${dayLabel(day)} ${label12(time)} with ${nameOf(assigned)}. Click it to change anything.`)
    refresh()
  }

  // ---- AI box ----
  async function fillIn() {
    if (!ask.trim() || asking) return
    setAsking(true); setNote('')
    const { data, error } = await supabase.functions.invoke('journey-calendar-ai', { body: { text: ask } })
    setAsking(false)
    const a = data?.appointment
    if (error || !a) { setNote(data?.error || 'Couldn’t read that. Try again, or use + New.'); return }
    setNote(a.explain || '')
    setEdit({ type: a.type, status: a.status || 'booked', day: a.day || '', time: a.time || '09:00', duration_min: a.duration_min, assigned_to: a.assigned_to || null,
      sales_lead_id: a.sales_lead_id || null, contact_name: a.contact_name || '', company: a.company || '', phone: a.phone || '', email: a.email || '',
      location: a.location || '', notes: [a.notes, `Booked from: “${ask.trim()}”`].filter(Boolean).join('\n') })
    setAsk('')
  }

  // ---- tray actions ----
  const scheduleLead = (l, type) => setEdit({ type, sales_lead_id: l.id, contact_name: l.contact_name || '', company: l.company_name || '', phone: l.phone || '', email: l.email || '',
    assigned_to: l.owner_id || null, notes: [l.special_interests, l.notes].filter(Boolean).join('\n').slice(0, 1500), day: addDays(today, 1), time: '10:00' })
  const scheduleFollowup = (r) => setEdit({ type: FU_AS[r.type] || 'other', followup_id: r.id,
    customer_id: r.customer_id, sales_lead_id: r.sales_lead_id, contact_name: r.contact_name || '', company: r.company || '', phone: r.phone || '', email: r.email || '',
    assigned_to: r.assigned_to || null, notes: r.title + (r.notes ? '\n' + r.notes : ''), day: r.due_date >= today ? r.due_date : addDays(today, 1), time: r.due_time ? r.due_time.slice(0, 5) : '10:00' })
  // ✕ on a waiting card asks: not interested (kept in Sales as Lost) or delete completely (tests, duplicates).
  const [removing, setRemoving] = useState(null)
  const closeLead = (l) => setRemoving(l)
  const markLost = async (l) => {
    await supabase.from('sales_leads').update({ status: 'lost', lost_reason: 'Closed from the Journey Calendar', updated_at: new Date().toISOString() }).eq('id', l.id)
    setRemoving(null); loadTray()
  }
  // Permanently remove a request: a saved-without-time appointment, or a Sales entry with every appointment booked from it.
  const deleteRequest = async (l) => {
    if (l.is_req) await supabase.from('journey_appointments').delete().eq('id', l.id)
    else {
      await supabase.from('journey_appointments').delete().eq('sales_lead_id', l.id)
      await supabase.from('sales_leads').delete().eq('id', l.id)
    }
    setRemoving(null); setNote(`Deleted ${l.contact_name || l.company_name || l.company || 'it'}.`); refresh()
  }
  const closeFollowup = async (r) => {
    await supabase.from('journey_followups').update({ status: 'done', done_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', r.id)
    loadTray()
  }

  const Card = ({ color, title, sub, meta, onOpen, onClose, closeLabel, drag }) => (
    <div draggable={!narrow} onDragStart={(e) => startDrag(e, drag)} onClick={onOpen} title="Drag onto the calendar to book it there, or click to open the form"
      style={{ background: '#fff', border: `1px solid ${T.line}`, borderLeft: `5px solid ${color}`, borderRadius: 8, padding: '7px 9px', marginBottom: 6, cursor: narrow ? 'pointer' : 'grab', boxShadow: '0 1px 2px rgba(0,0,0,.06)' }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
          {sub && <div style={{ fontSize: 12, color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</div>}
          <div style={{ fontSize: 11.5, color: '#94A3B8' }}>{meta}</div>
        </div>
        {onClose && <button onClick={(e) => { e.stopPropagation(); onClose() }} title={closeLabel} style={{ border: 'none', background: 'none', color: '#94A3B8', cursor: 'pointer', fontSize: 15, padding: 0 }}>✕</button>}
      </div>
    </div>
  )
  const Section = ({ label, color, list, render }) => list.length > 0 && (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.4, color, textTransform: 'uppercase', marginBottom: 5 }}>{label} ({list.length})</div>
      {list.map(render)}
    </div>
  )
  const leadSub = (l) => [l.company_name || l.company, (l.contact_name || l.company_name || l.company) ? fmtPhone(l.phone) : ''].filter(Boolean).join(' · ')
  const src = (l) => l.is_req ? 'saved, no time yet' : String(l.source || '').startsWith('website') ? 'website' : l.source === 'clara' || !l.source ? 'Clara' : l.source
  const leadCard = (l, type, color, meta, closable) => <Card key={l.id} color={color} title={l.contact_name || l.company_name || l.company || fmtPhone(l.phone) || 'Request'} sub={leadSub(l)} meta={meta}
    drag={{ row: l, type, calendar: 'customer', lead: !l.is_req }} onOpen={() => l.is_req ? setEdit(l) : scheduleLead(l, type)}
    onClose={() => closeLead(l)} closeLabel="Remove — not interested, or delete a test" />

  const trayList = tray ? (cal === 'customer' ? [...tray.demos, ...tray.onboarding, ...tray.leads, ...tray.followups, ...tray.other] : tray.admin) : []
  const shoulder = (
    <div style={{ flex: narrow ? 'none' : '0 0 250px', width: narrow ? '100%' : 250, background: T.tint, border: `1px solid ${T.line}`, borderTop: `5px solid ${T.main}`, borderRadius: 10, padding: 10, alignSelf: 'flex-start', maxHeight: narrow ? 'none' : (H1 - H0) * PX + 40, overflowY: 'auto' }}>
      <div style={{ fontWeight: 800, color: T.text, marginBottom: 2 }}>To schedule {tray ? `(${trayList.length})` : ''}</div>
      {!narrow && <div style={{ fontSize: 11.5, color: T.text, opacity: 0.75, marginBottom: 8 }}>Drag a card onto the calendar to book it.</div>}
      {!tray && <div style={{ color: '#94A3B8', fontSize: 13 }}>Loading…</div>}
      {tray && trayList.length === 0 && <div style={{ color: '#64748B', fontSize: 13 }}>{cal === 'customer' ? 'Nothing waiting. New demo requests, sign-ups and leads land here until they’re booked.' : 'Nothing waiting. Admin appointments saved without a time, and vendor follow-ups, land here.'}</div>}
      {tray && cal === 'customer' && <>
        <Section label="Demo requests" color={APPT_TYPES.demo.c} list={tray.demos} render={(l) => leadCard(l, 'demo', APPT_TYPES.demo.c, `${src(l)} · ${ago(l.created_at)}`, true)} />
        <Section label="Onboarding to book" color={APPT_TYPES.setup.c} list={tray.onboarding} render={(l) => leadCard(l, 'setup', APPT_TYPES.setup.c, `${l.is_req ? 'saved, no time yet' : 'signed up'} · ${ago(l.created_at)}`, false)} />
        <Section label="Leads to call back" color={APPT_TYPES.lead_follow_up.c} list={tray.leads} render={(l) => leadCard(l, 'lead_follow_up', APPT_TYPES.lead_follow_up.c, `${src(l)} · ${ago(l.created_at)}`, true)} />
        <Section label="Follow-ups" color={APPT_TYPES.demo_follow_up.c} list={tray.followups} render={(r) => <Card key={r.id} color={APPT_TYPES.demo_follow_up.c} title={r.title || r.contact_name || 'Follow-up'} sub={[r.contact_name, r.company].filter(Boolean).join(' · ')} meta={`due ${dayLabel(r.due_date)}${r.due_date < today ? ' · overdue' : ''}`}
          drag={{ row: { ...r, is_fu: true }, type: FU_AS[r.type] || 'demo_follow_up', calendar: 'customer' }} onOpen={() => scheduleFollowup(r)} onClose={() => closeFollowup(r)} closeLabel="Done — no appointment needed" />} />
        <Section label="Saved, no time yet" color="#475569" list={tray.other} render={(r) => <Card key={r.id} color={(APPT_TYPES[r.type] || APPT_TYPES.other).c} title={r.contact_name || r.company || 'Appointment'} sub={(APPT_TYPES[r.type] || APPT_TYPES.other).l} meta={ago(r.created_at)}
          drag={{ row: r, type: r.type, calendar: 'customer' }} onOpen={() => setEdit(r)} />} />
      </>}
      {tray && cal === 'admin' && <Section label="Admin, no time yet" color={T.main} list={tray.admin} render={(r) => <Card key={r.id} color={(APPT_TYPES[r.is_fu ? 'vendor' : r.type] || APPT_TYPES.other).c} title={r.is_fu ? (r.title || r.contact_name || 'Vendor') : (r.contact_name || r.company || 'Appointment')}
        sub={r.is_fu ? [r.contact_name, r.company].filter(Boolean).join(' · ') : (APPT_TYPES[r.type] || APPT_TYPES.other).l} meta={r.is_fu ? `due ${dayLabel(r.due_date)}` : ago(r.created_at)}
        drag={{ row: r, type: r.is_fu ? 'vendor' : r.type, calendar: 'admin' }} onOpen={() => r.is_fu ? scheduleFollowup(r) : setEdit(r)} onClose={r.is_fu ? () => closeFollowup(r) : null} closeLabel="Done — no appointment needed" />} />}
    </div>
  )

  const nowMin = minsOf(new Date())
  const tab = (c) => (
    <button key={c} onClick={() => setCal(c)} style={{ border: `2px solid ${CAL_THEME[c].main}`, background: cal === c ? CAL_THEME[c].main : '#fff', color: cal === c ? '#fff' : CAL_THEME[c].main, borderRadius: 10, padding: '6px 16px', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>
      {c === 'admin' ? '🔒 Admin' : 'Customer'}
    </button>
  )
  return (
    <div className="page-container" style={{ maxWidth: 1500 }}>
      <div style={{ background: `linear-gradient(90deg, ${T.main}, ${T.main}cc)`, color: '#fff', borderRadius: 12, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <h2 style={{ margin: 0, marginRight: 8, color: '#fff' }}>Journey · {T.l}</h2>
        <button className="btn" onClick={() => setWeek(addDays(week, -7))}>‹</button>
        <button className="btn" onClick={() => { setWeek(mondayOf(today)); setDayIdx((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7) }}>Today</button>
        <button className="btn" onClick={() => setWeek(addDays(week, 7))}>›</button>
        <span style={{ fontWeight: 700 }}>{dayLabel(days[0])} – {dayLabel(days[6])}</span>
        <span style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 6, background: '#fff', borderRadius: 12, padding: 3 }}>{tab('customer')}{adminOk && tab('admin')}</div>
        <button className="btn" style={{ fontWeight: 800 }} onClick={() => setEdit({ type: cal === 'admin' ? 'outside' : 'demo', calendar: cal, day: today, time: '10:00' })}>+ New</button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
        <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fillIn()}
          placeholder="Just tell it: “Demo with Dave at Bocala Thursday 2pm” · “Onboard Sunshine Air next available” · “Ferguson rep visit Friday 10am at the office”"
          style={{ flex: 1, padding: '10px 12px', border: `2px solid ${T.main}`, background: T.tint, borderRadius: 10, fontSize: 14 }} />
        <button className="btn btn-primary" style={{ background: T.main, borderColor: T.main, color: '#fff', whiteSpace: 'nowrap' }} disabled={asking || !ask.trim()} onClick={fillIn}>{asking ? 'Working…' : '✨ Fill it in'}</button>
      </div>
      {cal === 'customer' && zoom !== null && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, marginBottom: 4 }}>
          <span style={{ fontWeight: 700, color: T.text }}>🎥 Demo Zoom link:</span>
          {zoomEdit
            ? <><input defaultValue={zoom} id="jc-zoom" placeholder="Paste the Zoom invite link (https://…zoom.us/j/…)" style={{ flex: 1, minWidth: 260, padding: '5px 8px', border: `1.5px solid ${T.main}`, borderRadius: 6 }} />
                <button className="btn" onClick={() => saveZoom(document.getElementById('jc-zoom').value)}>Save</button><button className="btn" onClick={() => setZoomEdit(false)}>Cancel</button></>
            : <>{zoom ? <a href={zoom} target="_blank" rel="noreferrer" style={{ color: T.main }}>{zoom.length > 60 ? zoom.slice(0, 60) + '…' : zoom}</a> : <span style={{ color: '#B45309', fontWeight: 600 }}>not set — confirmations say you’ll call them</span>}
                {profile?.role === 'super_admin' && <button className="btn" style={{ padding: '2px 10px' }} onClick={() => setZoomEdit(true)}>{zoom ? 'Change' : 'Add link'}</button>}</>}
        </div>
      )}
      <div style={{ fontSize: 13, color: T.text, minHeight: 18, marginBottom: 6, fontWeight: 600 }}>{note}</div>

      <div style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: 12 }}>
        {shoulder}
        <div style={{ flex: 1, minWidth: 0 }}>
          {narrow && (
            <div style={{ display: 'flex', gap: 4, marginBottom: 6, overflowX: 'auto' }}>
              {days.map((d, i) => <button key={d} onClick={() => setDayIdx(i)} className="btn" style={{ background: i === dayIdx ? T.main : '#fff', color: i === dayIdx ? '#fff' : T.text, padding: '4px 8px', fontSize: 12 }}>{dayLabel(d)}</button>)}
            </div>
          )}
          <div style={{ display: 'flex', border: `2px solid ${T.main}`, borderRadius: 10, overflow: 'hidden', background: T.tint }}>
            <div style={{ width: 46, flex: '0 0 46px', borderRight: `1px solid ${T.line}`, background: T.soft }}>
              <div style={{ height: 32, background: T.main }} />
              {Array.from({ length: H1 - H0 }, (_, i) => <div key={i} style={{ height: PX, fontSize: 11, color: T.text, textAlign: 'right', paddingRight: 5, borderTop: `1px solid ${T.line}` }}>{label12(`${String(H0 + i).padStart(2, '0')}:00`).replace(':00 ', ' ')}</div>)}
            </div>
            {shown.map((d) => {
              const weekend = [5, 6].includes((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)
              return (
                <div key={d} style={{ flex: 1, minWidth: 0, borderRight: `1px solid ${T.line}` }}>
                  <div style={{ height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12.5, fontWeight: 800, background: d === today ? T.text : T.main, color: '#fff', borderBottom: `1px solid ${T.line}` }}>{d === today ? '● ' : ''}{dayLabel(d)}</div>
                  <div style={{ position: 'relative', height: (H1 - H0) * PX, background: weekend ? T.soft : '#fff' }}>
                    {Array.from({ length: (H1 - H0) * 2 }, (_, i) => {
                      const m = H0 * 60 + i * 30, k = d + m
                      return (
                        <div key={i} onClick={() => setEdit({ type: cal === 'admin' ? 'outside' : 'demo', calendar: cal, day: d, time: hhmm(m) })}
                          onDragOver={(e) => { e.preventDefault(); if (dragOver !== k) setDragOver(k) }} onDragLeave={() => setDragOver((x) => (x === k ? null : x))} onDrop={(e) => drop(e, d, m)}
                          style={{ position: 'absolute', left: 0, right: 0, top: i * PX / 2, height: PX / 2, borderTop: i % 2 ? `1px dashed ${T.tint}` : `1px solid ${T.line}`, cursor: 'copy', background: dragOver === k ? T.soft : 'transparent', outline: dragOver === k ? `2px dashed ${T.main}` : 'none' }} title="Click or drop here to book" />
                      )
                    })}
                    {d === today && nowMin > H0 * 60 && nowMin < H1 * 60 && <div style={{ position: 'absolute', left: 0, right: 0, top: (nowMin - H0 * 60) * PX / 60, borderTop: '2px solid #DC2626', zIndex: 3, pointerEvents: 'none' }} />}
                    {placed(d).map((it) => {
                      const top = Math.max(0, (it.start - H0 * 60) * PX / 60), h = Math.max(20, it.len * PX / 60 - 2)
                      const movable = !!it.appt && !narrow
                      return (
                        <div key={it.key} onClick={it.open} draggable={movable} onDragStart={movable ? (e) => startDrag(e, { kind: 'move', id: it.appt.id }) : undefined}
                          title={`${it.title} — ${it.sub} — ${nameOf(it.who)}${movable ? ' (drag to move)' : ''}`}
                          style={{ position: 'absolute', top, height: h, left: `calc(${(100 / it.cols) * it.col}% + 2px)`, width: `calc(${100 / it.cols}% - 4px)`, zIndex: 2,
                            background: it.block ? 'repeating-linear-gradient(45deg,#F1F5F9,#F1F5F9 6px,#E2E8F0 6px,#E2E8F0 12px)' : it.color, opacity: it.faded ? 0.55 : 1,
                            color: it.block ? '#475569' : '#fff', borderRadius: 6, padding: '2px 5px', fontSize: 11.5, lineHeight: 1.25, overflow: 'hidden', cursor: it.block ? 'default' : movable ? 'grab' : 'pointer', boxShadow: it.block ? 'none' : '0 1px 3px rgba(0,0,0,.2)' }}>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            {!it.block && <span style={{ background: '#fff', color: it.color, borderRadius: 999, fontSize: 9.5, fontWeight: 800, padding: '0 4px' }}>{initials(nameOf(it.who))}</span>}
                            <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.title}</b>
                          </div>
                          {h > 30 && <div style={{ opacity: 0.92, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label12(hhmm(it.start))} · {it.sub}</div>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8, fontSize: 12, color: '#475569' }}>
            {Object.entries(APPT_TYPES).map(([k, v]) => <span key={k}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: v.c, marginRight: 4 }} />{v.l}</span>)}
            <span>Times are Eastern. Click an empty spot, or drop a card, to book there.</span>
          </div>
        </div>
      </div>

      {edit && <JourneyAppointmentModal appt={edit} profile={profile} onClose={() => setEdit(null)} onSaved={refresh} />}
      {removing && (
        <div onClick={() => setRemoving(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(440px, 92vw)', borderTop: `6px solid ${T.main}` }}>
            <h3 style={{ marginTop: 0, color: T.text }}>Remove {removing.contact_name || removing.company_name || removing.company || 'this request'}?</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {!removing.is_req && <button className="btn" onClick={() => markLost(removing)}>Not interested — keep it in Sales as Lost</button>}
              <button className="btn" style={{ color: '#B42318', borderColor: '#FCA5A5' }} onClick={() => deleteRequest(removing)}>🗑 Delete completely (tests, duplicates) — can’t be undone</button>
              <button className="btn" onClick={() => setRemoving(null)}>Keep it</button>
            </div>
          </div>
        </div>
      )}
      {lead && <LeadCallPanel c={lead} team={team} lloydId={lloydId} onClose={() => setLead(null)} onSaved={() => { setLead(null); refresh() }} />}
    </div>
  )
}

// A demo or onboarding call booked by Clara or on journey-hvac.com (lives in sales_leads, keeps its own reminders).
function LeadCallPanel({ c, team, lloydId, onClose, onSaved }) {
  const [owner, setOwner] = useState(c.owner_id || lloydId || '')
  const [mail, setMail] = useState(false)
  const [busy, setBusy] = useState(false)
  const save = async (patch) => {
    setBusy(true)
    await supabase.from('sales_leads').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', c.id)
    setBusy(false); onSaved()
  }
  const s = new Date(c.callback_at)
  const T = CAL_THEME.customer
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(520px, 94vw)', maxHeight: '90vh', overflowY: 'auto', borderTop: `6px solid ${T.main}` }}>
        <h3 style={{ marginTop: 0, color: T.text }}>{c.kind === 'signup' ? 'Onboarding call' : 'Demo'} · {c.contact_name || c.company_name || 'Caller'}</h3>
        <div style={{ fontSize: 14, lineHeight: 1.6 }}>
          <div><b>{s.toLocaleString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</b> (1 hour, Eastern)</div>
          {c.company_name && <div>Company: {c.company_name}</div>}
          {c.phone && <div>Phone: <a href={`tel:${c.phone}`}>{fmtPhone(c.phone)}</a></div>}
          {c.email && <div>Email: {c.email} <button className="btn" style={{ marginLeft: 6, padding: '2px 10px' }} onClick={() => setMail(true)}>✉ Email confirmation</button></div>}
          {c.team_size && <div>Team size: {c.team_size}</div>}
          {c.language && c.language !== 'English' && <div>Language: {c.language}</div>}
          <div>Booked by: {String(c.source || '').startsWith('website') ? 'journey-hvac.com' : 'Clara'} · Status: {LEAD_STATUS[c.callback_status || 'booked']?.l}</div>
          {(c.special_interests || c.notes) && <div style={{ whiteSpace: 'pre-wrap', background: T.tint, borderRadius: 8, padding: 8, marginTop: 6, fontSize: 13 }}>{[c.special_interests, c.notes].filter(Boolean).join('\n')}</div>}
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, fontWeight: 600, color: '#475569', marginTop: 12 }}>Who takes it
          <select value={owner} onChange={(e) => setOwner(e.target.value)}>{team.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select>
        </label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <button className="btn btn-primary" disabled={busy} onClick={() => save({ owner_id: owner || null })}>Save</button>
          <button className="btn" disabled={busy} onClick={() => save({ owner_id: owner || null, callback_status: 'done', status: c.kind === 'demo' ? 'demo_done' : undefined })}>✓ Done</button>
          <button className="btn" disabled={busy} onClick={() => save({ callback_status: 'no_answer' })}>No answer</button>
          <button className="btn" disabled={busy} onClick={() => window.confirm('Cancel this call? Its reminders stop, and the request goes back to "To schedule".') && save({ callback_status: 'canceled', callback_at: null, status: 'new' })}>Cancel / reschedule</button>
          <button className="btn" onClick={onClose}>Close</button>
          <button className="btn" style={{ marginLeft: 'auto', color: '#B42318', borderColor: '#FCA5A5' }} disabled={busy} onClick={async () => {
            if (!window.confirm(`Delete ${c.contact_name || c.company_name || 'this booking'} completely? It comes off the calendar and out of Sales, and its reminders stop. It can't be undone.`)) return
            setBusy(true)
            await supabase.from('journey_appointments').delete().eq('sales_lead_id', c.id)
            await supabase.from('sales_leads').delete().eq('id', c.id)
            setBusy(false); onSaved()
          }}>🗑 Delete</button>
        </div>
        {mail && <JourneyEmailComposer to={c.email} name={c.contact_name || c.company_name} salesLeadId={c.id} start="confirm" onClose={() => setMail(false)} />}
        <div style={{ fontSize: 12, color: '#64748B', marginTop: 8 }}>To move it, choose Cancel / reschedule: it goes back to "To schedule" on the left, where you drag it to the new time.</div>
      </div>
    </div>
  )
}
