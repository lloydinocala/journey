// Referrals — two programs on one page.
//   Refer a shop:       a subscriber shares its link with other HVAC shops. When a referred shop starts paying
//                       for Journey, both get a Journey bill credit (amounts set by the Journey office). Credits
//                       wait for the Journey office's approval, then post to the Journey bill in Stripe.
//   Customer referrals: a subscriber can let its own customers refer friends from the Customer App. A friend's
//                       request lands on the Lead Board; when that friend pays a first invoice, a reward for the
//                       customer who referred them waits here (and in the Agent Inbox) for approval.
//   Journey program:    super admin — reward amounts, every shop referral, credits to approve, record one by hand.
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { can } from './utils/permissions'
import OrgPicker from './OrgPicker'
import { viewingOrg } from './utils/viewingOrg'
import { notifyAgentInbox } from './AgentInboxBadge'

export const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
const money = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })
const day = (d) => (d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const SHOP_STATUS = {
  new: ['Signed up — account not set up yet', '#B8720A'],
  signed_up: ['Account set up — waiting for first payment', '#2E6FB5'],
  qualified: ['Paying — credit earned', '#166534'],
  not_qualified: ["Didn't qualify", '#64748B'],
}
const CUST_STATUS = {
  new: ['New lead', '#00A6D6'],
  signed_up: ['Became a customer — waiting for a paid invoice', '#2E6FB5'],
  qualified: ['Paid first invoice — reward earned', '#166534'],
  not_qualified: ["Didn't qualify", '#64748B'],
}
const REWARD_STATUS = {
  pending: ['Waiting for approval', '#B8720A', '#FEF3C7'],
  approved: ['Approved', '#2E6FB5', '#E8EEF6'],
  paid: ['Paid', '#166534', '#DCFCE7'],
  declined: ['Declined', '#64748B', '#F1F5F9'],
}
const PAY_METHODS = ['Credit on their account', 'Check', 'Gift card', 'Cash', 'Other']

function Pill({ text, color, bg }) {
  return <span style={{ fontSize: 11.5, fontWeight: 800, color, background: bg || color + '18', borderRadius: 999, padding: '2px 9px', whiteSpace: 'nowrap' }}>{text}</span>
}
async function callHub(body) {
  const { data, error } = await supabase.functions.invoke('referral-hub', { body })
  let m = data?.error
  if (error && !m) { try { const j = await error.context?.json?.(); m = j?.error } catch (e) { /* ignore */ } m = m || error.message }
  if (m) throw new Error(m)
  return data
}
function ShareButtons({ link, text, subject }) {
  const [copied, setCopied] = useState(false)
  const full = `${text} ${link}`
  const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 13px', borderRadius: 8, border: '1px solid var(--border)', background: '#fff', fontWeight: 700, fontSize: 13.5, textDecoration: 'none', color: '#1F3A5F', cursor: 'pointer' }
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input readOnly value={link} onFocus={(e) => e.target.select()} style={{ flex: '1 1 260px', minWidth: 0, padding: '9px 11px', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13.5 }} />
        <button style={{ ...btn, background: '#1F5F99', color: '#fff', borderColor: '#1F5F99' }}
          onClick={() => { navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }) }}>
          {copied ? '✓ Copied' : 'Copy link'}
        </button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <a style={btn} href={`sms:?&body=${encodeURIComponent(full)}`}>💬 Text it</a>
        <a style={btn} href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noreferrer">🟢 WhatsApp</a>
        <a style={btn} href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(full)}`}>✉️ Email it</a>
      </div>
    </div>
  )
}

export default function Referrals({ profile }) {
  const isSuper = profile?.role === 'super_admin'
  const isAdmin = isSuper || profile?.role === 'org_admin'
  const canMoney = isAdmin || can(profile, 'view_financials_dashboard')
  const [params, setParams] = useSearchParams()
  const [orgs, setOrgs] = useState([])
  const [orgId, setOrgId] = useState(() => profile?.org_id || viewingOrg())
  const isJourneyOrg = orgId === JOURNEY_ORG
  const tabs = [
    ...(!isJourneyOrg ? [['shop', 'Refer a shop'], ['customers', 'Customer referrals']] : []),
    ...(isSuper ? [['journey', 'Journey program']] : []),
  ]
  const tab = tabs.some(([k]) => k === params.get('tab')) ? params.get('tab') : (tabs[0]?.[0] || 'journey')

  useEffect(() => {
    if (!isSuper) return
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
      setOrgs(data || [])
      if (!orgId && data?.length) setOrgId(data.find((o) => o.id !== JOURNEY_ORG)?.id || data[0].id)
    })
  }, [])

  if (!canMoney) return <div className="page-container"><h1>Referrals</h1><p>Only company admins and people who can see financials can open Referrals.</p></div>

  return (
    <div className="page-container" style={{ maxWidth: 1100 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
        <h1 style={{ margin: 0 }}>🎁 Referrals</h1>
        {isSuper && tab !== 'journey' && <OrgPicker orgs={orgs.filter((o) => o.id !== JOURNEY_ORG)} value={orgId} onChange={setOrgId} />}
      </div>
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border)', margin: '10px 0 16px' }}>
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => setParams({ tab: k })}
            style={{ padding: '9px 14px', border: 'none', background: 'none', fontWeight: 800, fontSize: 14.5, cursor: 'pointer', color: tab === k ? '#1F5F99' : '#64748B', borderBottom: tab === k ? '3px solid #1F5F99' : '3px solid transparent' }}>{l}</button>
        ))}
      </div>
      {tab === 'shop' && orgId && <ShopTab profile={profile} orgId={orgId} isSuper={isSuper} />}
      {tab === 'customers' && orgId && <CustomerTab profile={profile} orgId={orgId} isAdmin={isAdmin} />}
      {tab === 'journey' && isSuper && <JourneyTab orgs={orgs} />}
    </div>
  )
}

// ---------------------------------------------------------------- Refer a shop (subscriber)
function ShopTab({ profile, orgId, isSuper }) {
  const [prog, setProg] = useState(null)
  const [code, setCode] = useState('')
  const [rows, setRows] = useState([])
  const [rewards, setRewards] = useState([])
  const [orgName, setOrgName] = useState('')
  const own = profile?.org_id === orgId
  useEffect(() => {
    supabase.from('referral_program').select('*').eq('id', 1).maybeSingle().then(({ data }) => setProg(data))
    supabase.from('organizations').select('name, dba_name').eq('id', orgId).maybeSingle().then(({ data }) => setOrgName(data?.dba_name || data?.name || ''))
    if (own) supabase.rpc('referral_shop_code').then(({ data }) => setCode(data || ''))
    supabase.from('referrals').select('*').eq('program', 'shop').eq('referrer_org_id', orgId).order('created_at', { ascending: false }).then(({ data }) => setRows(data || []))
    supabase.from('referral_rewards').select('*').eq('program', 'shop').eq('recipient_org_id', orgId).order('created_at', { ascending: false }).then(({ data }) => setRewards(data || []))
  }, [orgId])
  if (!prog) return <p>Loading…</p>
  const link = code ? `https://journey-hvac.com/signup?ref=${code}` : ''
  const earned = rewards.filter((r) => r.recipient_kind === 'referrer_shop' && r.status === 'paid').reduce((s, r) => s + Number(r.amount), 0)
  const waiting = rewards.filter((r) => r.recipient_kind === 'referrer_shop' && ['pending', 'approved'].includes(r.status)).reduce((s, r) => s + Number(r.amount), 0)
  const welcome = rewards.find((r) => r.recipient_kind === 'new_shop')
  return (
    <>
      {!prog.shop_enabled && <div className="section-card" style={{ padding: 14, marginBottom: 14, background: '#FEF3C7' }}>The shop referral program is paused right now. Referrals already made still count.</div>}
      <div className="section-card" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Refer a shop{prog.shop_reward_new_shop > 0 ? `, you both get ${money(prog.shop_reward_referrer)}` : ` — get ${money(prog.shop_reward_referrer)}`}</h2>
        <p style={{ marginTop: 0, color: '#475569', fontSize: 14.5 }}>
          Share your link with any HVAC shop you know. When they sign up and start paying for Journey, {orgName || 'your company'} gets a <b>{money(prog.shop_reward_referrer)} credit</b> on its Journey bill
          {prog.shop_reward_new_shop > 0 ? <> and they get a <b>{money(prog.shop_reward_new_shop)} welcome credit</b> on theirs</> : ''}. There's no limit on how many shops you can refer.
        </p>
        {own ? (link
          ? <ShareButtons link={link} subject="Try Journey-HVAC"
              text={`I use Journey-HVAC to run my shop.${prog.shop_reward_new_shop > 0 ? ` Sign up with my link and you get a ${money(prog.shop_reward_new_shop)} credit on your Journey bill:` : ' Take a look:'}`} />
          : <p>Getting your link…</p>)
          : <p style={{ fontSize: 13.5, color: 'var(--mist)' }}>{isSuper ? 'Viewing this company as super admin — its link shows when its own admin opens this page.' : ''}</p>}
        <ol style={{ fontSize: 13.5, color: '#475569', margin: '14px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
          <li>The shop signs up at journey-hvac.com using your link (or tells the Journey office you sent them).</li>
          <li>Once their account is set up and their first Journey payment goes through, the credits are earned.</li>
          <li>The Journey office confirms it, and the credit is applied to your next Journey bill automatically.</li>
        </ol>
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        {[['Shops referred', rows.length], ['Now paying', rows.filter((r) => r.status === 'qualified').length], ['Credits applied', money(earned)], ['Credits waiting', money(waiting)]].map(([l, v]) => (
          <div key={l} className="section-card" style={{ padding: '12px 16px', flex: '1 1 160px' }}><div style={{ fontSize: 12, color: 'var(--mist)', fontWeight: 700 }}>{l}</div><div style={{ fontSize: 22, fontWeight: 800 }}>{v}</div></div>
        ))}
      </div>
      {welcome && <div className="section-card" style={{ padding: 14, marginBottom: 16, background: '#F0FDF4' }}>🎉 You joined through a referral: {money(welcome.amount)} welcome credit — <b>{REWARD_STATUS[welcome.status][0].toLowerCase()}</b>.</div>}
      <div className="section-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead><tr><th>Shop</th><th>Referred</th><th>Status</th><th>Your credit</th></tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={4} style={{ padding: 18, color: 'var(--mist)' }}>No shops referred yet. Share your link to get started.</td></tr>}
            {rows.map((r) => {
              const rw = rewards.find((x) => x.referral_id === r.id && x.recipient_kind === 'referrer_shop')
              const [t, c] = SHOP_STATUS[r.status] || [r.status, '#64748B']
              return (
                <tr key={r.id}>
                  <td><b>{r.friend_company || r.friend_name || 'A shop'}</b>{r.friend_name && r.friend_company ? <div style={{ fontSize: 12, color: 'var(--mist)' }}>{r.friend_name}</div> : null}</td>
                  <td>{day(r.created_at)}</td>
                  <td><Pill text={t} color={c} /></td>
                  <td>{rw ? <>{money(rw.amount)} <Pill text={REWARD_STATUS[rw.status][0]} color={REWARD_STATUS[rw.status][1]} bg={REWARD_STATUS[rw.status][2]} /></> : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------------------------------------------------------------- Customer referrals (subscriber's own customers)
function CustomerTab({ profile, orgId, isAdmin }) {
  const [s, setS] = useState(null)
  const [form, setForm] = useState({ enabled: false, reward_amount: 100, friend_message: '' })
  const [rows, setRows] = useState([])
  const [rewards, setRewards] = useState([])
  const [names, setNames] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState('')

  async function load() {
    const [{ data: st }, { data: r }, { data: w }] = await Promise.all([
      supabase.from('customer_referral_settings').select('*').eq('org_id', orgId).maybeSingle(),
      supabase.from('referrals').select('*').eq('program', 'customer').eq('referrer_org_id', orgId).order('created_at', { ascending: false }),
      supabase.from('referral_rewards').select('*').eq('program', 'customer').eq('payer_org_id', orgId).order('created_at', { ascending: false }),
    ])
    setS(st || null)
    setForm({ enabled: !!st?.enabled, reward_amount: st?.reward_amount ?? 100, friend_message: st?.friend_message || '' })
    setRows(r || []); setRewards(w || [])
    const ids = [...new Set((r || []).flatMap((x) => [x.referrer_customer_id, x.referred_customer_id]).filter(Boolean))]
    if (ids.length) {
      const { data: cs } = await supabase.from('customers').select('id, display_name, first_name, last_name').in('id', ids)
      setNames(Object.fromEntries((cs || []).map((c) => [c.id, c.display_name || [c.first_name, c.last_name].filter(Boolean).join(' ')])))
    }
  }
  useEffect(() => { load() }, [orgId])

  async function save() {
    setMsg('')
    const amt = Math.max(0, Math.min(5000, Number(form.reward_amount) || 0))
    const { error } = await supabase.from('customer_referral_settings').upsert({ org_id: orgId, enabled: form.enabled, reward_amount: amt, friend_message: form.friend_message.trim() || null, updated_at: new Date().toISOString(), updated_by: profile?.id })
    setMsg(error ? 'Error: ' + error.message : 'Saved.')
    if (!error) load()
  }
  async function act(rw, action, extra = {}) {
    setBusy(rw.id); setMsg('')
    try { await callHub({ action, reward_id: rw.id, ...extra }); notifyAgentInbox(); await load() } catch (e) { setMsg(e.message) }
    setBusy('')
  }

  const pending = rewards.filter((r) => ['pending', 'approved'].includes(r.status))
  return (
    <>
      <div className="section-card" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Let your customers refer friends</h2>
        <p style={{ marginTop: 0, color: '#475569', fontSize: 14.5 }}>
          When this is on, your Customer App shows a <b>"Refer a friend"</b> card with each customer's own link (text, WhatsApp or email).
          A friend who uses it fills in a short form and lands on your <Link to="/lead-board">Lead Board</Link> as a referral. When that friend
          becomes a customer and pays their first invoice, the reward shows up here and in your Agent Inbox to approve. Nothing is paid automatically.
        </p>
        {isAdmin ? (
          <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 700 }}>
              <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} style={{ width: 18, height: 18 }} />
              Show "Refer a friend" in my Customer App
            </label>
            <label style={{ fontWeight: 700, fontSize: 14 }}>Reward to the customer who referred them
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>$<input type="number" min="0" step="5" value={form.reward_amount} onChange={(e) => setForm({ ...form, reward_amount: e.target.value })} style={{ width: 110, padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8 }} /></div>
            </label>
            <label style={{ fontWeight: 700, fontSize: 14 }}>Message friends see on the sign-up page <span style={{ fontWeight: 400, color: 'var(--mist)' }}>(optional)</span>
              <textarea rows={2} value={form.friend_message} maxLength={300} onChange={(e) => setForm({ ...form, friend_message: e.target.value })}
                placeholder="e.g. Family-owned since 2009. Honest diagnostics, no pressure."
                style={{ width: '100%', marginTop: 4, padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'inherit', fontSize: 14 }} />
            </label>
            <div><button className="logout-button" onClick={save} style={{ background: '#1F5F99', color: '#fff', borderColor: '#1F5F99' }}>Save</button> {msg && <span style={{ fontSize: 13, marginLeft: 8 }}>{msg}</span>}</div>
          </div>
        ) : <p style={{ fontSize: 14 }}>Status: <b>{s?.enabled ? `On — ${money(s.reward_amount)} per referral` : 'Off'}</b>. Your company admin can change this.</p>}
      </div>

      {pending.length > 0 && (
        <div className="section-card" style={{ padding: 18, marginBottom: 16, borderLeft: '4px solid #B8720A' }}>
          <h3 style={{ marginTop: 0 }}>Rewards to decide ({pending.length})</h3>
          {!isAdmin && msg && <div style={{ color: '#B42318', marginBottom: 8 }}>{msg}</div>}
          {pending.map((rw) => {
            const r = rows.find((x) => x.id === rw.referral_id) || {}
            return <RewardRow key={rw.id} rw={rw} busy={busy === rw.id}
              who={names[rw.recipient_customer_id] || 'Customer'} what={`referred ${names[r.referred_customer_id] || r.friend_name || 'a friend'}, who paid their first invoice`}
              onApprove={() => act(rw, 'approve')} onDecline={(note) => act(rw, 'decline', { note })} onPaid={(method, note) => act(rw, 'mark_paid', { method, note })} />
          })}
        </div>
      )}

      <div className="section-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead><tr><th>Friend</th><th>Referred by</th><th>Date</th><th>Status</th><th>Reward</th></tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={5} style={{ padding: 18, color: 'var(--mist)' }}>No customer referrals yet.</td></tr>}
            {rows.map((r) => {
              const rw = rewards.find((x) => x.referral_id === r.id)
              const [t, c] = CUST_STATUS[r.status] || [r.status, '#64748B']
              return (
                <tr key={r.id}>
                  <td><b>{r.friend_name}</b><div style={{ fontSize: 12, color: 'var(--mist)' }}>{r.friend_phone}</div></td>
                  <td>{r.referrer_customer_id ? <Link to={`/customers/${r.referrer_customer_id}`}>{names[r.referrer_customer_id] || 'Customer'}</Link> : '—'}</td>
                  <td>{day(r.created_at)}</td>
                  <td><Pill text={t} color={c} />{r.lead_id && r.status === 'new' ? <div><Link to="/lead-board" style={{ fontSize: 12 }}>On the Lead Board →</Link></div> : null}</td>
                  <td>{rw ? <>{money(rw.amount)} <Pill text={REWARD_STATUS[rw.status][0]} color={REWARD_STATUS[rw.status][1]} bg={REWARD_STATUS[rw.status][2]} />{rw.paid_method ? <div style={{ fontSize: 12, color: 'var(--mist)' }}>{rw.paid_method}</div> : null}</> : (r.reward_amount ? <span style={{ color: 'var(--mist)' }}>{money(r.reward_amount)} if they pay</span> : '—')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

function RewardRow({ rw, who, what, busy, onApprove, onDecline, onPaid, shop }) {
  const [mode, setMode] = useState('')
  const [method, setMethod] = useState(PAY_METHODS[0])
  const [note, setNote] = useState('')
  const [st, c, bg] = REWARD_STATUS[rw.status]
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div><b>{money(rw.amount)}</b> to <b>{who}</b> <span style={{ color: '#475569' }}>— {what}</span> <Pill text={st} color={c} bg={bg} />
          {rw.note && <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 3 }}>{rw.note}</div>}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {rw.status === 'pending' && <button className="logout-button" disabled={busy} onClick={onApprove} style={{ background: '#15803D', color: '#fff', borderColor: '#15803D' }}>{busy ? 'Working…' : shop ? '✓ Approve & apply credit' : '✓ Approve'}</button>}
          {shop && rw.status === 'approved' && <button className="logout-button" disabled={busy} onClick={onApprove}>↻ Apply credit now</button>}
          {!shop && rw.status === 'approved' && <button className="logout-button" disabled={busy} onClick={() => setMode('paid')} style={{ background: '#1F5F99', color: '#fff', borderColor: '#1F5F99' }}>Mark paid…</button>}
          <button className="logout-button" disabled={busy} onClick={() => setMode('decline')}>Decline…</button>
        </div>
      </div>
      {mode === 'paid' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={method} onChange={(e) => setMethod(e.target.value)} style={{ padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8 }}>{PAY_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (check #, gift card, etc.)" style={{ flex: '1 1 200px', padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8 }} />
          <button className="logout-button" disabled={busy} onClick={() => { onPaid(method, note); setMode('') }} style={{ background: '#15803D', color: '#fff', borderColor: '#15803D' }}>Save as paid</button>
        </div>
      )}
      {mode === 'decline' && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why? (kept on record)" style={{ flex: '1 1 240px', padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8 }} />
          <button className="logout-button" disabled={busy || !note.trim()} onClick={() => { onDecline(note); setMode('') }}>Decline reward</button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Journey program (super admin)
function JourneyTab({ orgs }) {
  const [prog, setProg] = useState(null)
  const [rows, setRows] = useState([])
  const [rewards, setRewards] = useState([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState('')
  const [add, setAdd] = useState({ referrer: '', referred: '', note: '' })
  const orgName = useMemo(() => Object.fromEntries(orgs.map((o) => [o.id, o.name])), [orgs])
  async function load() {
    const [{ data: p }, { data: r }, { data: w }] = await Promise.all([
      supabase.from('referral_program').select('*').eq('id', 1).maybeSingle(),
      supabase.from('referrals').select('*').eq('program', 'shop').order('created_at', { ascending: false }),
      supabase.from('referral_rewards').select('*').eq('program', 'shop').order('created_at', { ascending: false }),
    ])
    setProg(p); setRows(r || []); setRewards(w || [])
  }
  useEffect(() => { load() }, [])
  async function saveProg() {
    setMsg('')
    const { error } = await supabase.from('referral_program').update({
      shop_enabled: prog.shop_enabled, shop_reward_referrer: Math.max(0, Number(prog.shop_reward_referrer) || 0),
      shop_reward_new_shop: Math.max(0, Number(prog.shop_reward_new_shop) || 0), updated_at: new Date().toISOString(),
    }).eq('id', 1)
    setMsg(error ? 'Error: ' + error.message : 'Saved.')
  }
  async function act(rw, action, extra = {}) {
    setBusy(rw.id); setMsg('')
    try { const d = await callHub({ action, reward_id: rw.id, ...extra }); if (d?.applied === false) setMsg('Approved. That shop has no Journey subscription in Stripe yet — use "Apply credit now" once it does.'); notifyAgentInbox(); await load() } catch (e) { setMsg(e.message) }
    setBusy('')
  }
  async function attach() {
    setMsg('')
    const { error } = await supabase.rpc('referral_attach_shop', { p_referrer: add.referrer, p_referred: add.referred, p_note: add.note || null })
    setMsg(error ? 'Error: ' + error.message : 'Referral recorded. If that shop is already paying, the credits are waiting below.')
    if (!error) { setAdd({ referrer: '', referred: '', note: '' }); load() }
  }
  if (!prog) return <p>Loading…</p>
  const subs = orgs.filter((o) => o.id !== JOURNEY_ORG)
  const open = rewards.filter((r) => ['pending', 'approved'].includes(r.status))
  const inp = { padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8 }
  return (
    <>
      {msg && <div className="section-card" style={{ padding: 12, marginBottom: 12, background: msg.startsWith('Error') ? '#FEE2E2' : '#EEF4FB' }}>{msg}</div>}
      <div className="section-card" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ marginTop: 0 }}>Shop referral program</h2>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700 }}><input type="checkbox" checked={prog.shop_enabled} onChange={(e) => setProg({ ...prog, shop_enabled: e.target.checked })} style={{ width: 18, height: 18 }} /> Program on</label>
          <label style={{ fontWeight: 700, fontSize: 14 }}>Credit to the referring shop<br />$<input type="number" min="0" value={prog.shop_reward_referrer} onChange={(e) => setProg({ ...prog, shop_reward_referrer: e.target.value })} style={{ ...inp, width: 100 }} /></label>
          <label style={{ fontWeight: 700, fontSize: 14 }}>Welcome credit to the new shop<br />$<input type="number" min="0" value={prog.shop_reward_new_shop} onChange={(e) => setProg({ ...prog, shop_reward_new_shop: e.target.value })} style={{ ...inp, width: 100 }} /></label>
          <button className="logout-button" onClick={saveProg} style={{ background: '#1F5F99', color: '#fff', borderColor: '#1F5F99' }}>Save</button>
        </div>
        <p style={{ fontSize: 13, color: 'var(--mist)', marginBottom: 0 }}>Credits are earned when the referred shop's Journey subscription becomes active and paid. Approving applies them as a credit on each shop's next Journey bill in Stripe. Amount changes apply to referrals that qualify from now on.</p>
      </div>

      <div className="section-card" style={{ padding: 18, marginBottom: 16, borderLeft: open.length ? '4px solid #B8720A' : undefined }}>
        <h3 style={{ marginTop: 0 }}>Credits to decide ({open.length})</h3>
        {!open.length && <p style={{ color: 'var(--mist)', margin: 0 }}>Nothing waiting.</p>}
        {open.map((rw) => {
          const r = rows.find((x) => x.id === rw.referral_id) || {}
          return <RewardRow key={rw.id} rw={rw} shop busy={busy === rw.id}
            who={orgName[rw.recipient_org_id] || 'Shop'}
            what={rw.recipient_kind === 'new_shop' ? `welcome credit (referred by ${orgName[r.referrer_org_id] || 'another shop'})` : `referred ${orgName[r.referred_org_id] || r.friend_company || 'a new shop'}`}
            onApprove={() => act(rw, rw.status === 'approved' ? 'apply' : 'approve')} onDecline={(note) => act(rw, 'decline', { note })} />
        })}
      </div>

      <div className="section-card" style={{ padding: 18, marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Record a referral by hand</h3>
        <p style={{ marginTop: 0, fontSize: 13.5, color: '#475569' }}>For a shop that says "So-and-so sent me" but didn't use the link.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={add.referrer} onChange={(e) => setAdd({ ...add, referrer: e.target.value })} style={inp}><option value="">Referred by…</option>{subs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select value={add.referred} onChange={(e) => setAdd({ ...add, referred: e.target.value })} style={inp}><option value="">New shop…</option>{subs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <input value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} placeholder="Note (optional)" style={{ ...inp, flex: '1 1 200px' }} />
          <button className="logout-button" disabled={!add.referrer || !add.referred || add.referrer === add.referred} onClick={attach}>Record referral</button>
        </div>
      </div>

      <div className="section-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="data-table" style={{ width: '100%' }}>
          <thead><tr><th>New shop</th><th>Referred by</th><th>Date</th><th>Status</th><th>Credits</th></tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={5} style={{ padding: 18, color: 'var(--mist)' }}>No shop referrals yet.</td></tr>}
            {rows.map((r) => {
              const [t, c] = SHOP_STATUS[r.status] || [r.status, '#64748B']
              const ws = rewards.filter((w) => w.referral_id === r.id)
              return (
                <tr key={r.id}>
                  <td><b>{orgName[r.referred_org_id] || r.friend_company || r.friend_name}</b>{r.friend_email ? <div style={{ fontSize: 12, color: 'var(--mist)' }}>{r.friend_email}</div> : null}</td>
                  <td>{orgName[r.referrer_org_id] || '—'}</td>
                  <td>{day(r.created_at)}</td>
                  <td><Pill text={t} color={c} />{r.status === 'new' ? <div style={{ fontSize: 12, color: 'var(--mist)' }}>Links up when you connect their Journey account to their company.</div> : null}</td>
                  <td>{ws.length ? ws.map((w) => <div key={w.id} style={{ fontSize: 13 }}>{money(w.amount)} {w.recipient_kind === 'new_shop' ? 'welcome' : 'referrer'} <Pill text={REWARD_STATUS[w.status][0]} color={REWARD_STATUS[w.status][1]} bg={REWARD_STATUS[w.status][2]} /></div>) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
