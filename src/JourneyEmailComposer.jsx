import { useEffect, useState } from 'react'
import { supabase } from './utils/supabase'

// Email from inside Journey (Journey team). Goes out through SendGrid from mail@journey-hvac.com, replies come
// back to Journey → Mail, and a copy is saved there as Sent. "Confirmation" fills in a confirmation for the linked
// appointment; "Write it for me" has Claude draft from a short note. Nothing is sent until Send is pressed.
export default function JourneyEmailComposer({ to: toIn, name, appointmentId, salesLeadId, start, onClose, onSent }) {
  const [to, setTo] = useState(toIn || '')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [idea, setIdea] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)

  async function draft(kind) {
    setErr(''); setBusy(kind === 'confirm' ? 'Writing the confirmation…' : 'Writing…')
    const { data, error } = await supabase.functions.invoke('journey-email', { body: { action: 'draft', kind, appointment_id: appointmentId || null, sales_lead_id: salesLeadId || null, instructions: idea } })
    setBusy('')
    if (error || !data?.ok) { setErr(data?.error || 'Couldn’t draft that.'); return }
    setSubject(data.subject); setBody(data.body)
  }
  useEffect(() => { if (start === 'confirm' && (appointmentId || salesLeadId)) draft('confirm') }, [])

  async function send() {
    setErr(''); setBusy('Sending…')
    const { data, error } = await supabase.functions.invoke('journey-email', { body: { action: 'send', to, subject, body, appointment_id: appointmentId || null, sales_lead_id: salesLeadId || null } })
    setBusy('')
    if (error || !data?.ok) { setErr(data?.error || 'The email didn’t go out.'); return }
    setDone(true); onSent && onSent()
  }

  const lab = { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12.5, fontWeight: 600, color: '#475569' }
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: 'min(640px, 94vw)', maxHeight: '92vh', overflowY: 'auto', borderTop: '6px solid #0F766E' }}>
        <h3 style={{ marginTop: 0, color: '#134E4A' }}>✉ Email{name ? ` ${name}` : ''}</h3>
        {done ? (
          <>
            <div style={{ background: '#ECFDF5', color: '#065F46', borderRadius: 8, padding: '10px 12px', fontWeight: 600 }}>Sent to {to}. A copy is in Journey → Mail (Sent), and their reply will come back there.</div>
            <div style={{ marginTop: 14 }}><button className="btn btn-primary" onClick={onClose}>Close</button></div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 12.5, color: '#64748B', marginBottom: 10 }}>Sends from mail@journey-hvac.com. Replies come back to Journey → Mail.</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {(appointmentId || salesLeadId) && <button className="btn" disabled={!!busy} onClick={() => draft('confirm')}>📅 Appointment confirmation</button>}
              <input value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && idea.trim() && draft('free')}
                placeholder="Or say what you want to tell them — e.g. thanks for the demo, here's how to sign up" style={{ flex: 1, minWidth: 220, padding: '7px 10px', border: '1.5px solid #0F766E', borderRadius: 8 }} />
              <button className="btn" disabled={!!busy || !idea.trim()} onClick={() => draft('free')}>✨ Write it for me</button>
            </div>
            <label style={lab}>To<input type="email" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <label style={{ ...lab, marginTop: 8 }}>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
            <label style={{ ...lab, marginTop: 8 }}>Message<textarea rows={11} value={body} onChange={(e) => setBody(e.target.value)} style={{ fontFamily: 'inherit', fontSize: 14, lineHeight: 1.5 }} /></label>
            {busy && <div style={{ color: '#0F766E', marginTop: 8, fontWeight: 600 }}>{busy}</div>}
            {err && <div style={{ color: '#B42318', marginTop: 8 }}>{err}</div>}
            <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
              <button className="btn btn-primary" style={{ background: '#0F766E', borderColor: '#0F766E', color: '#fff' }} disabled={!!busy || !to || !subject || !body} onClick={send}>Send</button>
              <button className="btn" onClick={onClose}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
