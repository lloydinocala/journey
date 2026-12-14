import { useEffect, useState } from 'react'
import { supabase } from './utils/supabase'
import JourneyEmailComposer from './JourneyEmailComposer'

// Journey (Platform) desk: appointment types, the contact picker, and the appointment editor.
// Demo bookings made by Clara or on journey-hvac.com live in sales_leads; everything booked here
// lives in journey_appointments. Both show on the Journey calendar and block open demo times.
export const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
export const TZ = 'America/New_York'
export const APPT_TYPES = {
  demo: { l: 'Demo', c: '#2F79C4' },
  lead_follow_up: { l: 'Lead follow-up', c: '#0891B2' },
  demo_follow_up: { l: 'Demo follow-up', c: '#7C3AED' },
  setup: { l: 'Onboarding', c: '#0E7C66' },
  support: { l: 'Support call', c: '#B45309' },
  vendor: { l: 'Vendor', c: '#A16207' },
  outside: { l: 'Outside appt', c: '#4D7C0F' },
  re_engagement: { l: 'Re-engagement', c: '#DB2777' },
  other: { l: 'Other', c: '#475569' },
}
// The Journey team: super admins and members of the Journey (Platform) org.
export async function loadJourneyTeam() {
  const { data } = await supabase.from('users').select('id, full_name, calendar_color, role, org_id').eq('is_active', true)
    .or(`role.eq.super_admin,org_id.eq.${JOURNEY_ORG}`).order('full_name')
  return data || []
}
// Customer calendar: anything with a customer or prospect. Admin calendar (private): everything else.
export const CUSTOMER_TYPES = ['demo', 'lead_follow_up', 'demo_follow_up', 'setup', 'support', 're_engagement']
export const calendarFor = (type) => (CUSTOMER_TYPES.includes(type) ? 'customer' : 'admin')
export const CAL_THEME = {
  customer: { l: 'Customer calendar', main: '#0F766E', soft: '#CCFBF1', tint: '#F0FDFA', line: '#99F6E4', text: '#134E4A' },
  admin: { l: 'Admin calendar', main: '#9D174D', soft: '#FCE7F3', tint: '#FDF2F8', line: '#FBCFE8', text: '#831843' },
}
// Super admins and listed members see and book the private Admin calendar.
export async function canUseAdminCal(profile) {
  if (profile?.role === 'super_admin') return true
  if (!profile?.id) return false
  const { data } = await supabase.from('journey_admin_calendar_members').select('user_id').eq('user_id', profile.id).maybeSingle()
  return !!data
}
const DEF_LEN = { demo: 30, setup: 30, vendor: 60, outside: 60, support: 30, lead_follow_up: 30, demo_follow_up: 30, re_engagement: 30, other: 60 }
export const isJourney = (profile) => profile?.org_id === JOURNEY_ORG
export const canUseJourneyDesk = (profile) => profile?.role === 'super_admin' || isJourney(profile)
export const etDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
export const etTime = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
// Eastern wall-clock date + time → UTC instant (handles daylight saving)
export function etToUtc(day, hhmm) {
  const guess = new Date(`${day}T${hhmm}:00Z`)
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(guess).map((x) => [x.type, x.value]))
  return new Date(guess.getTime() + (guess.getTime() - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute)))
}
export const fmtPhone = (s) => { const d = String(s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (s || '') }
export const label12 = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
const TIMES = Array.from({ length: 44 }, (_, i) => { const m = 7 * 60 + i * 15; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }) // 7:00 AM – 5:45 PM
const DURS = [15, 30, 45, 60, 90, 120, 180, 240]

// Search Journey customers (subscribers) and demo requests; pick one to fill the contact.
export function ContactPicker({ value, onPick }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState([])
  useEffect(() => {
    const s = q.trim()
    if (s.length < 2) { setHits([]); return }
    let live = true
    const t = setTimeout(async () => {
      const like = `%${s.replace(/[%_,()]/g, ' ')}%`
      const digits = s.replace(/\D/g, '')
      const cq = supabase.from('customers').select('id, display_name, company, first_name, last_name, primary_phone, email_1').eq('org_id', JOURNEY_ORG)
        .or(`display_name.ilike.${like},company.ilike.${like},email_1.ilike.${like}${digits.length >= 4 ? `,primary_phone.ilike.%${digits.slice(-4)}%` : ''}`).limit(6)
      const lq = supabase.from('sales_leads').select('id, contact_name, company_name, phone, email, kind, customer_id').in('kind', ['demo', 'call'])
        .or(`contact_name.ilike.${like},company_name.ilike.${like},email.ilike.${like}${digits.length >= 4 ? `,phone.ilike.%${digits.slice(-4)}%` : ''}`).limit(6)
      const [{ data: c }, { data: l }] = await Promise.all([cq, lq])
      if (!live) return
      setHits([
        ...(c || []).map((x) => ({ key: 'c' + x.id, tag: 'Customer', customer_id: x.id, sales_lead_id: null, contact_name: [x.first_name, x.last_name].filter(Boolean).join(' ') || x.display_name, company: x.company || x.display_name, phone: x.primary_phone || '', email: x.email_1 || '' })),
        ...(l || []).filter((x) => !x.customer_id).map((x) => ({ key: 'l' + x.id, tag: x.kind === 'demo' ? 'Demo request' : 'Clara caller', customer_id: null, sales_lead_id: x.id, contact_name: x.contact_name || '', company: x.company_name || '', phone: fmtPhone(x.phone), email: x.email || '' })),
      ])
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [q])
  return (
    <div style={{ position: 'relative' }}>
      <input placeholder={value ? `Linked: ${value} — search to change` : 'Search customers & demo requests by name, company, phone…'} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%' }} />
      {hits.length > 0 && (
        <div style={{ position: 'absolute', zIndex: 20, left: 0, right: 0, background: '#fff', border: '1px solid #CBD5E1', borderRadius: 8, boxShadow: '0 8px 20px rgba(0,0,0,.12)', maxHeight: 240, overflowY: 'auto' }}>
          {hits.map((h) => (
            <div key={h.key} onClick={() => { onPick(h); setQ(''); setHits([]) }} style={{ padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid #F1F5F9', fontSize: 14 }}>
              <b>{h.contact_name || h.company}</b>{h.company && h.contact_name ? ` · ${h.company}` : ''} <span style={{ fontSize: 11.5, color: '#64748B', marginLeft: 6 }}>{h.tag}</span>
              <div style={{ fontSize: 12.5, color: '#64748B' }}>{[h.phone, h.email].filter(Boolean).join(' · ')}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// appt: an existing journey_appointments row, or a prefill ({ type, followup_id, contact fields, day, time }).
export default function JourneyAppointmentModal({ appt, profile, onClose, onSaved }) {
  const existing = !!appt?.id
  const start = appt?.starts_at ? new Date(appt.starts_at) : null
  const [f, setF] = useState(() => ({
    type: appt?.type || 'demo', day: appt?.day || (start ? etDate(start) : ''), time: appt?.time || (start ? etTime(start) : '09:00'),
    duration_min: appt?.duration_min || DEF_LEN[appt?.type] || 60, status: appt?.status || 'booked',
    assigned_to: appt?.assigned_to || profile?.id || null, location: appt?.location || '',
    calendar: appt?.calendar || calendarFor(appt?.type || 'demo'),
    reminders_ok: appt?.id ? appt.reminders_ok !== false : true,
    customer_id: appt?.customer_id || null, sales_lead_id: appt?.sales_lead_id || null, followup_id: appt?.followup_id || null,
    contact_name: appt?.contact_name || '', company: appt?.company || '', phone: fmtPhone(appt?.phone), email: appt?.email || '', notes: appt?.notes || '',
  }))
  const [conflict, setConflict] = useState(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setConflict(null) }
  const [team, setTeam] = useState([])
  const [mail, setMail] = useState(false)
  const [adminOk, setAdminOk] = useState(false)
  const [calPicked, setCalPicked] = useState(!!appt?.id || !!appt?.calendar)
  useEffect(() => { canUseAdminCal(profile).then(setAdminOk) }, [profile?.id])
  const pickType = (k) => setF((x) => ({ ...x, type: k, calendar: calPicked ? x.calendar : calendarFor(k), duration_min: existing ? x.duration_min : (DEF_LEN[k] || x.duration_min) }))
  const [busyIds, setBusyIds] = useState([])
  useEffect(() => { loadJourneyTeam().then(setTeam) }, [])
  // Who is already booked at the chosen time (shown next to their name).
  useEffect(() => {
    if (!f.day || !f.time || f.status === 'requested') { setBusyIds([]); return }
    let live = true
    const from = etToUtc(f.day, f.time), to = new Date(from.getTime() + Number(f.duration_min) * 60e3)
    // Website and Clara bookings are appointments too, so this one list covers every booked call.
    Promise.all([
      supabase.from('journey_appointments').select('id, assigned_to, created_by, starts_at, duration_min').eq('status', 'booked').gt('starts_at', new Date(from.getTime() - 8 * 3600e3).toISOString()).lt('starts_at', to.toISOString()),
    ]).then(([{ data: a }]) => {
      if (!live) return
      const lloyd = team.find((t) => /lloyd/i.test(t.full_name || ''))?.id
      const ids = [
        ...(a || []).filter((x) => x.id !== appt?.id && new Date(x.starts_at).getTime() + x.duration_min * 60e3 > from.getTime()).map((x) => x.assigned_to || lloyd),
      ]
      setBusyIds(ids.filter(Boolean))
    })
    return () => { live = false }
  }, [f.day, f.time, f.duration_min, f.status, team])

  async function findConflict(from, to) {
    const [{ data: a }, { data: b }] = await Promise.all([
      supabase.from('journey_appointments').select('id, contact_name, type, starts_at, duration_min').eq('status', 'booked').gt('starts_at', new Date(from.getTime() - 8 * 3600e3).toISOString()).lt('starts_at', to.toISOString()),
      supabase.from('sales_calendar_blocks').select('id, note, starts_at, ends_at').lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString()),
    ])
    const hitA = (a || []).find((x) => x.id !== appt?.id && new Date(x.starts_at).getTime() + x.duration_min * 60e3 > from.getTime())
    if (hitA) return `a ${APPT_TYPES[hitA.type]?.l.toLowerCase() || 'appointment'} with ${hitA.contact_name || 'someone'} at ${label12(etTime(new Date(hitA.starts_at)))}`
    if (b && b[0]) return `blocked time (${b[0].note || 'blocked'})`
    return null
  }

  async function save(force) {
    setErr('')
    const requested = f.status === 'requested'
    if (!requested && (!f.day || !f.time)) { setErr('Pick a day and time, or choose "Not scheduled yet".'); return }
    if (!f.contact_name.trim() && !f.company.trim()) { setErr('Enter who the appointment is with.'); return }
    if (f.inPerson && !f.location.trim()) { setErr('Enter their office address for an in-person appointment, or choose On Zoom.'); return }
    const from = requested && !f.day ? null : etToUtc(f.day, f.time), to = from ? new Date(from.getTime() + Number(f.duration_min) * 60e3) : null
    if (f.status === 'booked' && !force) {
      // With someone chosen, only their own calendar matters; with nobody, check everything (Lloyd's demo calendar).
      if (f.assigned_to) {
        if (busyIds.includes(f.assigned_to)) { setConflict(`something ${team.find((t) => t.id === f.assigned_to)?.full_name || 'they'} already has booked`); return }
        if (/lloyd/i.test(team.find((t) => t.id === f.assigned_to)?.full_name || '')) {
          const { data: b } = await supabase.from('sales_calendar_blocks').select('note').lt('starts_at', to.toISOString()).gt('ends_at', from.toISOString()).limit(1)
          if (b && b[0]) { setConflict(`blocked time (${b[0].note || 'blocked'})`); return }
        }
      } else {
        const c = await findConflict(from, to)
        if (c) { setConflict(c); return }
      }
    }
    setSaving(true)
    // A demo booked here with nobody linked becomes a Demo Request in Sales (no reminders are sent from it).
    let leadId = f.sales_lead_id
    if (!leadId && f.type === 'demo' && f.status !== 'canceled') {
      const { data: l } = await supabase.from('sales_leads').insert({
        source: 'journey-calendar', call_id: `cal-${crypto.randomUUID()}`, kind: 'demo', status: 'demo_booked', contact_name: f.contact_name.trim() || null,
        company_name: f.company.trim() || null, phone: f.phone.replace(/\D/g, '').slice(-10) || null, email: f.email.trim().toLowerCase() || null,
        wants_followup: true, reminders_ok: false, owner_id: f.assigned_to || null, notes: ['Booked on the Journey Calendar.', f.notes].filter(Boolean).join('\n'),
      }).select('id').single()
      if (l) leadId = l.id
    }
    const row = {
      type: f.type, starts_at: from ? from.toISOString() : null, duration_min: Number(f.duration_min), status: f.status,
      assigned_to: f.assigned_to || null, location: f.location.trim() || null, calendar: adminOk ? f.calendar : 'customer',
      reminders_ok: f.reminders_ok,
      // A new time means a fresh confirmation and fresh reminders.
      ...(existing && from && appt.starts_at && new Date(appt.starts_at).getTime() !== from.getTime() ? { confirm_sent_at: null, remind_day_sent_at: null, remind_hour_sent_at: null } : {}),
      customer_id: f.customer_id, sales_lead_id: leadId, followup_id: f.followup_id,
      contact_name: f.contact_name.trim() || null, company: f.company.trim() || null, phone: f.phone.replace(/\D/g, '').slice(-10) || null,
      email: f.email.trim().toLowerCase() || null, notes: f.notes || null, updated_at: new Date().toISOString(),
    }
    const res = existing
      ? await supabase.from('journey_appointments').update(row).eq('id', appt.id).select('id').single()
      : await supabase.from('journey_appointments').insert({ ...row, created_by: profile?.id || null }).select('id').single()
    if (res.error) { setSaving(false); setErr(res.error.message); return }
    // A follow-up that's now scheduled points at its appointment.
    if (f.followup_id) await supabase.from('journey_followups').update({ appointment_id: res.data.id, updated_at: new Date().toISOString() }).eq('id', f.followup_id)
    // A demo request that's now booked moves along the pipeline.
    if (f.sales_lead_id && f.status === 'booked' && f.type === 'demo') await supabase.from('sales_leads').update({ status: 'demo_booked', owner_id: f.assigned_to || null, updated_at: new Date().toISOString() }).eq('id', f.sales_lead_id).eq('status', 'new')
    setSaving(false); onSaved && onSaved(); onClose()
  }

  // Cancel keeps the record (and its history) but takes it off the schedule.
  async function cancelAppt() {
    if (!window.confirm(`Cancel the ${f.type === 'demo' ? 'demo' : 'appointment'} with ${f.contact_name || f.company || 'this contact'}? It stays on record as canceled.`)) return
    setSaving(true)
    const { error } = await supabase.from('journey_appointments').update({ status: 'canceled', updated_at: new Date().toISOString() }).eq('id', appt.id)
    setSaving(false)
    if (error) { setErr('Could not cancel: ' + error.message); return }
    onSaved && onSaved(); onClose()
  }
  // Permanently remove this appointment (tests, mistakes). Its demo request in Sales stays unless asked.
  async function remove() {
    if (!window.confirm(`Delete this appointment with ${f.contact_name || f.company || 'this contact'}? It can't be undone.`)) return
    const alsoLead = f.sales_lead_id && window.confirm('Also delete their entry in Sales (Demo Requests)?\n\nOK = delete both · Cancel = keep the Sales entry')
    setSaving(true)
    const { error } = await supabase.from('journey_appointments').delete().eq('id', appt.id)
    if (!error && alsoLead) await supabase.from('sales_leads').delete().eq('id', f.sales_lead_id)
    setSaving(false)
    if (error) { setErr('Could not delete: ' + error.message); return }
    onSaved && onSaved(); onClose()
  }
  const lab = { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, fontWeight: 600, color: '#475569' }
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(620px, 94vw)', maxHeight: '92vh', overflowY: 'auto', borderTop: `6px solid ${CAL_THEME[adminOk ? f.calendar : 'customer'].main}` }}>
        <h3 style={{ marginTop: 0, color: CAL_THEME[adminOk ? f.calendar : 'customer'].text }}>{existing ? 'Appointment' : 'New appointment'}{adminOk && f.calendar === 'admin' ? ' · 🔒 Admin' : ''}</h3>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {Object.entries(APPT_TYPES).map(([k, v]) => (
            <button key={k} type="button" onClick={() => { pickType(k); setConflict(null) }} style={{ border: `1.5px solid ${v.c}`, background: f.type === k ? v.c : '#fff', color: f.type === k ? '#fff' : v.c, borderRadius: 999, padding: '4px 12px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{v.l}</button>
          ))}
        </div>
        {adminOk && (
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 12, fontSize: 13 }}>
            <span style={{ color: '#475569', fontWeight: 600 }}>Goes on:</span>
            {['customer', 'admin'].map((c) => (
              <button key={c} type="button" onClick={() => { setCalPicked(true); set('calendar', c) }}
                style={{ border: `1.5px solid ${CAL_THEME[c].main}`, background: f.calendar === c ? CAL_THEME[c].main : '#fff', color: f.calendar === c ? '#fff' : CAL_THEME[c].main, borderRadius: 8, padding: '3px 10px', fontWeight: 700, cursor: 'pointer' }}>
                {c === 'admin' ? '🔒 Admin (private)' : 'Customer'}
              </button>
            ))}
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
          <label style={lab}>Day<input type="date" value={f.day} onChange={(e) => set('day', e.target.value)} /></label>
          <label style={lab}>Time (Eastern)<select value={f.time} onChange={(e) => set('time', e.target.value)}>{TIMES.map((t) => <option key={t} value={t}>{label12(t)}</option>)}</select></label>
          <label style={lab}>Length<select value={f.duration_min} onChange={(e) => set('duration_min', e.target.value)}>{DURS.map((d) => <option key={d} value={d}>{d < 60 ? `${d} min` : `${d / 60} hr`}</option>)}</select></label>
          <label style={lab}>Status<select value={f.status} onChange={(e) => set('status', e.target.value)}><option value="requested">Not scheduled yet</option><option value="booked">Booked</option>{existing && <><option value="done">Done</option><option value="no_answer">No answer</option><option value="canceled">Canceled</option></>}</select></label>
          <label style={lab}>Who takes it<select value={f.assigned_to || ''} onChange={(e) => set('assigned_to', e.target.value || null)}>
            <option value="">— nobody yet —</option>
            {team.map((t) => <option key={t.id} value={t.id}>{t.full_name}{busyIds.includes(t.id) ? ' (busy then)' : ''}</option>)}
          </select></label>
        </div>
        <div style={{ marginTop: 12 }}>
          <div style={{ ...lab, marginBottom: 4 }}>With</div>
          <ContactPicker value={f.customer_id || f.sales_lead_id ? (f.contact_name || f.company) : ''} onPick={(h) => setF((x) => ({ ...x, customer_id: h.customer_id, sales_lead_id: h.sales_lead_id, contact_name: h.contact_name, company: h.company, phone: h.phone, email: h.email }))} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10, marginTop: 10 }}>
          <label style={lab}>Name<input value={f.contact_name} onChange={(e) => set('contact_name', e.target.value)} /></label>
          <label style={lab}>Company<input value={f.company} onChange={(e) => set('company', e.target.value)} /></label>
          <label style={lab}>Phone<input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></label>
          <label style={lab}>Email<input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></label>
          {['vendor', 'outside', 'other'].includes(f.type) && <label style={lab}>Where<input value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="Address, Zoom, phone…" /></label>}
        </div>
        <label style={{ ...lab, marginTop: 10 }}>Notes<textarea rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></label>
        {['demo', 'setup'].includes(f.type) && (
          <div style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
              <span style={{ color: '#475569', fontWeight: 600 }}>How:</span>
              {[['zoom', '🎥 On Zoom'], ['person', '🤝 In person']].map(([k, l]) => {
                const on = k === 'person' ? f.inPerson ?? (!!f.location && !/https?:\/\//.test(f.location)) : !(f.inPerson ?? (!!f.location && !/https?:\/\//.test(f.location)))
                return <button key={k} type="button" onClick={() => setF((x) => ({ ...x, inPerson: k === 'person', location: k === 'person' ? (/https?:\/\//.test(x.location) ? '' : x.location) : '' }))}
                  style={{ border: '1.5px solid #0F766E', background: on ? '#0F766E' : '#fff', color: on ? '#fff' : '#0F766E', borderRadius: 8, padding: '3px 10px', fontWeight: 700, cursor: 'pointer' }}>{l}</button>
              })}
            </div>
            {(f.inPerson ?? (!!f.location && !/https?:\/\//.test(f.location))) && (
              <label style={{ ...lab, marginTop: 6 }}>Their office address<input value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="123 Main St, Ocala, FL 34471" /></label>
            )}
          </div>
        )}
        {(adminOk ? f.calendar : 'customer') === 'customer' && f.status !== 'canceled' && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: 13.5, background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: 8, padding: '7px 10px' }}>
            <input type="checkbox" checked={f.reminders_ok} onChange={(e) => set('reminders_ok', e.target.checked)} />
            <span>Automatically send them a confirmation now, plus reminders the day before and an hour before (email{f.phone ? ' and text' : ''}{['demo', 'setup'].includes(f.type) ? ((f.inPerson ?? (!!f.location && !/https?:\/\//.test(f.location))) ? ', with the address' : ', with the Zoom link') : ''}).{appt?.confirm_sent_at ? ' Confirmation already sent.' : ''}</span>
          </label>
        )}
        {(f.customer_id || f.sales_lead_id) && <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 6 }}>Linked to {f.customer_id ? 'their customer record' : 'their demo request'}.</div>}
        {f.status === 'booked' && f.assigned_to && busyIds.includes(f.assigned_to) && (() => {
          const free = team.find((t) => !busyIds.includes(t.id))
          return free && <div style={{ background: '#EEF2FF', color: '#3730A3', borderRadius: 8, padding: '6px 12px', marginTop: 10, fontSize: 13.5 }}>
            {team.find((t) => t.id === f.assigned_to)?.full_name} is busy then — {free.full_name} is free. <button type="button" className="btn" style={{ marginLeft: 6 }} onClick={() => set('assigned_to', free.id)}>Give it to {free.full_name}</button>
          </div>
        })()}
        {mail && <JourneyEmailComposer to={f.email} name={f.contact_name || f.company} appointmentId={appt.id} salesLeadId={f.sales_lead_id} start={f.status === 'booked' ? 'confirm' : null} onClose={() => setMail(false)} />}
        {conflict && <div style={{ background: '#FEF3C7', color: '#92400E', borderRadius: 8, padding: '8px 12px', marginTop: 10, fontSize: 14 }}>That overlaps {conflict}. <button className="btn" style={{ marginLeft: 8 }} onClick={() => save(true)}>Book it anyway</button></div>}
        {err && <div style={{ color: '#B42318', marginTop: 8 }}>{err}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button className="btn btn-primary" disabled={saving} onClick={() => save(false)}>{saving ? 'Saving…' : existing ? 'Save' : 'Book appointment'}</button>
          <button className="btn" onClick={onClose}>Close</button>
          {existing && f.email && <button className="btn" onClick={() => setMail(true)} title="Send from mail@journey-hvac.com">✉ Email {f.status === 'booked' ? 'confirmation' : 'them'}</button>}
        </div>
        {existing && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 12, paddingTop: 12, borderTop: '1px solid #E2E8F0', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12.5, color: '#64748B', marginRight: 'auto' }}>Not happening?</span>
            {appt.status !== 'canceled' && (
              <button className="btn" style={{ color: '#92400E', borderColor: '#FCD34D', background: '#FFFBEB', fontWeight: 700 }} disabled={saving} onClick={cancelAppt}>✕ Cancel appointment</button>
            )}
            <button className="btn" style={{ color: '#fff', background: '#B42318', borderColor: '#B42318', fontWeight: 700 }} disabled={saving} onClick={remove}>🗑 Delete permanently</button>
          </div>
        )}
      </div>
    </div>
  )
}
