// OutreachQueue — "Today's Queue" for Journey's own prospecting emails (super admins only).
// Quincy drafts the first email for researched companies (outreach-draft); every draft waits here for
// Lloyd to approve, edit or skip. Approving does NOT send: sending stays off until the outreach
// mailboxes are set up and the master switch is turned on. The database refuses to approve any email
// that mentions price, or one addressed to someone on the Do Not Contact list.
import { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import OutreachSending from './OutreachSending'
import OutreachReplies from './OutreachReplies'

const fmt = (n) => (n ?? 0).toLocaleString()
const day = (ts) => (ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const input = { padding: '7px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 13.5 }
const PRICE = /(\$\s*\d|\d\s*(dollars|bucks)|\bprice[sd]?\b|\bpricing\b|\bcosts?\b|\bper month\b|\/\s*mo(nth)?\b|\bmonthly fee|\bdiscount|\b\d+\s*%\s*off|\bsubscription fee|\bfees?\b|\bafford)/i
const PRESENT = /\b(my (own )?(shop|company|business|crew|techs?)|i use (it|journey)|we use (it|journey)|run(s|ning)? (his|my) (own )?(shop|company)|use(s|d)? it (every day|daily) in)\b/i
const TABS = [['draft', 'Waiting for you'], ['approved', 'Approved (waiting to send)'], ['skipped', 'Skipped'], ['sent', 'Sent'], ['failed', 'Failed']]

function Draft({ m, settings, onDone, readOnly }) {
  const [subject, setSubject] = useState(m.subject || '')
  const [body, setBody] = useState(m.body || '')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [redo, setRedo] = useState(null)   // null = closed; string = Lloyd's note for the re-draft
  // When the email changes on the server (e.g. the Facebook line added after Lloyd visits the page), show the new text.
  useEffect(() => { setBody(m.body || '') }, [m.body])
  const changed = subject !== (m.subject || '') || body !== (m.body || '')
  // Lloyd opens the company's Facebook page from here: Journey records the visit, and the first email gains
  // "I visited your Facebook page." (only ever after a real visit).
  async function visitFacebook() {
    const { error } = await supabase.rpc('marketing_prospect_facebook_visited', { p_company: m.company_id })
    if (error) setErr(error.message); else onDone()
  }
  const priceHit = PRICE.test(subject) || PRICE.test(body)
  const presentHit = PRESENT.test(body)
  const words = body.trim() ? body.trim().split(/\s+/).length : 0

  // Re-draft: the current version is kept on record (cancelled) and Quincy writes a fresh one,
  // following Lloyd's note if he gave one.
  async function redraft() {
    setBusy('redraft'); setErr('')
    const { data, error } = await supabase.rpc('marketing_outreach_decide', { p_message: m.id, p_action: 'redraft', p_note: redo || null })
    if (error) { setBusy(''); setErr(error.message); return }
    const { data: d, error: e2 } = await supabase.functions.invoke('outreach-draft', { body: { target_id: data?.target_id, step: m.step, instruction: redo || '' } })
    setBusy('')
    if (e2 || d?.error || d?.drafted?.[0]?.error) { setErr('The new version failed: ' + (e2?.message || d?.error || d?.drafted?.[0]?.error)); onDone(); return }
    setRedo(null)
    onDone()
  }

  async function act(action, note) {
    setBusy(action); setErr('')
    const { error } = await supabase.rpc('marketing_outreach_decide', {
      p_message: m.id, p_action: action, p_subject: changed ? subject : null, p_body: changed ? body : null, p_note: note ?? null,
    })
    setBusy('')
    if (error) { setErr(error.message); return }
    onDone()
  }

  const fitColor = m.fit >= 70 ? 'var(--green)' : m.fit >= 40 ? 'var(--amber)' : 'var(--ink-3)'
  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 14, marginBottom: 12, background: '#fff' }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <b style={{ fontSize: 15 }}>{m.trade_name || m.company}</b>
        {m.step > 1 && <span style={{ fontSize: 12, fontWeight: 600, color: '#176E7A', background: '#E3F1F2', borderRadius: 6, padding: '2px 8px' }}>Follow-up #{m.step} · same thread, no reply yet</span>}
        <span className="muted">{m.city}{m.county_name ? ` · ${m.county_name}` : ''}</span>
        <span style={{ color: fitColor, fontWeight: 600, fontFamily: 'var(--mono)' }}>fit {m.fit ?? '—'}</span>
        {m.website && <a href={m.website} target="_blank" rel="noreferrer">website</a>}
        {m.facebook_url && <a href={m.facebook_url} target="_blank" rel="noreferrer" onClick={visitFacebook}
          title={m.facebook_status === 'visited' ? 'You visited this page' : 'Open their Facebook page. Journey records the visit and adds "I visited your Facebook page." to the email.'}>
          {m.facebook_status === 'visited' ? 'Facebook ✓ visited' : 'Facebook: visit'}</a>}
        <div style={{ flex: 1 }} />
        <span className="muted" style={{ fontSize: 12 }}>To: <b>{m.to_email}</b> ({m.email_kind === 'personal' ? 'owner\'s own address' : 'shared office address'})</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap', paddingBottom: 10, borderBottom: '1px solid var(--line-2)' }}>
        <span className="muted" style={{ fontSize: 12 }}>{words} words{m.edited ? ' · edited by you' : ''}</span>
        {(priceHit || m.flags?.price) && <span style={{ color: 'var(--red)', fontSize: 12.5, fontWeight: 600 }}>Mentions price or money. Remove it before approving.</span>}
        {presentHit && <span style={{ color: 'var(--red)', fontSize: 12.5, fontWeight: 600 }}>Says you run a company or use Journey now. Use past tense only.</span>}
        {err && <span style={{ color: 'var(--red)', fontSize: 12.5 }}>{err}</span>}
        <div style={{ flex: 1 }} />
        {m.status === 'draft' && <>
          {changed && <button className="btn" onClick={() => act('save')} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>}
          <button className="btn" onClick={() => setRedo(redo === null ? '' : null)} disabled={!!busy} title="Have Quincy write a new version of this email">Re-draft</button>
          <button className="btn reject" onClick={() => { const why = window.prompt('Skip this company? Quincy won\'t draft to them again.\n\nOptional: why (for your records)', ''); if (why !== null) act('skip', why) }} disabled={!!busy}>Skip</button>
          <button className="btn approve" onClick={() => act('approve')} disabled={!!busy || priceHit || presentHit || !subject.trim() || !body.trim()}>{busy === 'approve' ? 'Approving…' : changed ? 'Approve with my changes' : 'Approve'}</button>
        </>}
        {m.status === 'approved' && <>
          <span className="muted" style={{ fontSize: 12 }}>Approved {day(m.approved_at)}</span>
          <button className="btn ghost" onClick={() => act('unapprove')} disabled={!!busy}>Move back to waiting</button>
        </>}
        {m.status === 'skipped' && m.decided_note && <span className="muted" style={{ fontSize: 12 }}>Skipped: {m.decided_note}</span>}
      </div>
      {redo !== null && m.status === 'draft' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input autoFocus style={{ ...input, flex: 1, minWidth: 280 }} value={redo} onChange={(e) => setRedo(e.target.value)}
            placeholder="What should Quincy change? (optional), e.g. lead with their maintenance plans, shorter, friendlier opening"
            onKeyDown={(e) => { if (e.key === 'Enter') redraft() }} />
          <button className="btn approve" onClick={redraft} disabled={!!busy}>{busy === 'redraft' ? 'Quincy is rewriting… (about 30 seconds)' : 'Write a new version'}</button>
          <button className="btn ghost" onClick={() => setRedo(null)} disabled={!!busy}>Cancel</button>
        </div>
      )}
      {m.research_basis && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Opening detail from Quincy's research: {m.research_basis}</div>}
      <div style={{ marginTop: 10 }}>
        <input style={{ ...input, width: '100%', fontWeight: 600 }} value={subject} readOnly={readOnly} onChange={(e) => setSubject(e.target.value)} />
        <textarea style={{ ...input, width: '100%', marginTop: 6, minHeight: 190, fontFamily: 'inherit', lineHeight: 1.5 }} value={body} readOnly={readOnly} onChange={(e) => setBody(e.target.value)} />
        <div style={{ fontSize: 12.5, color: 'var(--ink-3)', whiteSpace: 'pre-line', borderLeft: '3px solid var(--line)', paddingLeft: 10, marginTop: 4 }}>
          {m.step < Number(settings?.sequence_emails || 3) ? (settings?.sign_name || 'Lloyd Brooks') : `${settings?.sign_name || 'Lloyd Brooks'}\n${settings?.sign_title || 'Founder'}, Journey-HVAC\n${settings?.sign_phone || '(844) 625-1351'}\n\n--\nJourney-HVAC · PO Box 1954, Ocala, FL 34478\nIf you'd rather not hear from me again, reply "unsubscribe" or use this link: (their own unsubscribe link)`}
        </div>
        <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>The signature and footer above are added automatically when the email is sent.</div>
      </div>
    </div>
  )
}

export default function OutreachQueue({ settings, saveSetting }) {
  const [tab, setTab] = useState('draft')
  const [q, setQ] = useState(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')

  async function load(t = tab) {
    const { data, error } = await supabase.rpc('marketing_outreach_queue', { p_status: t, p_limit: 100 })
    if (error) { setNote('Could not load the queue: ' + error.message); setQ({ rows: [], counts: {} }); return }
    setQ(data || { rows: [], counts: {} })
  }
  useEffect(() => { setQ(null); load(tab) }, [tab])  // eslint-disable-line react-hooks/exhaustive-deps

  async function draftNow() {
    setBusy('draft'); setNote('')
    const { data, error } = await supabase.functions.invoke('outreach-draft', { body: { limit: 5 } })
    setBusy('')
    if (error || data?.error) { setNote('Drafting failed: ' + (error?.message || data?.error)); return }
    const d = data?.drafted || []
    setNote(d.length ? `Quincy drafted ${d.filter((x) => !x.error).length} email${d.length === 1 ? '' : 's'}${d.some((x) => x.error) ? ` (${d.filter((x) => x.error).length} failed)` : ''}.` : (data?.note || 'Nobody is waiting for a first email right now.'))
    if (tab !== 'draft') setTab('draft'); else load('draft')
  }

  const counts = q?.counts || {}
  return (
    <>
    <OutreachSending />
    <OutreachReplies />
    <div className="card mb16" id="todays-queue">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Today's Queue</h3>
        <span className="sub">Quincy's first emails, waiting for your OK. Approved emails go out only while Sending (above) is on.</span>
        <div className="spacer" />
        <label className="muted" style={{ fontSize: 13 }}>Drafts per day&nbsp;
          <input type="number" min="0" max="200" step="5" key={settings?.draft_daily_cap ?? 20} defaultValue={settings?.draft_daily_cap ?? 20} style={{ ...input, width: 70 }}
            onBlur={(e) => saveSetting({ draft_daily_cap: Math.max(0, Math.min(200, Number(e.target.value) || 0)) })} />
        </label>
        <button className={'btn' + (settings?.draft_autopilot ? ' reject' : ' approve')} onClick={() => saveSetting({ draft_autopilot: !settings?.draft_autopilot })}>
          {settings?.draft_autopilot ? 'Turn drafting off' : 'Turn drafting on'}
        </button>
        <button className="btn" onClick={draftNow} disabled={!!busy}>{busy === 'draft' ? 'Quincy is writing… (about a minute)' : 'Draft 5 more now'}</button>
      </div>
      <div className="card-body" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {TABS.map(([k, l]) => (
            <button key={k} className={'btn' + (tab === k ? ' approve' : ' ghost')} style={{ padding: '4px 12px' }} onClick={() => setTab(k)}>{l} ({fmt(counts[k])})</button>
          ))}
          <div style={{ flex: 1 }} />
          <span className="muted" style={{ fontSize: 12.5 }}>
            Drafting is <b>{settings?.draft_autopilot ? 'on' : 'off'}</b> (8 AM–8 PM, up to {fmt(settings?.draft_daily_cap ?? 20)} a day) · {fmt(q?.drafted_today)} drafted today · {fmt(q?.candidates)}{q?.candidates >= 20 ? '+' : ''} companies ready for a first email (fit {settings?.fit_cutoff ?? 60}+ with an email)
          </span>
        </div>
        {note && <div style={{ marginTop: 8, fontSize: 13 }}>{note}</div>}
      </div>
      <div className="card-body" style={{ maxHeight: 900, overflow: 'auto', background: 'var(--bg-2, #f6f8fb)' }}>
        {q === null && <div className="muted">Loading…</div>}
        {q && !q.rows?.length && <div className="muted">{tab === 'draft' ? 'Nothing waiting. Quincy drafts more through the day, or click "Draft 5 more now".' : 'None yet.'}</div>}
        {(q?.rows || []).map((m) => <Draft key={m.id} m={m} settings={settings} readOnly={m.status !== 'draft'} onDone={() => load(tab)} />)}
      </div>
    </div>
    </>
  )
}
