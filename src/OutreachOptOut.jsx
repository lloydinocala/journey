// OutreachOptOut — public page behind the unsubscribe link in Journey's outreach emails.
// The person confirms with one click; the opt-out is recorded and they are never emailed again.
import { useState } from 'react'
import { useParams } from 'react-router-dom'

const FN = 'https://gatndtsmjrxdgxquvydw.supabase.co/functions/v1/outreach-unsubscribe'

export default function OutreachOptOut() {
  const { token } = useParams()
  const [state, setState] = useState('ask') // ask | busy | done | error
  const [msg, setMsg] = useState('')

  async function confirm() {
    setState('busy')
    try {
      const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token }) })
      const d = await r.json().catch(() => ({}))
      if (d.ok) setState('done')
      else { setMsg(d.error || 'This link is not valid.'); setState('error') }
    } catch { setMsg('Something went wrong. You can also reply "unsubscribe" to the email.'); setState('error') }
  }

  const box = { maxWidth: 460, margin: '12vh auto', padding: 28, background: '#fff', borderRadius: 14, boxShadow: '0 4px 24px rgba(0,0,0,.08)', fontFamily: 'system-ui, sans-serif', textAlign: 'center', color: '#1d2939' }
  const btn = { padding: '11px 22px', border: 0, borderRadius: 10, background: '#1d4ed8', color: '#fff', fontSize: 15, cursor: 'pointer' }
  return (
    <div style={{ minHeight: '100vh', background: '#f2f5f9', padding: 16 }}>
      <div style={box}>
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 14 }}>Journey-HVAC</div>
        {state === 'ask' && <>
          <p style={{ fontSize: 15.5, lineHeight: 1.5 }}>Stop getting emails from Lloyd at Journey-HVAC?</p>
          <button style={btn} onClick={confirm}>Yes, unsubscribe me</button>
        </>}
        {state === 'busy' && <p>One moment…</p>}
        {state === 'done' && <p style={{ fontSize: 15.5, lineHeight: 1.5 }}>Done. You won't get any more emails from us at this address. Sorry for the bother.</p>}
        {state === 'error' && <p style={{ fontSize: 15, color: '#b42318' }}>{msg}</p>}
      </div>
    </div>
  )
}
