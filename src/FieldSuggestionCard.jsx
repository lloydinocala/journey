import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'

// Field App ideas: a technician sends Journey a suggestion for the Field App straight from the job card
// (below the Customer Portal QR). Journey pays $50 for each suggestion it accepts and builds into the app.
// The tech's login and company are taken from their account; name, phone and how to pay them are on the form.
// It lands in Journey's inbox and on Admin → Field App Suggestions (super admin).
const PAY = [
  ['Cash App', '$Cashtag (like $JohnSmith)'],
  ['Venmo', '@username'],
  ['Zelle', 'Phone number or email on Zelle'],
  ['Apple Cash', 'iPhone number or Apple ID email'],
  ['PayPal', 'PayPal email or phone'],
  ['Other', 'Tell us how to pay you'],
]
const KINDS = ['Add a new feature', 'Change something that’s there', 'Fix something that isn’t working right']

export default function FieldSuggestionCard({ profile, jobId }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState('')
  const [handle, setHandle] = useState('')
  const [kind, setKind] = useState(KINDS[0])
  const [idea, setIdea] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)
  const [orgName, setOrgName] = useState('')
  const remKey = `journey_idea_pay_${profile?.id || ''}`

  useEffect(() => {
    if (!open) return
    setName((n) => n || profile?.full_name || '')
    try { const r = JSON.parse(localStorage.getItem(remKey) || '{}'); if (r.method) setMethod((m) => m || r.method); if (r.handle) setHandle((h) => h || r.handle); if (r.phone) setPhone((p) => p || r.phone) } catch { /* nothing saved */ }
    if (profile?.org_id) supabase.from('organizations').select('name, dba_name').eq('id', profile.org_id).maybeSingle().then(({ data }) => setOrgName(data?.dba_name || data?.name || ''))
    if (profile?.id) supabase.from('users').select('phone').eq('id', profile.id).maybeSingle().then(({ data }) => { if (data?.phone) setPhone((p) => p || data.phone) })
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  async function send() {
    setErr('')
    if (idea.trim().length < 10) return setErr('Please describe your idea in a sentence or two.')
    if (!name.trim()) return setErr('Please enter your name.')
    if (phone.replace(/\D/g, '').length < 10) return setErr('Please enter a 10-digit phone number.')
    if (!method || !handle.trim()) return setErr('Please tell us how to pay you.')
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return setErr('You’re out of signal. Your idea is still here; send it when you have signal again.')
    setBusy(true)
    const { error } = await supabase.rpc('submit_field_suggestion', { p_tech_name: name.trim(), p_phone: phone.trim(), p_payout_method: method, p_payout_handle: handle.trim(), p_kind: kind, p_suggestion: idea.trim(), p_job: jobId || null })
    setBusy(false)
    if (error) return setErr(error.message || 'Couldn’t send. Please try again.')
    try { localStorage.setItem(remKey, JSON.stringify({ method, handle: handle.trim(), phone: phone.trim() })) } catch { /* fine */ }
    setSent(true); setIdea('')
  }

  const lbl = { display: 'block', fontSize: 13, fontWeight: 700, color: '#334155', margin: '12px 0 4px' }
  const inp = { width: '100%', boxSizing: 'border-box', padding: '11px 12px', fontSize: 16, border: '1px solid #CBD5E1', borderRadius: 10, background: '#fff', color: '#0F172A' }
  const ph = PAY.find((p) => p[0] === method)?.[1] || 'Pick a payment app first'

  return (
    <>
      <div style={{ marginTop: 12, textAlign: 'center', border: '1px solid var(--jc-line, #E2E8F0)', borderRadius: 14, padding: '14px 12px', background: 'var(--jc-card, #fff)' }}>
        <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--jc-ink, #0B3041)' }}>💡 Got an idea for this app?</div>
        <div style={{ fontSize: 12.5, color: 'var(--jc-mist, #64748B)', margin: '4px 0 10px', lineHeight: 1.4 }}>
          Tell Journey what would make the Field App better. If we accept your idea and build it into the app, we’ll pay you <b>$50</b>.
        </div>
        <button type="button" onClick={() => { setOpen(true); setSent(false); setErr('') }}
          style={{ border: 0, borderRadius: 999, padding: '10px 20px', fontSize: 14.5, fontWeight: 800, background: 'var(--jc-blue, #1B5FA8)', color: '#fff', cursor: 'pointer' }}>
          Send a suggestion
        </button>
      </div>

      {open && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1500 }} onClick={() => !busy && setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', width: '100%', maxWidth: 520, maxHeight: '92vh', overflowY: 'auto', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, paddingBottom: 32, color: '#0F172A' }}>
            {sent ? (
              <div style={{ textAlign: 'center', padding: '10px 0' }}>
                <div style={{ fontSize: 40 }}>🙌</div>
                <h3 style={{ margin: '6px 0 6px', fontSize: 21 }}>Thanks! Your idea is in.</h3>
                <p style={{ margin: '0 0 18px', color: '#475569', fontSize: 15, lineHeight: 1.45 }}>Your suggestion is welcome. Our development team will review it, and we’ll let you know by text and email when the review is complete. If it’s built into the app, we’ll pay you $50 by {method && method !== 'Other' ? method : 'your payment app'} within 3 days of it going live.</p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  <button type="button" onClick={() => setSent(false)} style={{ border: '1px solid #CBD5E1', background: '#fff', borderRadius: 10, padding: '11px 16px', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Send another</button>
                  <button type="button" onClick={() => setOpen(false)} style={{ border: 0, background: '#1B5FA8', color: '#fff', borderRadius: 10, padding: '11px 18px', fontSize: 15, fontWeight: 800, cursor: 'pointer' }}>Done</button>
                </div>
              </div>
            ) : (
              <>
                <h3 style={{ margin: '0 0 4px', fontSize: 21 }}>Suggest a Field App idea</h3>
                <p style={{ margin: 0, color: '#475569', fontSize: 14, lineHeight: 1.4 }}>$50 for each idea Journey accepts and builds into the app, paid within 3 days of it going live.</p>

                <label style={lbl}>What kind of idea?</label>
                <select value={kind} onChange={(e) => setKind(e.target.value)} style={inp}>
                  {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
                </select>

                <label style={lbl}>Your idea</label>
                <textarea rows={5} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="What would you add or change, and how would it help you on the job?" style={{ ...inp, fontFamily: 'inherit', lineHeight: 1.4 }} />

                <label style={lbl}>Your name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} style={inp} autoComplete="name" />

                <label style={lbl}>Company</label>
                <input value={orgName || 'Your company (from your login)'} readOnly style={{ ...inp, background: '#F1F5F9', color: '#475569' }} />

                <label style={lbl}>Your phone number</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" placeholder="(352) 555-0123" style={inp} autoComplete="tel" />

                <label style={lbl}>How should we pay you?</label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} style={inp}>
                  <option value="">Pick your payment app…</option>
                  {PAY.map(([m]) => <option key={m} value={m}>{m}</option>)}
                </select>
                <label style={lbl}>{method === 'Cash App' ? 'Your $Cashtag' : method === 'Venmo' ? 'Your Venmo @username' : 'Where to send it'}</label>
                <input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder={ph} style={inp} disabled={!method} />

                {err && <p style={{ color: '#B42318', fontSize: 14, margin: '12px 0 0' }}>{err}</p>}
                <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
                  <button type="button" disabled={busy} onClick={() => setOpen(false)} style={{ flex: 1, border: '1px solid #CBD5E1', background: '#fff', borderRadius: 10, padding: 13, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  <button type="button" disabled={busy} onClick={send} style={{ flex: 2, border: 0, background: '#1B5FA8', color: '#fff', borderRadius: 10, padding: 13, fontSize: 16, fontWeight: 800, cursor: 'pointer', opacity: busy ? 0.7 : 1 }}>{busy ? 'Sending…' : 'Send my idea'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
