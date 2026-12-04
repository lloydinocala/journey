import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'

// Admin → Organizations → "New subscriber". One click does everything the office used to do by hand:
// creates the company on trial, sets its tier (and extra users), creates the owner's login,
// and emails the owner their setup page (/pay/:token): sign the Subscriber Agreement → pay →
// create password → business details for Clara and texting → get the app. (platform-billing "onboard")

const TZ = [
  ['America/New_York', 'Eastern'], ['America/Chicago', 'Central'], ['America/Denver', 'Mountain'],
  ['America/Phoenix', 'Arizona'], ['America/Los_Angeles', 'Pacific'], ['America/Anchorage', 'Alaska'], ['Pacific/Honolulu', 'Hawaii'],
]
const BLANK = { company: '', owner_name: '', owner_email: '', owner_phone: '', tier_key: '', custom_monthly: '', custom_annual: '', extra_users: 0, interval: 'month', timezone: 'America/New_York', trial_days: 7, lift_cap: false, waive_setup: true, send_email: true }

export default function NewSubscriber({ onDone }) {
  const [plans, setPlans] = useState([])
  const [f, setF] = useState(BLANK)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase.from('plans').select('key, name, base_price_monthly, base_price_annual, included_seats, price_per_extra_seat, clara_minutes, setup_fee, rank').eq('is_active', true).order('rank')
      .then(({ data }) => setPlans(data || []))
  }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const plan = plans.find((p) => p.key === f.tier_key)
  const extra = Math.max(0, Number(f.extra_users) || 0)
  const isPro = f.tier_key === 'pro_2026'   // Pro is "call for pricing": you enter the price you quoted
  const cm = Number(f.custom_monthly) || 0, ca = Number(f.custom_annual) || Math.round(cm * 75) / 100
  const r5 = (x) => Math.round(x / 5) * 5
  const listM = isPro ? cm : plan ? Number(plan.base_price_monthly) : 0
  const base = f.interval === 'year' ? (isPro ? ca : plan ? Number(plan.base_price_annual) : 0) : f.interval === 'commit' ? (isPro ? Math.round(cm * 85) / 100 : r5(listM * 0.85)) : listM
  const monthly = plan ? base + extra * Number(plan.price_per_extra_seat || 0) * (f.interval === 'year' ? 0.75 : f.interval === 'commit' ? 0.85 : 1) : 0

  async function submit(e) {
    e.preventDefault(); setErr(''); setDone(null); setCopied(false)
    if (!f.tier_key) { setErr('Pick a tier.'); return }
    if (isPro && !(cm > 0)) { setErr('Pro is priced per customer: enter the monthly price you quoted them.'); return }
    setBusy(true)
    const { data, error } = await supabase.functions.invoke('platform-billing', { body: { action: 'onboard', ...f, extra_users: extra } })
    setBusy(false)
    let msg = data?.error
    if (error) { msg = error.message; try { const j = await error.context?.json(); if (j?.error) msg = j.error } catch { /* generic */ } }
    if (msg) { setErr(msg); return }
    setDone({ ...data, owner_email: f.owner_email, tier: plan?.name }); setF(BLANK); onDone?.()
  }
  async function copy() { try { await navigator.clipboard.writeText(done.url); setCopied(true) } catch { setCopied(false) } }

  const lab = { display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 4 }
  const inp = { width: '100%', boxSizing: 'border-box' }
  const sms = done ? `sms:?&body=${encodeURIComponent(`Welcome to Journey-HVAC! Here's your setup page for ${done.name}: ${done.url}`)}` : ''

  return (
    <div style={{ border: '2px solid #215F9A', borderRadius: 12, padding: '16px 18px', marginBottom: 28, background: 'var(--card, #fff)' }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>New subscriber</h3>
      <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--mist)' }}>
        One click creates their company on a free trial (their card is saved when they start it and charged when it ends; Clara is set up after their first payment), sets their tier, creates the owner's login, and emails the owner their setup page: sign the Subscriber Agreement, pay by card, create a password, and send us their business details for Clara and texting.
      </p>
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <label style={lab}>Company name<input style={inp} value={f.company} onChange={set('company')} placeholder="e.g. Comfort Zone Heating & Air" required /></label>
          <label style={lab}>Owner's full name<input style={inp} value={f.owner_name} onChange={set('owner_name')} required /></label>
          <label style={lab}>Owner's business email (their login)<input style={inp} type="email" value={f.owner_email} onChange={set('owner_email')} required /></label>
          <label style={lab}>Business phone (optional)<input style={inp} value={f.owner_phone} onChange={set('owner_phone')} /></label>
          <label style={lab}>Tier
            <select style={inp} value={f.tier_key} onChange={set('tier_key')} required>
              <option value="">Choose…</option>
              {plans.map((p) => <option key={p.key} value={p.key}>{p.name} — {p.key === 'pro_2026' ? 'price you quote' : `$${Number(p.base_price_monthly)}/mo`} · {p.included_seats}{p.key === 'pro_2026' ? '+' : ''} users · {p.clara_minutes} Clara min</option>)}
            </select>
          </label>
          {isPro && <label style={lab}>Their monthly price (what you quoted)<input style={inp} type="number" min="1" step="0.01" value={f.custom_monthly} onChange={set('custom_monthly')} placeholder="e.g. 1200" required /></label>}
          {isPro && <label style={lab}>Their yearly price, per month (optional)<input style={inp} type="number" min="1" step="0.01" value={f.custom_annual} onChange={set('custom_annual')} placeholder={cm ? `${Math.round(cm * 75) / 100} if left blank` : '25% off if left blank'} /></label>}
          <label style={lab}>Extra users beyond the tier<input style={inp} type="number" min="0" value={f.extra_users} onChange={set('extra_users')} />
            {plan && <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--mist)' }}>${Number(plan.price_per_extra_seat)}/user/month</span>}
          </label>
          <label style={lab}>Billing they chose
            <select style={inp} value={f.interval} onChange={set('interval')}><option value="month">Monthly</option><option value="commit">1-year commitment, billed monthly (15% off)</option><option value="year">Yearly (about 25% off)</option></select>
            <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--mist)' }}>They can still switch on their setup page.</span>
          </label>
          <label style={lab}>Time zone
            <select style={inp} value={f.timezone} onChange={set('timezone')}>{TZ.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          <label style={lab}>Trial days before they must pay<input style={inp} type="number" min="1" value={f.trial_days} onChange={set('trial_days')} /></label>
        </div>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '12px 0', fontSize: 14 }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.lift_cap} onChange={set('lift_cap')} /> Let them use their whole tier during the trial (otherwise trials are held to Grow features)</label>
          {Number(plan?.setup_fee) > 0 && <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.waive_setup} onChange={set('waive_setup')} /> Waive the ${Number(plan.setup_fee)} Done-For-You Setup fee if they choose yearly or the 1-Yr Commitment (month to month always pays it)</label>}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}><input type="checkbox" checked={f.send_email} onChange={set('send_email')} /> Email the owner their setup page now</label>
        </div>
        {plan && <div style={{ fontSize: 14, marginBottom: 10 }}>They'll pay <b>${monthly.toLocaleString('en-US', { maximumFractionDigits: 2 })}/month</b>{f.interval === 'year' ? `, billed $${(monthly * 12).toLocaleString('en-US', { maximumFractionDigits: 2 })} yearly` : ''}{Number(plan.setup_fee) > 0 ? (f.waive_setup ? `, and the $${Number(plan.setup_fee)} setup fee is waived if they choose yearly or the 1-Yr Commitment (month to month pays it)` : `, plus $${Number(plan.setup_fee)} one-time setup on the first payment`) : ''}.</div>}
        <button className="auth-button" type="submit" disabled={busy} style={{ width: 'auto', padding: '10px 24px', margin: 0 }}>{busy ? 'Setting up…' : 'Set up subscriber'}</button>
        {err && <div className="auth-error" style={{ marginTop: 10 }}>{err}</div>}
      </form>
      {done && (
        <div style={{ marginTop: 14, background: '#E3F1E8', color: '#14532D', borderRadius: 10, padding: '12px 14px', fontSize: 14, lineHeight: 1.6 }}>
          <b>✓ {done.name} is set up on {done.tier}.</b><br />
          {done.emailed ? <>Their setup page was emailed to {done.owner_email}.</> : <>The email didn't go out{done.email_error ? ` (${done.email_error})` : ''} — send them the link below.</>}<br />
          <span style={{ wordBreak: 'break-all' }}>{done.url}</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button type="button" className="logout-button" onClick={copy} style={{ width: 'auto', padding: '6px 14px', margin: 0 }}>{copied ? 'Copied ✓' : 'Copy link'}</button>
            <a className="logout-button" href={sms} style={{ width: 'auto', padding: '6px 14px', margin: 0, textDecoration: 'none', display: 'inline-block' }}>Text it from this device</a>
            <a className="logout-button" href={done.url} target="_blank" rel="noreferrer" style={{ width: 'auto', padding: '6px 14px', margin: 0, textDecoration: 'none', display: 'inline-block' }}>Open it (to walk them through it)</a>
          </div>
        </div>
      )}
    </div>
  )
}
