import { useState, useEffect } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { Capacitor } from '@capacitor/core'

// A subscriber's own Journey-HVAC subscription (what THEY pay Journey), billed through Journey's
// Stripe account by the platform-billing edge function.
//   <PayJourney/>          public page /pay/:token — the subscriber's setup page (never expires):
//                          sign the Subscriber Agreement → pay → create password → business details → get the app
//   <JourneyBillingPanel/> the same billing view inside Settings (org admin) and Plans & Entitlements (office)
// Journey is never sold or paid for inside the store apps (Apple/Google rules) — only on the website.

const PHONE = '(844) 625-1351'
const money = (cents) => '$' + (Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dollars = (n) => '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })
const when = (iso) => new Date(iso).toLocaleString(undefined, { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const STATUS = {
  active: ['Active', '#166534', '#E3F1E8'], trialing: ['Active (trial)', '#166534', '#E3F1E8'],
  past_due: ['Payment failed — please update your card', '#92400E', '#FEF3C7'], unpaid: ['Unpaid', '#B00020', '#FBE7E7'],
  incomplete: ['Waiting on first payment', '#92400E', '#FEF3C7'], canceled: ['Canceled', '#64748B', '#EEF1F5'],
}
const ACTIVE = ['active', 'trialing', 'past_due', 'unpaid', 'incomplete']
const OK_MSG = /copied|updated|matches|connected|sent|saved/i

async function call(body) {
  const { data, error } = await supabase.functions.invoke('platform-billing', { body })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json(); if (j?.error) msg = j.error } catch { /* keep generic */ }
    return { error: msg }
  }
  return data
}

// Opens the signed copy, exactly as signed, in a printable window.
async function openSignedCopy(who) {
  const w = window.open('', '_blank')
  const r = await call({ action: 'signed_copy', ...who })
  if (!w) return
  if (r?.error) { w.document.write(`<p style="font-family:sans-serif">${r.error}</p>`); return }
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${r.title} — signed copy</title><style>body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1F2A37;line-height:1.55;max-width:820px;margin:0 auto;padding:28px 20px}h2{color:#0B2545;font-size:18px;margin:24px 0 8px}p,li{font-size:14.5px}@media print{button{display:none}}</style></head><body><button onclick="window.print()" style="float:right;padding:8px 14px;font-weight:700">Print / save as PDF</button>${r.html}</body></html>`)
  w.document.close()
}

const NATIVE = (() => { try { return Capacitor.isNativePlatform() } catch { return false } })()
export function JourneyBillingPanel(props) {
  if (NATIVE) return null
  return <BillingPanelInner {...props} />
}

function PlanCard({ t, interval }) {
  if (!t) return null
  return (
    <div style={{ border: '1px solid #D5DAE1', borderRadius: 10, padding: '12px 14px', marginBottom: 14, background: '#F8FAFC', maxWidth: 520 }}>
      <div style={{ fontWeight: 900, fontSize: 17, color: '#0B2545' }}>{t.name} plan</div>
      {t.tagline && <div style={{ fontSize: 13, color: '#64748B', marginBottom: 6 }}>{t.tagline}</div>}
      <div style={{ fontSize: 14, lineHeight: 1.6 }}>
        <b>{dollars(t.monthly)}</b>/month{interval === 'month' ? ' (selected)' : ''}<br />
        <b>{dollars(t.commit)}</b>/month with a 1-year commitment{interval === 'commit' ? ' (selected)' : ''}<br />
        <b>{dollars(t.annual)}</b>/month billed yearly{interval === 'year' ? ' (selected)' : ''}<br />
        Up to {t.seats} users{t.seats > t.users ? ` (${t.users} included + ${t.seats - t.users} extra)` : ''}<br />
        Clara, your AI receptionist: {Number(t.clara_minutes || 0).toLocaleString()} minutes a month, then {dollars(t.clara_overage)}/minute
        {t.setup_list > 0 && <><br />Done-For-You Setup: {t.setup_fee > 0 ? <><b>{dollars(t.setup_fee)}</b> one time{t.setup_waive_with_commit ? <span style={{ color: '#166534' }}> (waived with a yearly plan or a 1-year commitment)</span> : null}</> : <><s>{dollars(t.setup_list)}</s> <b style={{ color: '#166534' }}>waived</b>{t.setup_waive_with_commit ? ' with your commitment' : ''}</>}</>}
      </div>
    </div>
  )
}

function AgreementStep({ who, defaultEmail, onSigned }) {
  const [a, setA] = useState(null)
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [email, setEmail] = useState(defaultEmail || '')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { call({ action: 'agreement', ...who }).then((r) => (r?.error ? setMsg(r.error) : setA(r))) }, [JSON.stringify(who)])
  useEffect(() => { if (defaultEmail && !email) setEmail(defaultEmail) }, [defaultEmail])

  async function sign(e) {
    e.preventDefault(); setMsg('')
    if (name.trim().length < 3) { setMsg('Type your full name to sign.'); return }
    if (!agree) { setMsg('Tick the box to agree.'); return }
    setBusy(true)
    const r = await call({ action: 'sign', ...who, name: name.trim(), title: title.trim(), email: email.trim(), agree: true })
    setBusy(false)
    if (r?.error) { setMsg(r.error); return }
    onSigned?.(r.signed)
  }

  const inp = { width: '100%', padding: '9px 10px', border: '1px solid #CBD5E1', borderRadius: 8, fontSize: 15, fontFamily: 'inherit', boxSizing: 'border-box' }
  return (
    <div style={{ marginBottom: 6 }}>
      {!a ? <div style={{ fontSize: 14, color: msg ? '#B00020' : '#64748B' }}>{msg || 'Loading the agreement…'}</div> : (
        <form onSubmit={sign}>
          <div style={{ border: '1px solid #D5DAE1', borderRadius: 10, padding: '6px 16px', maxHeight: 340, overflowY: 'auto', background: '#fff', fontSize: 14, lineHeight: 1.55, marginBottom: 12 }}>
            <h3 style={{ margin: '10px 0 4px', color: '#0B2545' }}>{a.title}</h3>
            <div className="journey-agreement" dangerouslySetInnerHTML={{ __html: a.html }} />
          </div>
          <div style={{ fontSize: 12.5, color: '#64748B', marginBottom: 12 }}>
            <a href="/legal/subscriber-agreement.html" target="_blank" rel="noreferrer">Open the agreement in a new window</a> to read or print it.
          </div>
          <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: 10 }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Your full name (your signature)<input style={inp} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Your title<input style={inp} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Owner" /></label>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Email for your signed copy<input style={inp} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
          </div>
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, marginBottom: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18 }} />
            <span>I have read and agree to the Journey-HVAC Subscriber Agreement on behalf of my company, I am authorized to sign for it, and I agree that typing my name above is my electronic signature.</span>
          </label>
          {name.trim() && <div style={{ fontFamily: '"Brush Script MT", "Segoe Script", cursive', fontSize: 28, color: '#0B2545', margin: '0 0 10px' }}>{name}</div>}
          <button className="auth-button" type="submit" disabled={busy} style={{ width: 'auto', padding: '10px 22px', margin: 0 }}>{busy ? 'Signing…' : 'Sign agreement'}</button>
          {msg && <div style={{ marginTop: 10, fontSize: 13.5, color: '#B00020' }}>{msg}</div>}
        </form>
      )}
    </div>
  )
}

function SignedLine({ s, who }) {
  return (
    <div style={{ background: '#E3F1E8', color: '#166534', borderRadius: 8, padding: '9px 12px', fontSize: 14, marginBottom: 12 }}>
      ✓ Subscriber Agreement signed by <b>{s.signer_name}</b>{s.signer_title ? `, ${s.signer_title}` : ''} on {when(s.signed_at)}.{' '}
      <button type="button" onClick={() => openSignedCopy(who)} style={{ background: 'none', border: 'none', color: '#166534', textDecoration: 'underline', cursor: 'pointer', fontWeight: 700, padding: 0, fontFamily: 'inherit', fontSize: 14 }}>View signed copy</button>
    </div>
  )
}

function OfficeDetails({ d, who, onChanged }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const ob = d.onboarding
  async function resend() { setBusy(true); const r = await call({ action: 'resend', ...who }); setBusy(false); setMsg(r?.error || 'Welcome email sent again.'); onChanged?.() }
  return (
    <div style={{ marginTop: 16, borderTop: '1px solid #EEF1F5', paddingTop: 12, fontSize: 13.5 }}>
      <div style={{ fontWeight: 800, marginBottom: 6 }}>Subscriber file</div>
      <div>Owner: {d.owner ? `${d.owner.name || ''} · ${d.owner.email || ''} · ${d.owner.has_signed_in ? 'has signed in' : 'has not signed in yet'}` : 'not set'}</div>
      <div>Welcome email: {d.billing?.welcome_sent_at ? `sent ${when(d.billing.welcome_sent_at)}` : 'not sent'}
        {d.owner?.email && <button type="button" className="logout-button" disabled={busy} onClick={resend} style={{ width: 'auto', padding: '3px 10px', margin: '0 0 0 8px', fontSize: 12.5 }}>{busy ? 'Sending…' : d.billing?.welcome_sent_at ? 'Resend' : 'Send'}</button>}
      </div>
      <div>Agreement: {d.agreement ? <>signed by {d.agreement.signer_name} on {when(d.agreement.signed_at)} (version {d.agreement.version}) · <button type="button" onClick={() => openSignedCopy(who)} style={{ background: 'none', border: 'none', color: '#215F9A', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontFamily: 'inherit', fontSize: 13.5 }}>view</button></> : 'not signed yet'}</div>
      <div>Setup details: {ob?.submitted_at ? `sent ${when(ob.submitted_at)}` : ob ? 'started, not sent yet' : 'not started'}</div>
      {ob?.answers && Object.keys(ob.answers).length > 0 && (
        <details style={{ marginTop: 6 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Their answers (for Clara and texting)</summary>
          <table style={{ borderCollapse: 'collapse', marginTop: 6 }}><tbody>
            {Object.entries(ob.answers).filter(([, v]) => v).map(([k, v]) => (
              <tr key={k}><td style={{ padding: '3px 12px 3px 0', color: '#64748B', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{(FIELD_LABEL[k] || k)}</td><td style={{ padding: '3px 0', whiteSpace: 'pre-wrap' }}>{String(v)}</td></tr>
            ))}
          </tbody></table>
        </details>
      )}
      <SetupFeeOffice d={d} who={who} onChanged={onChanged} />
      {msg && <div style={{ marginTop: 6, color: OK_MSG.test(msg) ? '#166534' : '#B00020' }}>{msg}</div>}
    </div>
  )
}

// Office-only: the Done-For-You Setup fee and the free trial — waive the fee, skip the trial,
// and (sparingly) charge a waived fee back when a subscriber breaks their agreement. A charge-back
// only happens when the account owner does it or approves it; anyone else can only ask.
function SetupFeeOffice({ d, who, onChanged }) {
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [open, setOpen] = useState('')
  const t = d.tier, so = d.setup_office
  if (!t || d.house) return null
  const b = d.billing || {}
  const card = !!b.stripe_subscription_id
  const trialing = d.trial_days_left > 0 || b.status === 'trialing'
  const waived = !!so?.waived
  const list = Number(so?.waived_amount) || Number(t.setup_list) || 0
  const recs = d.recharges || []
  const pending = recs.find((r) => r.status === 'pending')
  const charged = recs.find((r) => r.status === 'charged')
  const small = { width: 'auto', padding: '4px 12px', margin: '0 8px 0 0', fontSize: 12.5 }
  async function run(action, extra, okText) {
    setBusy(action); setMsg('')
    const r = await call({ action, ...who, ...extra })
    setBusy('')
    if (r?.error) { setMsg(r.error); return }
    setMsg(typeof okText === 'function' ? okText(r) : okText); setOpen(''); setNote(''); setReason('')
    onChanged?.()
  }
  return (
    <div style={{ marginTop: 12, borderTop: '1px solid #EEF1F5', paddingTop: 10 }}>
      <div style={{ fontWeight: 800, marginBottom: 6 }}>Setup fee &amp; trial</div>
      <div>Done-For-You Setup: {list > 0 ? (waived ? <><s>{dollars(list)}</s> <b style={{ color: '#166534' }}>waived</b>{so?.waived_at ? ` on ${when(so.waived_at)}` : ''}{so?.note ? ` — ${so.note}` : ''}</> : <b>{dollars(t.setup_fee || list)}</b>) : 'none on this plan'}</div>
      <div>Trial: {d.trial_days_left > 0 ? `${d.trial_days_left} day${d.trial_days_left === 1 ? '' : 's'} left` : b.status === 'trialing' ? 'on trial in Stripe' : 'no trial'}{card ? ' · card on file' : ' · no card yet'}</div>
      <div style={{ marginTop: 8 }}>
        {list > 0 && !waived && <button type="button" className="logout-button" style={small} disabled={!!busy} onClick={() => setOpen(open === 'waive' ? '' : 'waive')}>Waive setup fee</button>}
        {trialing && <button type="button" className="logout-button" style={small} disabled={!!busy} onClick={() => setOpen(open === 'skip' ? '' : 'skip')}>Skip trial, start now</button>}
        {waived && !charged && !pending && <button type="button" className="logout-button" style={{ ...small, color: '#B00020' }} disabled={!!busy} onClick={() => setOpen(open === 'recharge' ? '' : 'recharge')}>Charge the waived setup fee…</button>}
      </div>
      {open === 'waive' && (
        <div style={{ marginTop: 8, background: '#F8FAFC', border: '1px solid #D5DAE1', borderRadius: 8, padding: 10 }}>
          Waive the {dollars(list)} setup fee for this company{card && trialing ? ' (it comes off their first invoice in Stripe)' : ''}?
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why (for your records) — e.g. skipped the free trial" style={{ display: 'block', width: '100%', margin: '8px 0', padding: 6 }} />
          <button type="button" className="auth-button" style={small} disabled={!!busy} onClick={() => run('waive_setup', { note }, 'Setup fee waived.')}>{busy === 'waive_setup' ? 'Waiving…' : 'Yes, waive it'}</button>
          <button type="button" className="logout-button" style={small} onClick={() => setOpen('')}>Cancel</button>
        </div>
      )}
      {open === 'skip' && (
        <div style={{ marginTop: 8, background: '#F8FAFC', border: '1px solid #D5DAE1', borderRadius: 8, padding: 10 }}>
          {card ? <>End their free trial now? <b>Their card is charged today</b> for the first {b.billing_interval === 'year' ? 'year' : 'month'}{!waived && list > 0 ? ` plus the ${dollars(list)} setup fee` : ''}.</> : <>End their free trial now? Their setup page will then charge the plan when they add their card. Their account stays open 3 more days for them to pay.</>}
          <div style={{ marginTop: 8 }}>
            <button type="button" className="auth-button" style={small} disabled={!!busy} onClick={() => run('skip_trial', {}, (r) => r.charged_now ? 'Trial ended — their card was charged.' : 'Trial ended — their setup page now charges the plan.')}>{busy === 'skip_trial' ? 'Working…' : 'Yes, end the trial'}</button>
            <button type="button" className="logout-button" style={small} onClick={() => setOpen('')}>Cancel</button>
          </div>
        </div>
      )}
      {open === 'recharge' && (
        <div style={{ marginTop: 8, background: '#FBE7E7', border: '1px solid #F3C1C1', borderRadius: 8, padding: 10 }}>
          <b>Charge the waived {dollars(list)} setup fee to their card on file.</b> Use only when they broke their agreement.{' '}
          {d.is_billing_owner ? 'This charges them right away.' : 'This only sends a request — the account owner approves or declines it.'}
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder="What they broke — e.g. canceled 3 weeks into the 1-year commitment" style={{ display: 'block', width: '100%', margin: '8px 0', padding: 6 }} />
          <button type="button" className="auth-button" style={{ ...small, background: '#B00020' }} disabled={!!busy || reason.trim().length < 10} onClick={() => run('recharge_request', { reason, confirm: !!d.is_billing_owner }, (r) => r.pending ? 'Request sent to the account owner for approval. Nothing has been charged.' : `Charged ${money(r.charged_cents)}.`)}>{busy === 'recharge_request' ? 'Working…' : d.is_billing_owner ? `Charge ${dollars(list)} now` : 'Ask for approval'}</button>
          <button type="button" className="logout-button" style={small} onClick={() => setOpen('')}>Cancel</button>
        </div>
      )}
      {recs.length > 0 && (
        <div style={{ marginTop: 8 }}>
          {recs.map((r) => (
            <div key={r.id} style={{ fontSize: 12.5, marginBottom: 4 }}>
              {money(r.amount_cents)} charge-back · {r.status === 'pending' ? <b style={{ color: '#92400E' }}>waiting for approval</b> : r.status === 'charged' ? <b style={{ color: '#166534' }}>charged</b> : r.status === 'declined' ? 'declined' : <b style={{ color: '#B00020' }}>failed{r.error ? `: ${r.error}` : ''}</b>}
              {' '}· asked by {r.requested_by_name || 'someone'} on {when(r.requested_at)} · “{r.reason}”
              {r.status === 'pending' && d.is_billing_owner && <span style={{ marginLeft: 8 }}>
                <button type="button" className="auth-button" style={{ ...small, background: '#B00020' }} disabled={!!busy} onClick={() => run('recharge_decide', { id: r.id, approve: true }, (x) => `Charged ${money(x.charged_cents)}.`)}>Approve &amp; charge</button>
                <button type="button" className="logout-button" style={small} disabled={!!busy} onClick={() => run('recharge_decide', { id: r.id, approve: false }, 'Declined. Nothing was charged.')}>Decline</button>
              </span>}
            </div>
          ))}
        </div>
      )}
      {msg && <div style={{ marginTop: 6, color: /waived|ended|charged|sent|declined/i.test(msg) && !/declined \(|failed|couldn|no card|never/i.test(msg) ? '#166534' : '#B00020' }}>{msg}</div>}
    </div>
  )
}

function BillingPanelInner({ orgId, token, office, onChanged, onLoaded }) {
  const [interval, setInterval] = useState('month')
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const who = token ? { token } : { org_id: orgId }

  // first load: open on the interval chosen at sign-up (or the one they're billed on)
  async function load(iv = interval, first = false) {
    const r = await call({ action: 'status', interval: iv, ...who })
    if (r?.error) { setMsg(r.error); setD(null); return }
    const bi = r?.billing?.billing_interval
    if (first && bi && bi !== iv) { setInterval(bi); return load(bi) }
    setMsg(''); setD(r); onLoaded?.(r)
    if (bi && ACTIVE.includes(r.billing.status)) setInterval(bi)
  }
  useEffect(() => { if (orgId || token) load('month', true) }, [orgId, token])

  async function go(action, extra = {}) {
    setBusy(action); setMsg('')
    const r = await call({ action, interval, ...who, ...extra })
    setBusy('')
    if (r?.error) { setMsg(r.error === 'already_subscribed' ? 'This company already has a subscription — use Manage billing.' : r.error); return }
    if (r?.url && action !== 'link') { window.location.href = r.url; return }
    if (action === 'link' && r?.url) { try { await navigator.clipboard.writeText(r.url); setMsg('Setup link copied — send it to the owner.') } catch { setMsg(r.url) } return }
    if (action === 'sync') setMsg(r?.skipped ? 'No active subscription to update.' : r?.changed ? `Subscription updated (${r.changed} change${r.changed === 1 ? '' : 's'}). Stripe prorates the difference on the next bill.` : 'Already matches.')
    if (action === 'setup_stripe') setMsg(`Billing connected to Stripe (${r.livemode ? 'LIVE' : 'test mode'}).`)
    await load(); onChanged?.()
  }

  if (!d) return <div style={{ fontSize: 13.5, color: msg ? '#B00020' : 'var(--mist)' }}>{msg || 'Loading…'}</div>
  const b = d.billing || {}
  const subscribed = b.stripe_subscription_id && ACTIVE.includes(b.status)
  const st = STATUS[b.status]
  const btn = { width: 'auto', padding: '8px 18px', margin: 0 }
  const needsSignature = !d.house && !d.agreement && !office
  const step = (n, label) => token ? <div style={{ fontWeight: 900, fontSize: 16, color: '#0B2545', margin: '4px 0 10px' }}>{n}. {label}</div> : null

  return (
    <div>
      {!d.livemode && d.stripeReady && <div style={{ fontSize: 12, fontWeight: 800, color: '#92400E', background: '#FEF3C7', borderRadius: 6, padding: '4px 10px', display: 'inline-block', marginBottom: 10 }}>TEST MODE — no real charges</div>}
      {d.house ? (
        <p style={{ margin: 0, fontSize: 14 }}>House account — not billed.</p>
      ) : (
        <>
          <PlanCard t={d.tier} interval={interval} />
          {step(1, 'Sign your Subscriber Agreement')}
          {d.agreement ? <SignedLine s={d.agreement} who={who} /> : needsSignature ? <AgreementStep who={who} defaultEmail={d.owner?.email} onSigned={() => load()} /> : null}
          {!needsSignature && (
            <>
              {step(2, subscribed ? 'Your subscription' : 'Choose monthly or yearly, and pay')}
              {st && <div style={{ display: 'inline-block', fontSize: 13, fontWeight: 700, color: st[1], background: st[2], borderRadius: 8, padding: '4px 10px', marginBottom: 10 }}>
                {st[0]}{b.current_period_end && ACTIVE.includes(b.status) ? ` · ${b.cancel_at_period_end ? 'ends' : 'renews'} ${new Date(b.current_period_end).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}` : ''}
              </div>}
              {!subscribed && (
                <div><div style={{ display: 'inline-flex', border: '1px solid var(--border, #D5DAE1)', borderRadius: 8, overflow: 'hidden', margin: '0 0 10px' }}>
                  {[['month', 'Monthly'], ['commit', '1-year commitment (save 15%)'], ['year', 'Yearly (save about 25%)']].map(([k, l]) => (
                    <button key={k} type="button" onClick={() => { setInterval(k); load(k) }} style={{ border: 'none', padding: '6px 14px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', background: interval === k ? '#215F9A' : '#fff', color: interval === k ? '#fff' : '#1F2A37' }}>{l}</button>
                  ))}
                </div></div>
              )}
              <table style={{ width: '100%', maxWidth: 520, borderCollapse: 'collapse', fontSize: 14, marginBottom: 10 }}>
                <tbody>
                  {d.lines.map((l) => (
                    <tr key={l.key} style={{ borderBottom: '1px solid #EEF1F5' }}>
                      <td style={{ padding: '6px 0' }}>{l.name}</td>
                      <td style={{ padding: '6px 0', textAlign: 'right' }}>{money(l.cents)}</td>
                    </tr>
                  ))}
                  <tr><td style={{ padding: '8px 0', fontWeight: 800 }}>Total per {(subscribed ? b.billing_interval : interval) === 'year' ? 'year' : 'month'}</td><td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 800 }}>{money(d.totalCents)}</td></tr>
                  {!subscribed && (d.oneTime || []).map((l) => (
                    <tr key={l.key} style={{ borderTop: '1px solid #EEF1F5' }}><td style={{ padding: '6px 0' }}>{l.name}</td><td style={{ padding: '6px 0', textAlign: 'right' }}>{money(l.cents)}</td></tr>
                  ))}
                  {!subscribed && (d.oneTime?.length > 0 || d.trial_days_left > 0) && <tr><td style={{ padding: '8px 0', fontWeight: 800 }}>Due today</td><td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 800 }}>{money(d.dueTodayCents)}</td></tr>}
                  {!subscribed && d.trial_days_left > 0 && d.first_charge_at && <tr><td style={{ padding: '6px 0' }}>First {interval === 'year' ? 'yearly' : 'monthly'} charge{d.setupAtFirstCharge ? ' + setup' : ''}, {new Date(d.first_charge_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</td><td style={{ padding: '6px 0', textAlign: 'right' }}>{money(d.firstChargeCents ?? d.totalCents)}</td></tr>}
                </tbody>
              </table>
              {!subscribed && d.trial_days_left > 0 && d.first_charge_at && <div style={{ fontSize: 13, color: '#475569', marginBottom: 10, maxWidth: 520 }}>Free trial: your card is saved today and your plan isn't charged until {new Date(d.first_charge_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}. Cancel before then and you won't be charged for the plan.{d.oneTime?.length > 0 ? ' The Done-For-You Setup fee is part of that first charge, not today.' : ''} Clara is set up after your first payment; until then you can hear her on our demo line.</div>}
              {!subscribed && interval === 'commit' && <div style={{ fontSize: 13, color: '#475569', marginBottom: 10, maxWidth: 520 }}>Billed monthly for 12 months. The subscription can't be canceled before the 12 months are up; after that it continues month to month.</div>}
              {subscribed && b.commit_until && new Date(b.commit_until) > new Date() && <div style={{ fontSize: 13, color: '#475569', marginBottom: 10 }}>1-year commitment through {new Date(b.commit_until).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.</div>}
              {d.unpriced?.length > 0 && office && <div style={{ fontSize: 12.5, color: '#92400E', marginBottom: 8 }}>No price set (not billed): {d.unpriced.join(', ')} — set it on the Packages tab.</div>}
              {subscribed && b.amount_cents != null && b.amount_cents !== d.totalCents && (
                <div style={{ fontSize: 12.5, color: '#92400E', marginBottom: 8 }}>Stripe is charging {money(b.amount_cents)}; the plan now totals {money(d.totalCents)}.{office ? ' Click "Update Stripe" to match.' : ' The Journey office will update it.'}</div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {!subscribed && !(office && !d.agreement) && <button className="auth-button" style={btn} disabled={!!busy || !d.lines.length} onClick={() => go('checkout')}>{busy === 'checkout' ? 'Opening…' : d.trial_days_left > 0 ? 'Start my free trial (card required)' : 'Pay securely by card'}</button>}
                {b.stripe_subscription_id && <button className="logout-button" style={btn} disabled={!!busy} onClick={() => go('portal')}>{busy === 'portal' ? 'Opening…' : 'Manage billing / update card'}</button>}
                {office && <button className="logout-button" style={btn} disabled={!!busy} onClick={() => go('link')}>Copy setup link</button>}
                {office && subscribed && <button className="logout-button" style={btn} disabled={!!busy} onClick={() => go('sync')}>{busy === 'sync' ? 'Updating…' : 'Update Stripe'}</button>}
                {office && d.setupDone === false && <button className="logout-button" style={btn} disabled={!!busy} onClick={() => go('setup_stripe')}>Connect billing to Stripe (one time)</button>}
              </div>
              {office && !d.agreement && !subscribed && <div style={{ fontSize: 12.5, color: '#64748B', marginTop: 6 }}>Payment opens for them after they sign the agreement on their setup page.</div>}
            </>
          )}
          {office && <OfficeDetails d={d} who={who} onChanged={() => load()} />}
        </>
      )}
      {msg && <div style={{ marginTop: 10, fontSize: 13.5, color: OK_MSG.test(msg) ? '#166534' : '#B00020' }}>{msg}</div>}
    </div>
  )
}

// ---------- the subscriber's business details (what we need for Clara and texting) ----------
const SECTIONS = [
  ['Your business', [
    ['legal_name', 'Legal business name (as registered with the state)'], ['dba', 'DBA / name customers know you by, if different'],
    ['ein', 'EIN (federal tax ID) — required by the phone carriers to register your texting'], ['license', 'Contractor license number'],
    ['street', 'Business street address'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP'],
    ['phone', 'Business phone number your customers call'], ['email', 'Business email'], ['website', 'Website (if you have one)'],
    ['carrier', 'Who provides that business phone line? (AT&T, Verizon, Spectrum, RingCentral…)'],
  ]],
  ['How Clara should answer', [
    ['hours', 'Business hours (for example: Mon–Fri 8–5, Sat 9–1)', true], ['service_area', 'Counties or cities you serve', true],
    ['services', 'Services you offer (repair, maintenance, installs, duct cleaning, commercial…)', true],
    ['greeting', 'How should Clara greet callers? (for example: "Thanks for calling Comfort Zone Heating and Air, this is Clara.")', true],
    ['transfer', 'Who should Clara transfer a caller to when they ask for a person? (name and phone)', true],
    ['after_hours', 'After hours and emergencies: what should Clara do? (book next day, page the on-call tech, after-hours fee…)', true],
    ['service_fee', 'Your diagnostic / service call fee, if Clara should quote it'],
    ['never_say', 'Anything Clara should never say or promise', true],
  ]],
  ['Your team', [
    ['team', 'Who needs a login? One per line: name, email, role (office / tech / supervisor)', true],
    ['notes', 'Anything else we should know', true],
  ]],
]
const FIELD_LABEL = Object.fromEntries(SECTIONS.flatMap(([, f]) => f.map(([k, l]) => [k, l.split(' (')[0].split(' —')[0]])))

function BusinessDetails({ token, existing }) {
  const [a, setA] = useState(existing?.answers || {})
  const [sent, setSent] = useState(existing?.submitted_at || null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => { if (existing) { setA(existing.answers || {}); setSent(existing.submitted_at || null) } }, [existing])
  async function save(submit) {
    setBusy(submit ? 'send' : 'save'); setMsg('')
    const r = await call({ action: 'setup', token, answers: a, submit })
    setBusy('')
    if (r?.error) { setMsg(r.error); return }
    if (submit) setSent(new Date().toISOString())
    setMsg(submit ? 'Sent — thank you! We’ll set up Clara and your texting number and call you when they’re ready.' : 'Saved. You can come back and finish any time.')
  }
  const inp = { width: '100%', padding: '9px 10px', border: '1px solid #CBD5E1', borderRadius: 8, fontSize: 15, fontFamily: 'inherit', boxSizing: 'border-box', marginTop: 4 }
  return (
    <div>
      <p style={{ fontSize: 14, color: '#475569', marginTop: 0 }}>This is what we need to set up Clara (your AI receptionist) and register your business texting number with the phone carriers. Fill in what you can; you can save and come back.</p>
      {SECTIONS.map(([title, fields]) => (
        <fieldset key={title} style={{ border: '1px solid #E2E8F0', borderRadius: 10, padding: '10px 14px 4px', marginBottom: 14 }}>
          <legend style={{ fontWeight: 800, fontSize: 14, padding: '0 6px' }}>{title}</legend>
          {fields.map(([k, label, big]) => (
            <label key={k} style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>{label}
              {big ? <textarea rows={2} style={inp} value={a[k] || ''} onChange={(e) => setA({ ...a, [k]: e.target.value })} />
                : <input style={inp} value={a[k] || ''} onChange={(e) => setA({ ...a, [k]: e.target.value })} />}
            </label>
          ))}
        </fieldset>
      ))}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="auth-button" type="button" disabled={!!busy} onClick={() => save(true)} style={{ width: 'auto', padding: '10px 22px', margin: 0 }}>{busy === 'send' ? 'Sending…' : sent ? 'Send updated details' : 'Send to Journey'}</button>
        <button className="logout-button" type="button" disabled={!!busy} onClick={() => save(false)} style={{ width: 'auto', padding: '10px 18px', margin: 0 }}>{busy === 'save' ? 'Saving…' : 'Save for later'}</button>
      </div>
      {msg && <div style={{ marginTop: 10, fontSize: 14, color: OK_MSG.test(msg) ? '#166534' : '#B00020' }}>{msg}</div>}
    </div>
  )
}

function PasswordStep({ token, owner }) {
  // The password is set right here. Nothing signs this browser in or leaves this page, so a walk-through on
  // Lloyd's computer keeps his own login and the sign-up page stays open for the next steps.
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState('')
  async function go(e) {
    e?.preventDefault?.()
    setMsg('')
    if (pw.length < 8) { setMsg('Use at least 8 characters.'); return }
    if (pw !== pw2) { setMsg("The two passwords don't match."); return }
    setBusy(true)
    const r = await call({ action: 'password', token, new_password: pw })
    setBusy(false)
    if (r?.ok) { setDone(r.email || owner?.email || ''); setPw(''); setPw2(''); return }
    if (r?.signed_in_before) { setMsg(`Your login is already set up. Sign in at journey-hvac.app with ${r.email}. Forgot your password? Use "Forgot password" on the sign-in page.`); return }
    setMsg(r?.error || 'Something went wrong.')
  }
  if (owner?.has_signed_in) return <p style={{ fontSize: 14, margin: 0 }}>✓ Your login is set up. Sign in any time at <a href="https://journey-hvac.app">journey-hvac.app</a>{owner.email ? ` with ${owner.email}` : ''}.</p>
  if (done) return <p style={{ fontSize: 14, margin: 0 }}>✓ Password created. Sign in any time at <a href="https://journey-hvac.app" target="_blank" rel="noreferrer">journey-hvac.app</a>{done ? <> with <b>{done}</b></> : ''}.</p>
  const inp = { width: '100%', maxWidth: 320, padding: '9px 11px', fontSize: 15, border: '1px solid #CBD5E1', borderRadius: 8, boxSizing: 'border-box' }
  return (
    <form onSubmit={go}>
      <p style={{ fontSize: 14, color: '#475569', marginTop: 0 }}>Your login is {owner?.email ? <b>{owner.email}</b> : 'your email'}. Choose a password (at least 8 characters).</p>
      <div style={{ display: 'grid', gap: 8, maxWidth: 320 }}>
        <input type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} style={inp} />
        <input type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="Type it again" value={pw2} onChange={(e) => setPw2(e.target.value)} style={inp} />
        <label style={{ fontSize: 13, color: '#475569', display: 'flex', alignItems: 'center', gap: 6 }}><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password</label>
      </div>
      <button className="auth-button" type="submit" disabled={busy} style={{ width: 'auto', padding: '10px 22px', margin: '10px 0 0' }}>{busy ? 'Saving…' : 'Create my password'}</button>
      {msg && <div style={{ marginTop: 10, fontSize: 14, color: '#B91C1C' }}>{msg}</div>}
    </form>
  )
}

export default function PayJourney() {
  const { token } = useParams()
  const [sp] = useSearchParams()
  const [d, setD] = useState(null)
  const card = { background: '#fff', borderRadius: 14, padding: 24, boxShadow: '0 2px 12px rgba(16,42,67,.08)', marginBottom: 16 }
  const h = (n, t) => <div style={{ fontWeight: 900, fontSize: 16, color: '#0B2545', margin: '0 0 10px' }}>{n}. {t}</div>
  const signed = !!d?.agreement
  return (
    <div style={{ minHeight: '100vh', background: '#F4F7FB', padding: '32px 16px', fontFamily: 'inherit', color: '#1F2A37' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ ...card }}>
          <div style={{ fontWeight: 900, fontSize: 24, color: '#0B2545' }}>Journey-HVAC</div>
          <div style={{ fontSize: 15, color: '#475569', marginBottom: 16 }}>Welcome{d?.owner?.name ? `, ${d.owner.name.split(' ')[0]}` : ''}! Let's get {d?.org?.name || 'your company'} set up.</div>
          {sp.get('done') && <div style={{ background: '#E3F1E8', color: '#166534', borderRadius: 8, padding: '10px 14px', fontWeight: 700, fontSize: 14, marginBottom: 16 }}>Thank you — your payment went through. Your Journey account is active.</div>}
          <JourneyBillingPanel token={token} onLoaded={setD} />
        </div>
        {d && !d.house && (
          <>
            <div style={{ ...card, opacity: signed ? 1 : 0.55 }}>
              {h(3, 'Create your password')}
              {signed ? <PasswordStep token={token} owner={d.owner} /> : <p style={{ fontSize: 14, margin: 0, color: '#64748B' }}>Opens after you sign the agreement.</p>}
            </div>
            <div style={{ ...card, opacity: signed ? 1 : 0.55 }}>
              {h(4, 'Tell us about your business')}
              {signed ? <BusinessDetails token={token} existing={d.onboarding} /> : <p style={{ fontSize: 14, margin: 0, color: '#64748B' }}>Opens after you sign the agreement.</p>}
            </div>
            <div style={card}>
              {h(5, 'Put Journey on your team’s phones')}
              <p style={{ fontSize: 14, margin: '0 0 8px' }}>Your techs install the Journey-HVAC app and sign in with the login you give them in Journey (WorkForce → Team).</p>
              <a href="/get" target="_blank" rel="noreferrer" style={{ fontWeight: 800, color: '#215F9A' }}>Get the app →</a>
            </div>
          </>
        )}
        <p style={{ fontSize: 12.5, color: '#64748B', textAlign: 'center' }}>Payments are processed securely by Stripe. Questions? Call {PHONE}.</p>
      </div>
    </div>
  )
}
