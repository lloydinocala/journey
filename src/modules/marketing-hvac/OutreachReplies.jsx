// OutreachReplies — replies to Journey's outreach emails, read from the getjourneyhvac.com inboxes
// every 15 minutes and labeled by Quincy. The label has already been acted on (opt-out recorded,
// bounce marked, interested → Sales Leads, follow-ups stopped). Lloyd can change a label if Quincy
// got it wrong; the new label is acted on the same way. Nothing is ever deleted.
import { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'

const LABELS = {
  interested: ['Interested', '#067647'], not_now: ['Not now', '#b54708'], not_interested: ['Not interested', '#475467'],
  unsubscribe: ['Opted out', '#b42318'], bounce: ['Bounced', '#b42318'], out_of_office: ['Away (auto-reply)', '#475467'], other: ['Other', '#475467'],
}
const when = (ts) => (ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

function Reply({ r, onDone }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function decide(args) {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('marketing_outreach_reply_decide', { p_reply: r.id, ...args })
    setBusy(false)
    if (error) setErr(error.message); else onDone()
  }
  const [lab, color] = LABELS[r.label] || [r.label, '#475467']
  return (
    <div style={{ border: '1px solid #dfe6ee', borderRadius: 10, padding: 12, background: '#fff', marginBottom: 10, opacity: r.handled_at ? 0.65 : 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <b style={{ color }}>{lab}</b>
        <span style={{ fontWeight: 600 }}>{r.company || r.from_email}</span>
        <span className="muted" style={{ fontSize: 12.5 }}>{r.to_name ? r.to_name + ' · ' : ''}{r.from_email}{r.city ? ' · ' + r.city : ''}{r.business_phone ? ' · ' + r.business_phone : ''}</span>
        <div style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12.5 }}>{when(r.received_at)} · to {r.mailbox}</span>
      </div>
      <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>Re: {r.sent_subject}</div>
      <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, marginTop: 8, padding: 10, background: '#f6f8fb', borderRadius: 8, maxHeight: 220, overflow: 'auto' }}>{r.body_text || '(no text)'}</div>
      <div style={{ fontSize: 12.5, marginTop: 6 }}>
        <span className="muted">Quincy: {r.label_reason || '—'}</span>
        {r.action_taken && <> · <b>Done: {r.action_taken}</b></>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8 }}>
        <label className="muted" style={{ fontSize: 12.5 }}>Change label&nbsp;
          <select value={r.label} disabled={busy} onChange={(e) => decide({ p_label: e.target.value })} style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid #cdd7e1' }}>
            {Object.entries(LABELS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <a className="btn ghost" href={`mailto:${r.from_email}?subject=${encodeURIComponent('Re: ' + (r.sent_subject || ''))}`}>Reply by email</a>
        {r.sales_lead_id && <a className="btn ghost" href="/sales-leads">Open in Sales Leads</a>}
        <div style={{ flex: 1 }} />
        <button className="btn" disabled={busy} onClick={() => decide({ p_handled: !r.handled_at })}>{r.handled_at ? 'Reopen' : 'Mark handled'}</button>
      </div>
      {err && <div style={{ color: '#b42318', fontSize: 13, marginTop: 6 }}>{err}</div>}
    </div>
  )
}

export default function OutreachReplies() {
  const [openOnly, setOpenOnly] = useState(true)
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  async function load(o = openOnly) {
    const { data, error } = await supabase.rpc('marketing_outreach_replies_list', { p_open_only: o, p_limit: 100 })
    if (error) { setErr(error.message); return }
    setD(data); setErr('')
  }
  useEffect(() => { load(openOnly) }, [openOnly])  // eslint-disable-line react-hooks/exhaustive-deps

  async function checkNow() {
    setBusy(true); setNote('')
    const { data, error } = await supabase.functions.invoke('outreach-replies', { body: {} })
    setBusy(false)
    if (error || !data?.ok) { setNote('Check failed: ' + (error?.message || data?.error)); return }
    const n = (data.report || []).reduce((a, b) => a + (b.handled?.length || 0), 0)
    const bad = (data.report || []).filter((b) => b.error).map((b) => `${b.box}: ${b.error}`)
    setNote(bad.length ? 'Problem reading: ' + bad.join('; ') : n ? `${n} new repl${n === 1 ? 'y' : 'ies'} found.` : 'No new replies.')
    load()
  }

  return (
    <div className="card mb16" id="outreach-replies">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Replies{d?.open ? ` (${d.open} open)` : ''}</h3>
        <span className="sub">Read every 15 minutes. Opt-outs and bounces are handled automatically; interested replies go to Sales Leads.</span>
        <div className="spacer" />
        <button className={'btn' + (openOnly ? ' approve' : ' ghost')} onClick={() => setOpenOnly(true)}>Open</button>
        <button className={'btn' + (!openOnly ? ' approve' : ' ghost')} onClick={() => setOpenOnly(false)}>All</button>
        <button className="btn" disabled={busy} onClick={checkNow}>{busy ? 'Checking…' : 'Check now'}</button>
      </div>
      <div className="card-body" style={{ maxHeight: 700, overflow: 'auto', background: 'var(--bg-2, #f6f8fb)' }}>
        {err && <div style={{ color: '#b42318', fontSize: 13 }}>{err}</div>}
        {note && <div style={{ fontSize: 13, marginBottom: 8 }}>{note}</div>}
        {!d && !err && <div className="muted">Loading…</div>}
        {d && !d.rows?.length && <div className="muted">{openOnly ? 'No replies waiting for you.' : 'No replies yet.'}</div>}
        {(d?.rows || []).map((r) => <Reply key={r.id} r={r} onDone={() => load()} />)}
      </div>
    </div>
  )
}
