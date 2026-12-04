import { useEffect, useState } from 'react'
import { supabase } from './utils/supabase'
import MicButton from './MicButton'

// Next Visit — on the job card, just before the invoice. Recurring work (next year's dryer vent
// cleaning, an annual duct cleaning, a tune-up) is easiest to sell while the tech is standing there.
// Two choices, both filled in from this job (customer, address, phone):
//   • Book it now   → a new appointment on the calendar (create_return_visit), marked for the
//                      office to confirm and assign closer to the date
//   • Remind us to call → an item on the office To-Do list, due on the date picked, with a note
//                      the tech can dictate
const WINDOWS = [['8_11', '8 – 11 AM'], ['10_1', '10 AM – 1 PM'], ['12_3', '12 – 3 PM'], ['2_5', '2 – 5 PM']]
const WIN_LABEL = Object.fromEntries(WINDOWS)
const iso = (d) => d.toISOString().slice(0, 10)
function plusDays(dateStr, days) { const d = new Date(dateStr + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return iso(d) }
function plusYear(dateStr) { const d = new Date(dateStr + 'T12:00:00Z'); d.setUTCFullYear(d.getUTCFullYear() + 1); return iso(d) }
const nice = (d) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : ''

export default function NextVisitTask({ job, profile, isDuct }) {
  const baseDate = (job?.start_time || new Date().toISOString()).slice(0, 10)
  const defaultType = isDuct ? 'Dryer Vent Cleaning' : (job?.job_type || '')
  const [mode, setMode] = useState('')            // '' | 'book' | 'call'
  const [types, setTypes] = useState([])
  const [jobType, setJobType] = useState(defaultType)
  const [date, setDate] = useState(plusYear(baseDate))
  const [win, setWin] = useState('8_11')
  const [callDate, setCallDate] = useState(plusDays(plusYear(baseDate), -14))
  const [reason, setReason] = useState(isDuct ? 'Annual dryer vent cleaning' : `Next ${job?.job_type || 'visit'}`)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [made, setMade] = useState({ visits: [], calls: [] })

  async function loadMade() {
    if (!job?.id) return
    const [{ data: v }, { data: c }] = await Promise.all([
      supabase.from('jobs').select('id, job_number, job_date, requested_window, job_type').eq('followup_of_job_id', job.id).is('deleted_at', null).order('job_date'),
      supabase.from('office_reminders').select('id, due_date, body, done').eq('job_id', job.id).eq('kind', 'call_customer').order('due_date'),
    ])
    setMade({ visits: v || [], calls: c || [] })
  }
  useEffect(() => {
    loadMade()
    if (job?.org_id) supabase.from('job_types').select('name').eq('org_id', job.org_id).order('name').then(({ data }) => setTypes((data || []).map((r) => r.name)))
  }, [job?.id])

  const typeOptions = Array.from(new Set([defaultType, ...(isDuct ? ['Dryer Vent Cleaning', 'Duct Cleaning'] : []), ...types].filter(Boolean)))
  const cust = job?.customers || {}
  const prop = job?.properties || {}
  const addr = [prop.street_address, prop.city].filter(Boolean).join(', ')

  async function book() {
    setErr(''); setBusy(true)
    const { data, error } = await supabase.rpc('create_return_visit', { p_from_job: job.id, p_date: date, p_window: win, p_job_type: jobType, p_notes: note.trim() || null })
    setBusy(false)
    if (error) { setErr(error.message || 'Could not book it.'); return }
    setMode(''); setNote(''); loadMade()
    if (!data?.job_number) setErr('Saved, but no job number came back. Check the calendar.')
  }
  async function remind() {
    setErr('')
    if (!callDate) { setErr('Pick the day to call.'); return }
    setBusy(true)
    const phone = cust.primary_phone || cust.secondary_phone || ''
    const body = `📞 Call ${cust.display_name || 'customer'}${phone ? ` (${phone})` : ''}: ${reason.trim() || 'schedule the next visit'}${addr ? ` · ${addr}` : ''} · from ${job.job_number}${note.trim() ? ` · Note: ${note.trim()}` : ''}`
    const { error } = await supabase.from('office_reminders').insert({
      org_id: job.org_id, kind: 'call_customer', body, due_date: callDate, note: note.trim() || null,
      customer_id: job.customer_id, property_id: job.property_id, job_id: job.id, contact_phone: phone || null, created_by: profile?.id || profile?.user_id || null,
    })
    setBusy(false)
    if (error) { setErr(error.message || 'Could not save the reminder.'); return }
    setMode(''); setNote(''); loadMade()
  }

  const field = { width: '100%', padding: '10px 11px', fontSize: 15, border: '1px solid var(--jc-line, #CBD5E1)', borderRadius: 10, boxSizing: 'border-box', background: 'var(--jc-card, #fff)', color: 'inherit' }
  const label = { display: 'block', fontSize: 12.5, fontWeight: 700, margin: '10px 0 4px', opacity: 0.8 }

  return (
    <div className="jc-task-body">
      {(made.visits.length > 0 || made.calls.length > 0) && (
        <div style={{ marginBottom: 10 }}>
          {made.visits.map((v) => <p key={v.id} className="jc-done-line">📅 {v.job_type || 'Visit'} booked: {nice(v.job_date)}, {WIN_LABEL[v.requested_window] || ''} ({v.job_number})</p>)}
          {made.calls.map((c) => <p key={c.id} className="jc-done-line">📞 Office will call on {nice(c.due_date)}{c.done ? ' · done' : ''}</p>)}
        </div>
      )}

      {!mode && (<>
        <p className="jc-muted-note" style={{ marginTop: 0 }}>Set up the next visit while you&apos;re here{isDuct ? ', like next year’s dryer vent cleaning' : ''}. Everything fills in from this job.</p>
        <div style={{ display: 'grid', gap: 8 }}>
          <button className="jc-btn wide" onClick={() => setMode('book')}>📅 Book the appointment now</button>
          <button className="jc-btn wide" style={{ background: 'transparent', color: 'var(--jc-ink, #0B3041)', border: '1px solid currentColor' }} onClick={() => setMode('call')}>📞 Remind the office to call</button>
        </div>
      </>)}

      {mode && (
        <div style={{ fontSize: 13.5, marginBottom: 4 }}>
          <b>{cust.display_name || 'Customer'}</b>{addr ? ` · ${addr}` : ''}{(cust.primary_phone || cust.secondary_phone) ? ` · ${cust.primary_phone || cust.secondary_phone}` : ''}
        </div>
      )}

      {mode === 'book' && (<>
        <label style={label}>Service</label>
        <select value={jobType} onChange={(e) => setJobType(e.target.value)} style={field}>
          {typeOptions.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}><label style={label}>Date</label><input type="date" value={date} min={plusDays(iso(new Date()), 1)} onChange={(e) => setDate(e.target.value)} style={field} /></div>
          <div style={{ flex: 1 }}><label style={label}>Arrival window</label>
            <select value={win} onChange={(e) => setWin(e.target.value)} style={field}>{WINDOWS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        </div>
        <label style={label}>Notes for that visit (optional)</label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Dryer is in the garage. Customer asked for the same tech." style={{ ...field, flex: 1, resize: 'vertical' }} />
          <MicButton value={note} onChange={setNote} />
        </div>
        <p className="jc-muted-note" style={{ marginBottom: 8 }}>It goes on the calendar for {nice(date)}. The office confirms it and assigns the technician closer to the date.</p>
        <button className="jc-btn wide" disabled={busy} onClick={book}>{busy ? 'Booking…' : 'Book it'}</button>
      </>)}

      {mode === 'call' && (<>
        <label style={label}>What to call about</label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} style={field} />
        <label style={label}>Day the office should call</label>
        <input type="date" value={callDate} min={plusDays(iso(new Date()), 1)} onChange={(e) => setCallDate(e.target.value)} style={field} />
        <label style={label}>Note for the office (optional)</label>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tap the mic and talk: what they said, best time to reach them…" style={{ ...field, flex: 1, resize: 'vertical' }} />
          <MicButton value={note} onChange={setNote} />
        </div>
        <p className="jc-muted-note" style={{ marginBottom: 8 }}>It lands on the office To-Do list and is flagged on {nice(callDate)}.</p>
        <button className="jc-btn wide" disabled={busy} onClick={remind}>{busy ? 'Saving…' : 'Save the reminder'}</button>
      </>)}

      {mode && <button className="jc-btn wide" style={{ marginTop: 8, background: 'transparent', color: 'inherit', border: 'none', boxShadow: 'none' }} onClick={() => { setMode(''); setErr('') }}>Cancel</button>}
      {err && <p style={{ color: '#B91C1C', fontSize: 13.5, marginTop: 8 }}>{err}</p>}
    </div>
  )
}
