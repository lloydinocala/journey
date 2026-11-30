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
const VERDICT = { new_idea: ['New idea', '#1B5FA8'], already_in_journey: ['Already in Journey', '#6B7280'], duplicate: ['Duplicate', '#6B7280'], unclear: ['Unclear — ask the tech', '#B45309'] }
const pill = (c) => ({ fontSize: 12, fontWeight: 700, color: '#fff', background: c || '#6B7280', borderRadius: 999, padding: '2px 9px' })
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

  const dupName = (id) => { const d = rows.find((x) => x.id === id); return d ? `${d.tech_name}, ${fmt(d.created_at)}` : 'an earlier tech' }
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
      <p style={{ color: 'var(--mist)', marginTop: 4 }}>Ideas technicians send from the job card. $50 for each one you accept and build. Mark it <b>Built — pay now</b> when it ships, then <b>Paid</b> once you've sent the money. Each change of status texts and emails the tech automatically (accepted, live with payment within 3 days, paid, or declined), so they always know where it stands. Quincy reviews each new idea first: whether Journey already does it, whether someone sent it before, and whether it's worth building. You make the call.</p>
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
          {r.ai_triage ? (
            <div style={{ background: '#F5F8FF', border: '1px solid #D6E0F5', borderRadius: 10, padding: '10px 12px', margin: '0 0 10px' }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
                <b style={{ color: '#163E64' }}>🤖 Quincy's review</b>
                <span style={pill(VERDICT[r.ai_triage.verdict]?.[1])}>{VERDICT[r.ai_triage.verdict]?.[0] || r.ai_triage.verdict}</span>
                <span style={pill(r.ai_triage.worth_building === 'yes' ? '#15803D' : r.ai_triage.worth_building === 'no' ? '#B42318' : '#B45309')}>Worth building: {r.ai_triage.worth_building}</span>
                {r.ai_triage.existing_feature && <span style={{ fontSize: 13 }}>Already in Journey: <b>{r.ai_triage.existing_feature}</b></span>}
                {r.ai_triage.duplicate_of && <span style={{ fontSize: 13 }}>Same as an idea from {dupName(r.ai_triage.duplicate_of)}</span>}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.45 }}>{r.ai_triage.note}</div>
              {['new', 'accepted'].includes(r.status) && r.ai_triage.recommended_status && r.ai_triage.recommended_status !== 'new' && r.ai_triage.recommended_status !== r.status && (
                <button onClick={() => update(r, { status: r.ai_triage.recommended_status })} style={{ marginTop: 8, border: '1px solid #1B5FA8', background: '#1B5FA8', color: '#fff', borderRadius: 8, padding: '6px 12px', fontWeight: 700, cursor: 'pointer' }}>
                  Use Quincy's recommendation: {STATUSES.find(([k]) => k === r.ai_triage.recommended_status)?.[1] || r.ai_triage.recommended_status}
                </button>
              )}
              <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 8 }}>Explanation sent to the tech if you decline it or mark it a duplicate (edit if you like):</div>
              <textarea defaultValue={r.ai_triage.tech_message || ''} rows={2} onBlur={(e) => e.target.value !== (r.ai_triage.tech_message || '') && update(r, { ai_triage: { ...r.ai_triage, tech_message: e.target.value } })}
                style={{ width: '100%', boxSizing: 'border-box', marginTop: 4, padding: '7px 9px', border: '1px solid var(--border)', borderRadius: 8, fontSize: 14 }} />
            </div>
          ) : r.status === 'new' ? <div style={{ fontSize: 13, color: 'var(--mist)', margin: '0 0 10px' }}>🤖 Quincy is reviewing this idea… (refresh in a minute)</div> : null}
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
