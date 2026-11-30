import { useEffect, useState } from 'react'
import { supabase } from './utils/supabase'

// Field App Suggestions (Journey Platform, super admin only): ideas technicians send from the job card.
// Journey pays $50 for each suggestion it accepts and builds. Track each one from New → Accepted → Built → Paid
// (or Declined / Duplicate), with who to pay and how.
const STATUSES = [
  ['new', 'New'], ['accepted', 'Accepted'], ['built', 'Built — pay now'], ['paid', 'Paid'], ['declined', 'Declined'], ['duplicate', 'Duplicate'],
]
const COLOR = { new: '#1B5FA8', accepted: '#7C3AED', built: '#B45309', paid: '#15803D', declined: '#6B7280', duplicate: '#6B7280' }
const fmt = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
const money = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })

export default function FieldSuggestions({ profile }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('open')

  useEffect(() => { load() }, [])
  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('field_app_suggestions').select('*').order('created_at', { ascending: false }).limit(500)
    if (error) setErr(error.message); else setRows(data || [])
    setLoading(false)
  }
  async function update(r, patch) {
    const now = new Date().toISOString()
    if (patch.status && patch.status !== r.status) {
      if (['accepted', 'declined', 'duplicate'].includes(patch.status) && !r.decided_at) patch.decided_at = now
      if (patch.status === 'paid') patch.paid_at = now
      if (patch.status !== 'paid') patch.paid_at = null
    }
    const { error } = await supabase.from('field_app_suggestions').update(patch).eq('id', r.id)
    if (error) return setErr(error.message)
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, ...patch } : x)))
  }

  if (profile?.role !== 'super_admin') return <div><div className="page-title">Field App Suggestions</div><p>This page is for Journey Platform only.</p></div>

  const open = rows.filter((r) => ['new', 'accepted', 'built'].includes(r.status))
  const shown = tab === 'open' ? open : rows.filter((r) => !['new', 'accepted', 'built'].includes(r.status))
  const owed = rows.filter((r) => r.status === 'built').reduce((s, r) => s + Number(r.reward_amount || 0), 0)
  const paid = rows.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.reward_amount || 0), 0)
  const tabBtn = (k, label) => (
    <button onClick={() => setTab(k)} style={{ border: '1px solid var(--border)', background: tab === k ? 'var(--route-blue, #1B3A6B)' : '#fff', color: tab === k ? '#fff' : 'inherit', borderRadius: 8, padding: '7px 14px', fontWeight: 700, cursor: 'pointer' }}>{label}</button>
  )

  return (
    <div>
      <div className="page-title">Field App Suggestions</div>
      <p style={{ color: 'var(--mist)', marginTop: 4 }}>Ideas technicians send from the job card. $50 for each one you accept and build. Mark it <b>Built — pay now</b> when it ships, then <b>Paid</b> once you've sent the money. Each change of status texts and emails the tech automatically (accepted, live with payment within 3 days, paid, or declined), so they always know where it stands.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', margin: '14px 0' }}>
        {tabBtn('open', `Open (${open.length})`)}
        {tabBtn('closed', `Paid / closed (${rows.length - open.length})`)}
        <span style={{ marginLeft: 'auto', fontSize: 14 }}>To pay now: <b>{money(owed)}</b> · Paid so far: <b>{money(paid)}</b></span>
      </div>
      {err && <p style={{ color: '#B42318' }}>{err}</p>}
      {loading && <p>Loading…</p>}
      {!loading && shown.length === 0 && <div className="section-card" style={{ padding: 18 }}><p style={{ margin: 0, color: 'var(--mist)' }}>{tab === 'open' ? 'No open suggestions yet.' : 'Nothing closed yet.'}</p></div>}
      {shown.map((r) => (
        <div key={r.id} className="section-card" style={{ padding: 16, marginBottom: 12, borderLeft: `4px solid ${COLOR[r.status] || '#999'}` }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <b style={{ fontSize: 15 }}>{r.tech_name}</b>
            <span style={{ color: 'var(--mist)' }}>{r.org_name || '—'}</span>
            <span style={{ color: 'var(--mist)', fontSize: 13 }}>{fmt(r.created_at)}</span>
            <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.03em', color: 'var(--mist)' }}>{r.kind}</span>
            <div style={{ flex: 1 }} />
            <select value={r.status} onChange={(e) => update(r, { status: e.target.value })} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', fontWeight: 700, color: COLOR[r.status] }}>
              {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <p style={{ whiteSpace: 'pre-wrap', margin: '10px 0', fontSize: 15, lineHeight: 1.45 }}>{r.suggestion}</p>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 14 }}>
            <span>📞 <a href={`tel:${String(r.phone || '').replace(/[^\d+]/g, '')}`}>{r.phone}</a></span>
            <span>💵 Pay by <b>{r.payout_method}</b>: {r.payout_handle}</span>
            <span>Reward: <b>{money(r.reward_amount)}</b></span>
            {r.paid_at && <span style={{ color: '#15803D' }}>Paid {fmt(r.paid_at)}</span>}
          </div>
          <input defaultValue={r.admin_note || ''} placeholder="Private note (what you decided, when it shipped…)" onBlur={(e) => e.target.value !== (r.admin_note || '') && update(r, { admin_note: e.target.value })}
            style={{ marginTop: 10, width: '100%', boxSizing: 'border-box', padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 14 }} />
        </div>
      ))}
    </div>
  )
}
