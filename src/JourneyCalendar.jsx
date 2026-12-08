import { useEffect, useMemo, useState } from 'react'
import { supabase } from './utils/supabase'
import JourneyAppointmentModal, { APPT_TYPES, TZ, etDate, etTime, etToUtc, fmtPhone, label12, loadJourneyTeam } from './JourneyAppointmentModal'

// Journey Calendar — the one place the Journey team schedules everything Journey does:
// demos, lead and demo follow-ups, onboarding, support, vendor and other outside appointments.
//  • Left shoulder "To schedule": demo requests, sign-ups waiting for onboarding, leads to call back,
//    open follow-ups and anything saved as "not scheduled yet". They stay there until booked or closed.
//  • Week grid (7 AM–7 PM Eastern): Journey appointments, demo calls booked by Clara or journey-hvac.com,
//    and Lloyd's blocked time. Filter by team member; click an empty spot to book there.
//  • "Just tell it" box: type a sentence, Claude fills in the appointment (person, time, linked lead), you confirm.
const H0 = 7, H1 = 19, PX = 52 // first hour, last hour, pixels per hour
const addDays = (s, n) => { const x = new Date(s + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const mondayOf = (s) => { const x = new Date(s + 'T12:00:00Z'); return addDays(s, -((x.getUTCDay() + 6) % 7)) }
const dayLabel = (s) => new Date(s + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
const ago = (ts) => { const h = Math.round((Date.now() - new Date(ts).getTime()) / 3600e3); return h < 1 ? 'just now' : h < 24 ? `${h} hr waiting` : `${Math.round(h / 24)} day${h >= 48 ? 's' : ''} waiting` }
const initials = (n) => String(n || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
const minsOf = (d) => { const [h, m] = etTime(d).split(':').map(Number); return h * 60 + m }
const LEAD_STATUS = { booked: { l: 'Booked', c: '#2F79C4' }, done: { l: 'Done', c: '#16A34A' }, no_answer: { l: 'No answer', c: '#D97706' }, canceled: { l: 'Canceled', c: '#94A3B8' } }

export default function JourneyCalendar({ profile }) {
  const today = etDate(new Date())
  const narrow = typeof window !== 'undefined' && window.innerWidth < 900
  const [week, setWeek] = useState(() => mondayOf(today))
  const [dayIdx, setDayIdx] = useState(() => (new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7)
  const [who, setWho] = useState('all')
  const [team, setTeam] = useState([])
  const [appts, setAppts] = useState([])
  const [calls, setCalls] = useState([])
  const [blocks, setBlocks] = useState([])
  const [tray, setTray] = useState(null)
  const [edit, setEdit] = useState(null)       // journey_appointments row or prefill → modal
  const [lead, setLead] = useState(null)       // a booked demo call (sales_leads) → panel
  const [ask, setAsk] = useState('')
  const [asking, setAsking] = useState(false)
  const [aiNote, setAiNote] = useState('')
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week])
  const shown = narrow ? [days[dayIdx]] : days
  const lloydId = team.find((t) => /lloyd/i.test(t.full_name || ''))?.id
  const nameOf = (id) => team.find((t) => t.id === (id || lloydId))?.full_name || 'Lloyd'
  const colorOf = (id) => team.find((t) => t.id === (id || lloydId))?.calendar_color || '#0C2E44'

  useEffect(() => { loadJourneyTeam().then(setTeam) }, [])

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
    setTray({
      demos: [...open.filter((l) => l.kind === 'demo'), ...(req || []).filter((r) => r.type === 'demo').map((r) => ({ ...r, is_req: true }))],
      onboarding: [...open.filter((l) => l.kind === 'signup'), ...(req || []).filter((r) => r.type === 'setup').map((r) => ({ ...r, is_req: true }))],
      leads: open.filter((l) => l.kind !== 'demo' && l.kind !== 'signup' && l.wants_followup !== false),
      other: (req || []).filter((r) => r.type !== 'demo' && r.type !== 'setup').map((r) => ({ ...r, is_req: true })),
      followups: fus || [],
    })
  }
  const refresh = () => { load(); loadTray() }
  useEffect(() => { load() }, [week])
  useEffect(() => { loadTray() }, [])

  // ---- what's on the grid ----
  const items = useMemo(() => {
    const out = []
    for (const a of appts) {
      const s = new Date(a.starts_at), t = APPT_TYPES[a.type] || APPT_TYPES.other
      out.push({ key: 'a' + a.id, day: etDate(s), start: minsOf(s), len: a.duration_min, who: a.assigned_to, color: a.status === 'done' ? '#16A34A' : t.c,
        title: a.contact_name || a.company || t.l, sub: t.l + (a.company && a.contact_name ? ' · ' + a.company : ''), faded: a.status !== 'booked', open: () => setEdit(a) })
    }
    for (const c of calls) {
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
        out.push({ key: 'b' + b.id + d, day: d, start: st, len: Math.max(15, en - st), who: lloydId, color: '#94A3B8', title: b.note || 'Blocked', sub: 'Blocked', block: true })
      }
    }
    return out.filter((x) => who === 'all' || (x.who || lloydId) === who)
  }, [appts, calls, blocks, who, team, days])

  // Side-by-side layout when items overlap in a day.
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

  // ---- AI box ----
  async function fillIn() {
    if (!ask.trim() || asking) return
    setAsking(true); setAiNote('')
    const { data, error } = await supabase.functions.invoke('journey-calendar-ai', { body: { text: ask } })
    setAsking(false)
    const a = data?.appointment
    if (error || !a) { setAiNote(data?.error || 'Couldn’t read that. Try again, or use + New.'); return }
    setAiNote(a.explain || '')
    setEdit({ type: a.type, status: a.status || 'booked', day: a.day || '', time: a.time || '09:00', duration_min: a.duration_min, assigned_to: a.assigned_to || null,
      sales_lead_id: a.sales_lead_id || null, contact_name: a.contact_name || '', company: a.company || '', phone: a.phone || '', email: a.email || '',
      location: a.location || '', notes: [a.notes, `Booked from: “${ask.trim()}”`].filter(Boolean).join('\n') })
    setAsk('')
  }

  // ---- tray actions ----
  const scheduleLead = (l, type) => setEdit({ type, sales_lead_id: l.id, contact_name: l.contact_name || '', company: l.company_name || '', phone: l.phone || '', email: l.email || '',
    assigned_to: l.owner_id || null, notes: [l.special_interests, l.notes].filter(Boolean).join('\n').slice(0, 1500), day: addDays(today, 1), time: '10:00' })
  const scheduleFollowup = (r) => setEdit({ type: r.type === 'support' ? 'support' : r.type === 'vendor' ? 'vendor' : r.type === 'callback' ? 'lead_follow_up' : 'other', followup_id: r.id,
    customer_id: r.customer_id, sales_lead_id: r.sales_lead_id, contact_name: r.contact_name || '', company: r.company || '', phone: r.phone || '', email: r.email || '',
    assigned_to: r.assigned_to || null, notes: r.title + (r.notes ? '\n' + r.notes : ''), day: r.due_date >= today ? r.due_date : addDays(today, 1), time: r.due_time ? r.due_time.slice(0, 5) : '10:00' })
  const closeLead = async (l) => {
    if (!window.confirm(`Take ${l.contact_name || l.company_name || 'this request'} off the list? (Marks it Lost.)`)) return
    await supabase.from('sales_leads').update({ status: 'lost', lost_reason: 'Closed from the Journey Calendar', updated_at: new Date().toISOString() }).eq('id', l.id)
    loadTray()
  }
  const closeFollowup = async (r) => {
    await supabase.from('journey_followups').update({ status: 'done', done_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', r.id)
    loadTray()
  }

  const trayCount = tray ? tray.demos.length + tray.onboarding.length + tray.leads.length + tray.other.length + tray.followups.length : 0
  const Card = ({ color, title, sub, meta, onOpen, onClose, closeLabel }) => (
    <div style={{ borderLeft: `4px solid ${color}`, background: '#fff', border: '1px solid #E2E8F0', borderLeftWidth: 4, borderLeftColor: color, borderRadius: 8, padding: '7px 9px', marginBottom: 6, cursor: 'pointer' }} onClick={onOpen} title="Click to schedule">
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

  const shoulder = (
    <div style={{ flex: narrow ? 'none' : '0 0 250px', width: narrow ? '100%' : 250, background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: 10, alignSelf: 'flex-start', maxHeight: narrow ? 'none' : (H1 - H0) * PX + 40, overflowY: 'auto' }}>
      <div style={{ fontWeight: 800, color: '#0C2E44', marginBottom: 8 }}>To schedule {tray ? `(${trayCount})` : ''}</div>
      {!tray && <div style={{ color: '#94A3B8', fontSize: 13 }}>Loading…</div>}
      {tray && trayCount === 0 && <div style={{ color: '#64748B', fontSize: 13 }}>Nothing waiting. New demo requests, sign-ups and leads land here until they're booked.</div>}
      {tray && <>
        <Section label="Demo requests" color={APPT_TYPES.demo.c} list={tray.demos} render={(l) => <Card key={l.id} color={APPT_TYPES.demo.c} title={l.contact_name || l.company_name || l.company || 'Demo request'} sub={leadSub(l)} meta={`${src(l)} · ${ago(l.created_at)}`}
          onOpen={() => l.is_req ? setEdit(l) : scheduleLead(l, 'demo')} onClose={l.is_req ? null : () => closeLead(l)} closeLabel="Not interested — take off the list" />} />
        <Section label="Onboarding to book" color={APPT_TYPES.setup.c} list={tray.onboarding} render={(l) => <Card key={l.id} color={APPT_TYPES.setup.c} title={l.contact_name || l.company_name || l.company || 'New subscriber'} sub={leadSub(l)} meta={`${l.is_req ? 'saved, no time yet' : 'signed up'} · ${ago(l.created_at)}`}
          onOpen={() => l.is_req ? setEdit(l) : scheduleLead(l, 'setup')} />} />
        <Section label="Leads to call back" color={APPT_TYPES.lead_follow_up.c} list={tray.leads} render={(l) => <Card key={l.id} color={APPT_TYPES.lead_follow_up.c} title={l.contact_name || l.company_name || fmtPhone(l.phone) || 'Caller'} sub={leadSub(l)} meta={`${src(l)} · ${ago(l.created_at)}`}
          onOpen={() => scheduleLead(l, 'lead_follow_up')} onClose={() => closeLead(l)} closeLabel="Not a lead — take off the list" />} />
        <Section label="Follow-ups" color={APPT_TYPES.demo_follow_up.c} list={tray.followups} render={(r) => <Card key={r.id} color={APPT_TYPES.demo_follow_up.c} title={r.title || r.contact_name || 'Follow-up'} sub={[r.contact_name, r.company].filter(Boolean).join(' · ')} meta={`due ${dayLabel(r.due_date)}${r.due_date < today ? ' · overdue' : ''}`}
          onOpen={() => scheduleFollowup(r)} onClose={() => closeFollowup(r)} closeLabel="Done — no appointment needed" />} />
        <Section label="Other, no time yet" color="#475569" list={tray.other} render={(r) => <Card key={r.id} color={(APPT_TYPES[r.type] || APPT_TYPES.other).c} title={r.contact_name || r.company || 'Appointment'} sub={(APPT_TYPES[r.type] || APPT_TYPES.other).l} meta={ago(r.created_at)} onOpen={() => setEdit(r)} />} />
      </>}
    </div>
  )

  const nowMin = minsOf(new Date())
  return (
    <div className="page-container" style={{ maxWidth: 1500 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <h2 style={{ margin: 0, marginRight: 8 }}>Journey Calendar</h2>
        <button className="btn" onClick={() => setWeek(addDays(week, -7))}>‹</button>
        <button className="btn" onClick={() => { setWeek(mondayOf(today)); setDayIdx((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7) }}>Today</button>
        <button className="btn" onClick={() => setWeek(addDays(week, 7))}>›</button>
        <span style={{ fontWeight: 700, color: '#475569' }}>{dayLabel(days[0])} – {dayLabel(days[6])}</span>
        <span style={{ flex: 1 }} />
        {[['all', 'Everyone'], ...team.map((t) => [t.id, t.full_name])].map(([id, l]) => (
          <button key={id} onClick={() => setWho(id)} style={{ border: '1.5px solid ' + (id === 'all' ? '#0C2E44' : colorOf(id)), background: who === id ? (id === 'all' ? '#0C2E44' : colorOf(id)) : '#fff', color: who === id ? '#fff' : '#0C2E44', borderRadius: 999, padding: '4px 12px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{l}</button>
        ))}
        <button className="btn btn-primary" onClick={() => setEdit({ type: 'demo', day: today, time: '10:00' })}>+ New</button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
        <input value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fillIn()}
          placeholder="Just tell it: “Demo with Dave at Bocala Thursday 2pm” · “Marlene onboards Sunshine Air next available” · “Ferguson rep visit Friday 10am at the office”"
          style={{ flex: 1, padding: '10px 12px', border: '1.5px solid #7C3AED', borderRadius: 10, fontSize: 14 }} />
        <button className="btn btn-primary" style={{ background: '#7C3AED', borderColor: '#7C3AED', whiteSpace: 'nowrap' }} disabled={asking || !ask.trim()} onClick={fillIn}>{asking ? 'Working…' : '✨ Fill it in'}</button>
      </div>
      <div style={{ fontSize: 12.5, color: '#7C3AED', minHeight: 18, marginBottom: 6 }}>{aiNote}</div>

      <div style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: 12 }}>
        {shoulder}
        <div style={{ flex: 1, minWidth: 0 }}>
          {narrow && (
            <div style={{ display: 'flex', gap: 4, marginBottom: 6, overflowX: 'auto' }}>
              {days.map((d, i) => <button key={d} onClick={() => setDayIdx(i)} className="btn" style={{ background: i === dayIdx ? '#0C2E44' : '#fff', color: i === dayIdx ? '#fff' : '#0C2E44', padding: '4px 8px', fontSize: 12 }}>{dayLabel(d)}</button>)}
            </div>
          )}
          <div style={{ display: 'flex', border: '1px solid #E2E8F0', borderRadius: 10, overflow: 'hidden', background: '#fff' }}>
            <div style={{ width: 46, flex: '0 0 46px', borderRight: '1px solid #E2E8F0' }}>
              <div style={{ height: 30 }} />
              {Array.from({ length: H1 - H0 }, (_, i) => <div key={i} style={{ height: PX, fontSize: 11, color: '#94A3B8', textAlign: 'right', paddingRight: 5, borderTop: '1px solid #F1F5F9' }}>{label12(`${String(H0 + i).padStart(2, '0')}:00`).replace(':00 ', ' ')}</div>)}
            </div>
            {shown.map((d) => {
              const weekend = [5, 6].includes((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)
              return (
                <div key={d} style={{ flex: 1, minWidth: 0, borderRight: '1px solid #E2E8F0' }}>
                  <div style={{ height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12.5, fontWeight: 700, background: d === today ? '#0C2E44' : '#F8FAFC', color: d === today ? '#fff' : '#334155', borderBottom: '1px solid #E2E8F0' }}>{dayLabel(d)}</div>
                  <div style={{ position: 'relative', height: (H1 - H0) * PX, background: weekend ? '#FAFAFA' : '#fff' }}>
                    {Array.from({ length: (H1 - H0) * 2 }, (_, i) => (
                      <div key={i} onClick={() => { const m = H0 * 60 + i * 30; setEdit({ type: 'demo', day: d, time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, assigned_to: who !== 'all' ? who : null }) }}
                        style={{ position: 'absolute', left: 0, right: 0, top: i * PX / 2, height: PX / 2, borderTop: i % 2 ? '1px dashed #F8FAFC' : '1px solid #F1F5F9', cursor: 'copy' }} title="Book here" />
                    ))}
                    {d === today && nowMin > H0 * 60 && nowMin < H1 * 60 && <div style={{ position: 'absolute', left: 0, right: 0, top: (nowMin - H0 * 60) * PX / 60, borderTop: '2px solid #DC2626', zIndex: 3, pointerEvents: 'none' }} />}
                    {placed(d).map((it) => {
                      const top = Math.max(0, (it.start - H0 * 60) * PX / 60), h = Math.max(20, it.len * PX / 60 - 2)
                      return (
                        <div key={it.key} onClick={it.open} title={`${it.title} — ${it.sub} — ${nameOf(it.who)}`}
                          style={{ position: 'absolute', top, height: h, left: `calc(${(100 / it.cols) * it.col}% + 2px)`, width: `calc(${100 / it.cols}% - 4px)`, zIndex: 2,
                            background: it.block ? 'repeating-linear-gradient(45deg,#F1F5F9,#F1F5F9 6px,#E2E8F0 6px,#E2E8F0 12px)' : it.color, opacity: it.faded ? 0.55 : 1,
                            color: it.block ? '#475569' : '#fff', borderRadius: 6, padding: '2px 5px', fontSize: 11.5, lineHeight: 1.25, overflow: 'hidden', cursor: it.block ? 'default' : 'pointer', boxShadow: it.block ? 'none' : '0 1px 2px rgba(0,0,0,.15)' }}>
                          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                            {!it.block && <span style={{ background: '#fff', color: colorOf(it.who), borderRadius: 999, fontSize: 9.5, fontWeight: 800, padding: '0 4px' }}>{initials(nameOf(it.who))}</span>}
                            <b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.title}</b>
                          </div>
                          {h > 30 && <div style={{ opacity: 0.9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label12(`${String(Math.floor(it.start / 60)).padStart(2, '0')}:${String(it.start % 60).padStart(2, '0')}`)} · {it.sub}</div>}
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
            <span>Times are Eastern. Click an empty spot to book there.</span>
          </div>
        </div>
      </div>

      {edit && <JourneyAppointmentModal appt={edit} profile={profile} onClose={() => { setEdit(null); setAiNote('') }} onSaved={refresh} />}
      {lead && <LeadCallPanel c={lead} team={team} lloydId={lloydId} onClose={() => setLead(null)} onSaved={() => { setLead(null); refresh() }} />}
    </div>
  )
}

// A demo or onboarding call booked by Clara or on journey-hvac.com (lives in sales_leads, keeps its own reminders).
function LeadCallPanel({ c, team, lloydId, onClose, onSaved }) {
  const [owner, setOwner] = useState(c.owner_id || lloydId || '')
  const [busy, setBusy] = useState(false)
  const save = async (patch) => {
    setBusy(true)
    await supabase.from('sales_leads').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', c.id)
    setBusy(false); onSaved()
  }
  const s = new Date(c.callback_at)
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(520px, 94vw)', maxHeight: '90vh', overflowY: 'auto' }}>
        <h3 style={{ marginTop: 0 }}>{c.kind === 'signup' ? 'Onboarding call' : 'Demo'} · {c.contact_name || c.company_name || 'Caller'}</h3>
        <div style={{ fontSize: 14, lineHeight: 1.6 }}>
          <div><b>{s.toLocaleString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</b> (1 hour, Eastern)</div>
          {c.company_name && <div>Company: {c.company_name}</div>}
          {c.phone && <div>Phone: <a href={`tel:${c.phone}`}>{fmtPhone(c.phone)}</a></div>}
          {c.email && <div>Email: <a href={`mailto:${c.email}`}>{c.email}</a></div>}
          {c.team_size && <div>Team size: {c.team_size}</div>}
          {c.language && c.language !== 'English' && <div>Language: {c.language}</div>}
          <div>Booked by: {String(c.source || '').startsWith('website') ? 'journey-hvac.com' : 'Clara'} · Status: {LEAD_STATUS[c.callback_status || 'booked']?.l}</div>
          {(c.special_interests || c.notes) && <div style={{ whiteSpace: 'pre-wrap', background: '#F8FAFC', borderRadius: 8, padding: 8, marginTop: 6, fontSize: 13 }}>{[c.special_interests, c.notes].filter(Boolean).join('\n')}</div>}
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
        </div>
        <div style={{ fontSize: 12, color: '#64748B', marginTop: 8 }}>To move it, choose Cancel / reschedule: it goes back to "To schedule" on the left, where you book the new time.</div>
      </div>
    </div>
  )
}
