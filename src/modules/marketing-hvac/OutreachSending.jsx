// OutreachSending — the sending controls for Journey's own outreach (super admins only).
// Mailbox passwords go straight into Supabase's encrypted vault and are never shown again.
// Nothing is sent unless BOTH a mailbox is on AND the master switch is on. Approved emails then go out
// on weekdays inside the send window, spaced through the day, under each mailbox's warm-up limit.
import { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'

const input = { padding: '7px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 13.5 }
const when = (ts) => (ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

function Mailbox({ mb, onChange, testTo }) {
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')

  async function savePw() {
    setBusy('pw'); setMsg('')
    const { error } = await supabase.rpc('marketing_outreach_mailbox_set_password', { p_mailbox: mb.id, p_password: pw })
    setBusy(''); setPw('')
    if (error) { setMsg(error.message); return }
    setMsg('Password saved. Now send a test.')
    onChange()
  }
  async function test() {
    setBusy('test'); setMsg('')
    const { data, error } = await supabase.functions.invoke('outreach-send', { body: { mailbox_id: mb.id, test_to: testTo } })
    setBusy('')
    setMsg(error || !data?.ok ? 'Test failed: ' + (error?.message || data?.error) : `Test sent to ${testTo}. Check that inbox (and its spam folder).`)
    onChange()
  }
  async function toggle() {
    setBusy('toggle'); setMsg('')
    const { error } = await supabase.rpc('marketing_outreach_mailbox_toggle', { p_mailbox: mb.id, p_active: !mb.active })
    setBusy('')
    if (error) setMsg(error.message)
    onChange()
  }

  const testOk = mb.last_test_result === 'ok'
  return (
    <div style={{ border: '1px solid #dfe6ee', borderRadius: 10, padding: 12, background: '#fff', marginBottom: 10 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ minWidth: 260 }}>
          <div style={{ fontWeight: 600 }}>{mb.display_name} &lt;{mb.address}&gt;</div>
          <div className="muted" style={{ fontSize: 12.5 }}>Signs in as {mb.login_user}</div>
        </div>
        <span className={'badge ' + (mb.active ? 'approve' : '')} style={{ fontSize: 12 }}>{mb.active ? 'On' : 'Off'}</span>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {mb.active ? <>Sent today {mb.sent_today} of {mb.cap_today}{mb.warmup_status === 'warming' ? ` · warming up since ${mb.warmup_started_on}` : ''}</> : 'Not sending'}
        </span>
        <div style={{ flex: 1 }} />
        <button className={'btn' + (mb.active ? ' reject' : ' approve')} disabled={!!busy || (!mb.active && !testOk)} onClick={toggle}
          title={!mb.active && !testOk ? 'Send a successful test first' : ''}>
          {mb.active ? 'Turn this mailbox off' : 'Turn this mailbox on'}
        </button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 10 }}>
        <span style={{ fontSize: 13 }}>{mb.has_password ? '✓ Password saved' : 'No password yet'}</span>
        <input type="password" autoComplete="new-password" placeholder={mb.has_password ? 'Replace password' : `Password for ${mb.login_user}`} value={pw} onChange={(e) => setPw(e.target.value)} style={{ ...input, width: 230 }} />
        <button className="btn" disabled={!pw || !!busy} onClick={savePw}>{busy === 'pw' ? 'Saving…' : 'Save password'}</button>
        <button className="btn" disabled={!mb.has_password || !testTo || !!busy} onClick={test}>{busy === 'test' ? 'Sending test…' : 'Send test email'}</button>
        {mb.last_test_at && <span className="muted" style={{ fontSize: 12.5 }}>Last test {when(mb.last_test_at)}: {testOk ? '✓ worked' : <span style={{ color: '#b42318' }}>{mb.last_test_result}</span>}</span>}
      </div>
      {msg && <div style={{ marginTop: 8, fontSize: 13 }}>{msg}</div>}
    </div>
  )
}

export default function OutreachSending() {
  const [st, setSt] = useState(null)
  const [err, setErr] = useState('')
  const [testTo, setTestTo] = useState('admin@ventexiq.com')
  const [busy, setBusy] = useState(false)

  async function load() {
    const { data, error } = await supabase.rpc('marketing_outreach_sending_status')
    if (error) { setErr(error.message); return }
    setSt(data); setErr('')
  }
  useEffect(() => { load() }, [])

  async function master() {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('marketing_outreach_set_paused', { p_paused: !st.paused })
    setBusy(false)
    if (error) setErr(error.message)
    load()
  }

  const anyOn = (st?.mailboxes || []).some((m) => m.active)
  return (
    <div className="card mb16" id="outreach-sending">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Sending</h3>
        <span className="sub">Approved emails go out from getjourneyhvac.com on weekdays, {st?.window || '8:30–4:30'} Eastern, spaced through the day.</span>
        <div className="spacer" />
        {st && (
          <button className={'btn' + (st.paused ? ' approve' : ' reject')} disabled={busy || (st.paused && !anyOn)} onClick={master}
            title={st.paused && !anyOn ? 'Turn on at least one mailbox first' : ''}>
            {st.paused ? 'Start sending' : 'Stop all sending now'}
          </button>
        )}
      </div>
      <div className="card-body">
        {err && <div style={{ color: '#b42318', marginBottom: 8, fontSize: 13 }}>{err}</div>}
        {!st && !err && <div className="muted">Loading…</div>}
        {st && (
          <>
            <div style={{ marginBottom: 10, fontSize: 13.5 }}>
              Sending is <b style={{ color: st.paused ? '#b42318' : '#067647' }}>{st.paused ? 'stopped' : 'on'}</b> · {st.approved_waiting} approved email{st.approved_waiting === 1 ? '' : 's'} waiting to go out.
              <span className="muted"> New mailboxes warm up slowly: 3 a day the first week, then 6, 10, 15, and up to 20.</span>
            </div>
            <label className="muted" style={{ fontSize: 13, display: 'block', marginBottom: 10 }}>Send test emails to&nbsp;
              <input value={testTo} onChange={(e) => setTestTo(e.target.value.trim())} style={{ ...input, width: 240 }} />
            </label>
            {(st.mailboxes || []).map((mb) => <Mailbox key={mb.id} mb={mb} testTo={testTo} onChange={load} />)}
            <div className="muted" style={{ fontSize: 12.5 }}>
              Every email gets your signature, the PO Box and a one-click unsubscribe. Anyone who unsubscribes is never emailed again at that address.
              If a mailbox password stops working, that mailbox switches itself off so the account isn't locked.
            </div>
          </>
        )}
      </div>
    </div>
  )
}
