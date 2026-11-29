// Marketing · Email sequences — automatic follow-up emails.
// Three built-in sequences (estimate follow-up, after the job, new lead follow-up). Each is OFF until the
// company switches it on, and only records created after it is switched on are included. The sending
// itself runs on a schedule (edge function `email-sequences`): it stops on its own the moment the customer
// acts (approves, declines, books, unsubscribes), sends only from the company's verified sender, and only
// 9 AM–6 PM Eastern, Monday–Saturday.
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../utils/supabase'
import AiAssist from '../../AiAssist'
import './marketing.css'

const TRIGGER = {
  estimate_followup: 'after the estimate is sent',
  after_job: 'after the job is completed',
  lead_followup: 'after the lead comes in',
}
const ORDER = ['estimate_followup', 'after_job', 'lead_followup']
const FIELDS = [
  ['{first_name}', "customer's first name"],
  ['{company}', 'your company name'],
  ['{company_phone}', 'your phone number'],
  ['{link}', 'link to the estimate (estimate follow-up only)'],
  ['{review_link}', 'your Google review link (Company Profile)'],
  ['{plan_link}', 'maintenance-plan signup link (after the job only)'],
]
const STATUS = { active: 'In progress', completed: 'Finished', stopped: 'Stopped' }
const WRITE_SYS = `You write short follow-up emails for a local HVAC contractor. The company's brand is honest and no-pressure: helpful, warm, plain-spoken, never pushy, no fake urgency, no exaggerated claims. Keep it under 120 words. Use these placeholders exactly where they fit: {first_name}, {company}, {company_phone}, and the link placeholder given in the facts. Output ONLY the email body text (no subject line), with blank lines between short paragraphs, ending with {company} on its own line.`

const when = (d) => (d ? new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')

export default function EmailSequences({ profile }) {
  const isSuper = !profile?.org_id
  const canEdit = isSuper || ['org_admin', 'super_admin'].includes(profile?.role)
  const [orgs, setOrgs] = useState([])
  const [selOrg, setSelOrg] = useState('')
  const orgId = profile?.org_id || selOrg

  const [seqs, setSeqs] = useState(null)
  const [steps, setSteps] = useState({})
  const [org, setOrg] = useState(null)
  const [enr, setEnr] = useState([])
  const [counts, setCounts] = useState({})
  const [edit, setEdit] = useState(null) // { seqId, step_no, delay_days, subject, body }
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [testTo, setTestTo] = useState('')

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setTestTo(data?.user?.email || ''))
    if (!isSuper) return
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
      const l = data || []
      setOrgs(l)
      const saved = localStorage.getItem('mkt_org')
      setSelOrg((saved && l.find((o) => o.id === saved)?.id) || l.find((o) => /journey \(platform\)/i.test(o.name))?.id || l[0]?.id || '')
    })
  }, [isSuper])
  function changeOrg(id) { setSelOrg(id); localStorage.setItem('mkt_org', id); setSeqs(null); setEdit(null) }

  const load = useCallback(async () => {
    if (!orgId) return
    await supabase.rpc('ensure_email_sequences', { p_org: orgId })
    const [{ data: s }, { data: st }, { data: o }, { data: e }] = await Promise.all([
      supabase.from('email_sequences').select('*').eq('org_id', orgId),
      supabase.from('email_sequence_steps').select('*').eq('org_id', orgId).order('step_no'),
      supabase.from('organizations').select('name, email_sender_status, email_from_address, google_review_url, business_street').eq('id', orgId).maybeSingle(),
      supabase.from('email_sequence_enrollments').select('*').eq('org_id', orgId).order('started_at', { ascending: false }).limit(40),
    ])
    const list = (s || []).sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key))
    const byS = {}
    ;(st || []).forEach((x) => { (byS[x.sequence_id] = byS[x.sequence_id] || []).push(x) })
    const c = {}
    for (const q of list) {
      const [{ count: a }, { count: d }] = await Promise.all([
        supabase.from('email_sequence_enrollments').select('id', { count: 'exact', head: true }).eq('sequence_id', q.id).eq('status', 'active'),
        supabase.from('email_sequence_enrollments').select('id', { count: 'exact', head: true }).eq('sequence_id', q.id).neq('status', 'active'),
      ])
      c[q.id] = { active: a || 0, done: d || 0 }
    }
    setSeqs(list); setSteps(byS); setOrg(o); setEnr(e || []); setCounts(c)
  }, [orgId])
  useEffect(() => { load() }, [load])

  async function toggle(s) {
    if (!canEdit) return
    if (!s.enabled && !window.confirm(`Turn on "${s.name}"?\n\nFrom now on Journey will email customers automatically for new ${s.key === 'estimate_followup' ? 'estimates you send' : s.key === 'after_job' ? 'completed jobs' : 'leads'}. Nothing already in the system gets emailed. It stops on its own when the customer acts.`)) return
    setBusy(true)
    const { error } = await supabase.from('email_sequences').update({ enabled: !s.enabled }).eq('id', s.id)
    setBusy(false)
    if (error) return setMsg('Could not save: ' + error.message)
    setMsg(!s.enabled ? `"${s.name}" is on.` : `"${s.name}" is off. Anyone partway through stops getting these emails.`)
    load()
  }

  async function saveStep() {
    const d = Math.max(0, Math.min(365, parseInt(edit.delay_days, 10) || 0))
    if (!edit.subject.trim() || !edit.body.trim()) return setMsg('Subject and message are both needed.')
    setBusy(true)
    const { error } = await supabase.from('email_sequence_steps').update({ delay_days: d, subject: edit.subject.trim(), body: edit.body.trim() }).eq('sequence_id', edit.seqId).eq('step_no', edit.step_no)
    setBusy(false)
    if (error) return setMsg('Could not save: ' + error.message)
    setMsg('Saved.'); setEdit(null); load()
  }

  async function sendTest(seqId, stepNo) {
    setBusy(true); setMsg('')
    const { data, error } = await supabase.functions.invoke('email-sequences', { body: { action: 'test', sequence_id: seqId, step_no: stepNo, to: testTo } })
    setBusy(false)
    if (error || data?.error) {
      let m = data?.error || error?.message
      try { const j = await error?.context?.json?.(); if (j?.error) m = j.error } catch { /* keep m */ }
      return setMsg('Test not sent: ' + m)
    }
    setMsg(`Test email sent to ${data.to}.`)
  }

  async function stopOne(e) {
    if (!window.confirm(`Stop the follow-up emails to ${e.email}?`)) return
    await supabase.from('email_sequence_enrollments').update({ status: 'stopped', stop_reason: 'stopped by the office', next_send_at: null }).eq('id', e.id)
    load()
  }

  const seqName = (id) => seqs?.find((s) => s.id === id)?.name || ''
  const senderOk = org?.email_sender_status === 'verified' && org?.email_from_address

  return (
    <div className="mkt">
      <div className="view-head">
        <h2>Email sequences</h2>
        <p>Automatic follow-up emails. Switch one on and Journey follows up for you, then stops on its own the moment the customer acts: approves, declines, books or unsubscribes.</p>
      </div>

      {isSuper && (
        <div className="card mb16">
          <div className="card-head">
            <h3>Company</h3>
            <div className="spacer" />
            <select value={selOrg} onChange={(e) => changeOrg(e.target.value)} style={{ padding: '8px 11px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14, minWidth: 220 }}>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
        </div>
      )}

      {org && !senderOk && (
        <div className="note mb16"><span className="i">!</span><span>Your company's email sender isn't verified yet, so no sequence emails can go out. Set it up in <b>Company Profile → Email sender</b>.</span></div>
      )}
      {org && !org.business_street && (
        <div className="note mb16"><span className="i">i</span><span>Add your business or mailing address in Company Profile. It's printed at the bottom of every follow-up email, as the law for business email requires.</span></div>
      )}
      {msg && <div className="note mb16"><span className="i">i</span><span>{msg}</span></div>}

      {seqs === null && <p className="muted">Loading…</p>}
      {seqs && seqs.map((s) => {
        const st = steps[s.id] || []
        return (
          <div className="card mb16" key={s.id}>
            <div className="card-head" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>{s.name}</h3>
              <span className="tag" style={{ background: s.enabled ? '#e3f1e8' : '#eef2f6', color: s.enabled ? '#166534' : '#5a6b80' }}>{s.enabled ? 'On' : 'Off'}</span>
              <span className="muted" style={{ fontSize: 12.5 }}>{counts[s.id]?.active || 0} in progress · {counts[s.id]?.done || 0} finished or stopped</span>
              <div className="spacer" style={{ flex: 1 }} />
              {canEdit && <button className={'btn' + (s.enabled ? '' : ' approve')} disabled={busy} onClick={() => toggle(s)}>{s.enabled ? 'Turn off' : 'Turn on'}</button>}
            </div>
            <div className="card-body">
              <p className="muted" style={{ marginTop: 0 }}>{s.description}</p>
              {s.key === 'after_job' && org && !org.google_review_url && (
                <p className="muted" style={{ fontSize: 12.5 }}>No Google review link is set in Company Profile, so the review line is left out of the thank-you email until you add one.</p>
              )}
              {st.map((x) => {
                const isEd = edit && edit.seqId === s.id && edit.step_no === x.step_no
                return (
                  <div key={x.id} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginTop: 10, background: '#fbfcfe' }}>
                    {!isEd && (
                      <>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 13.5 }}>Email {x.step_no}</strong>
                          <span className="muted" style={{ fontSize: 12.5 }}>{x.delay_days} day{x.delay_days === 1 ? '' : 's'} {x.step_no === 1 ? TRIGGER[s.key] : 'after the previous email'}{x.send_if === 'no_plan' ? ' · only if they have no maintenance plan' : ''}</span>
                          <div style={{ flex: 1 }} />
                          {canEdit && <button className="btn ghost" onClick={() => setEdit({ seqId: s.id, step_no: x.step_no, delay_days: x.delay_days, subject: x.subject, body: x.body })}>Edit</button>}
                          <button className="btn ghost" disabled={busy || !senderOk} title={senderOk ? '' : 'Verify your email sender first'} onClick={() => sendTest(s.id, x.step_no)}>Send me a test</button>
                        </div>
                        <div style={{ fontWeight: 600, fontSize: 13.5, marginTop: 8 }}>{x.subject}</div>
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: '#334155', marginTop: 6, lineHeight: 1.45 }}>{x.body}</div>
                      </>
                    )}
                    {isEd && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: 13.5 }}>Email {x.step_no}: send</strong>
                          <input type="number" min="0" max="365" value={edit.delay_days} onChange={(e) => setEdit({ ...edit, delay_days: e.target.value })} style={{ width: 70, padding: '6px 8px', border: '1px solid #cdd7e1', borderRadius: 8 }} />
                          <span className="muted" style={{ fontSize: 13 }}>days {x.step_no === 1 ? TRIGGER[s.key] : 'after the previous email'}</span>
                        </div>
                        <label style={{ fontSize: 12.5, fontWeight: 600 }}>Subject
                          <input value={edit.subject} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14 }} />
                        </label>
                        <label style={{ fontSize: 12.5, fontWeight: 600 }}>Message
                          <textarea rows={10} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14, fontFamily: 'inherit', lineHeight: 1.45 }} />
                        </label>
                        <div className="muted" style={{ fontSize: 12 }}>
                          Fill-ins: {FIELDS.map(([k, d], i) => <span key={k}>{i ? ' · ' : ''}<code>{k}</code> {d}</span>)}. A line with a link that isn't available is left out automatically.
                        </div>
                        <AiAssist compact label="✦ Write with Quincy" title="Draft this email"
                          system={WRITE_SYS}
                          prompt={`Write email ${x.step_no} of the "${s.name}" sequence. It is sent ${edit.delay_days} days ${x.step_no === 1 ? TRIGGER[s.key] : 'after the previous email'}.`}
                          context={{ sequence: s.name, purpose: s.description, email_number: x.step_no, total_emails: st.length, link_placeholder: s.key === 'estimate_followup' ? '{link}' : s.key === 'after_job' ? (x.send_if === 'no_plan' ? '{plan_link}' : '{review_link}') : 'none', current_draft: edit.body }}
                          onInsert={(t) => setEdit((cur) => ({ ...cur, body: t }))} insertLabel="Use this" />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button className="btn approve" disabled={busy} onClick={saveStep}>Save</button>
                          <button className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {seqs && (
        <div className="card mb16">
          <div className="card-head" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>Test emails go to</h3>
            <input value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@company.com" style={{ padding: '7px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14, minWidth: 260 }} />
          </div>
        </div>
      )}

      {seqs && (
        <div className="card">
          <div className="card-head"><h3>Recent follow-ups</h3></div>
          <div className="card-body">
            {enr.length === 0 && <p className="muted" style={{ margin: 0 }}>No one has been followed up with yet. Once a sequence is on, customers show up here as they're added.</p>}
            {enr.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead><tr style={{ textAlign: 'left', color: '#5a6b80' }}>
                    <th style={{ padding: '6px 8px' }}>Customer</th><th style={{ padding: '6px 8px' }}>Sequence</th><th style={{ padding: '6px 8px' }}>Status</th><th style={{ padding: '6px 8px' }}>Next email</th><th style={{ padding: '6px 8px' }}>Note</th><th />
                  </tr></thead>
                  <tbody>
                    {enr.map((e) => (
                      <tr key={e.id} style={{ borderTop: '1px solid #eef2f6' }}>
                        <td style={{ padding: '7px 8px' }}>{e.first_name ? `${e.first_name} · ` : ''}{e.email}</td>
                        <td style={{ padding: '7px 8px' }}>{seqName(e.sequence_id)}</td>
                        <td style={{ padding: '7px 8px' }}>{STATUS[e.status] || e.status}</td>
                        <td style={{ padding: '7px 8px' }}>{e.status === 'active' ? `Email ${e.next_step} · ${when(e.next_send_at)}` : '—'}</td>
                        <td style={{ padding: '7px 8px', color: '#5a6b80' }}>{e.stop_reason || ''}</td>
                        <td style={{ padding: '7px 8px' }}>{e.status === 'active' && <button className="btn ghost" onClick={() => stopOne(e)}>Stop</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
