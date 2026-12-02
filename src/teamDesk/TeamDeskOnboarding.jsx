import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import { STAGES, CHECKLIST, fmtWhen } from './teamDeskData'

// New subscribers move left to right: signed up → setup → training booked → training done → live.
// Each has an owner (the customer-success person with the fewest open onboardings is picked on sign-up)
// and a checklist. Live companies that went quiet this week are flagged for a check-in.
const card = { background: '#fff', borderRadius: 10, padding: '10px 12px', border: '1px solid #E2E8F0' }

export default function TeamDeskOnboarding({ team }) {
  const [rows, setRows] = useState(null)
  const [names, setNames] = useState({})
  const [use, setUse] = useState({})
  const [training, setTraining] = useState({})
  const [msg, setMsg] = useState('')

  const load = async () => {
    const { data } = await supabase.from('journey_subscriptions').select('*').is('canceled_at', null).order('created_at', { ascending: false })
    const list = data || []
    const custIds = list.map((r) => r.customer_id).filter(Boolean)
    const orgIds = list.map((r) => r.subscriber_org_id).filter(Boolean)
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
    const [{ data: cust }, { data: logs }, { data: appts }] = await Promise.all([
      custIds.length ? supabase.from('customers').select('id, display_name').in('id', custIds) : { data: [] },
      orgIds.length ? supabase.from('session_log').select('org_id, occurred_at').in('org_id', orgIds).gte('occurred_at', weekAgo).limit(5000) : { data: [] },
      custIds.length ? supabase.from('journey_appointments').select('customer_id, type, starts_at, status').in('customer_id', custIds).neq('status', 'canceled').gte('starts_at', new Date(Date.now() - 864e5).toISOString()).order('starts_at') : { data: [] },
    ])
    setNames(Object.fromEntries((cust || []).map((c) => [c.id, c.display_name])))
    const days = {}
    ;(logs || []).forEach((l) => { (days[l.org_id] ||= new Set()).add(String(l.occurred_at).slice(0, 10)) })
    setUse(Object.fromEntries(Object.entries(days).map(([k, v]) => [k, v.size])))
    const tr = {}
    ;(appts || []).forEach((a) => { (tr[a.customer_id] ||= []).push(a) })
    setTraining(tr)
    setRows(list)
  }
  useEffect(() => { load() }, [])
  if (!rows) return <div>Loading…</div>

  const save = async (r, patch) => {
    setMsg('')
    const { error } = await supabase.from('journey_subscriptions').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', r.id)
    if (error) setMsg('Could not save: ' + error.message); else load()
  }
  const toggle = (r, k) => save(r, { onboarding_checklist: { ...(r.onboarding_checklist || {}), [k]: !(r.onboarding_checklist || {})[k] } })
  const move = (r, dir) => {
    const i = STAGES.findIndex(([k]) => k === r.onboarding_stage)
    const n = STAGES[Math.min(STAGES.length - 1, Math.max(0, i + dir))][0]
    if (n !== r.onboarding_stage) save(r, { onboarding_stage: n })
  }
  const success = team.members.filter((m) => m.duties.includes('success') || m.duties.includes('manager'))

  return (
    <div>
      {msg && <div style={{ color: '#B42318', marginBottom: 8 }}>{msg}</div>}
      {!rows.length && <p style={{ color: '#64748B' }}>No subscribers in onboarding yet. When a lead is marked signed up on the Sales page, it shows up here with an owner.</p>}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${STAGES.length}, minmax(210px, 1fr))`, gap: 12, overflowX: 'auto', paddingBottom: 6 }}>
        {STAGES.map(([stage, label]) => {
          const col = rows.filter((r) => (r.onboarding_stage || 'signed_up') === stage)
          return (
            <section key={stage} style={{ background: '#E8EEF5', borderRadius: 12, padding: 10 }}>
              <h2 style={{ margin: '4px 4px 10px', fontSize: 13, textTransform: 'uppercase', letterSpacing: '.04em', color: '#334155' }}>{label} ({col.length})</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {col.map((r) => {
                  const ck = r.onboarding_checklist || {}
                  const done = CHECKLIST.filter(([k]) => ck[k]).length
                  const days = r.subscriber_org_id ? (use[r.subscriber_org_id] || 0) : null
                  const next = (training[r.customer_id] || [])[0]
                  return (
                    <div key={r.id} style={card}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <b style={{ fontSize: 14 }}>{names[r.customer_id] || 'Subscriber'}</b>
                        {r.customer_id && <Link to={`/customers/${r.customer_id}`} style={{ fontSize: 12 }}>Open</Link>}
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', margin: '2px 0 6px' }}>{[r.plan && r.plan !== 'None' ? r.plan : '', r.team_size].filter(Boolean).join(' · ')}</div>
                      <select value={r.onboarding_owner || ''} onChange={(e) => save(r, { onboarding_owner: e.target.value || null })} aria-label="Onboarding owner" style={{ width: '100%', marginBottom: 6 }}>
                        <option value="">No owner</option>
                        {success.map((m) => <option key={m.user_id} value={m.user_id}>{team.nameOf[m.user_id]}</option>)}
                        {r.onboarding_owner && !success.some((m) => m.user_id === r.onboarding_owner) && <option value={r.onboarding_owner}>{team.nameOf[r.onboarding_owner] || 'Former member'}</option>}
                      </select>
                      {stage !== 'live' && <>
                        <div style={{ height: 6, background: '#E2E8F0', borderRadius: 3 }}><div style={{ width: `${Math.round(100 * done / CHECKLIST.length)}%`, height: 6, background: '#22C3E6', borderRadius: 3 }} /></div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 6 }}>
                          {CHECKLIST.map(([k, l]) => (
                            <label key={k} style={{ fontSize: 12.5, display: 'flex', gap: 6, alignItems: 'center' }}>
                              <input type="checkbox" checked={!!ck[k]} onChange={() => toggle(r, k)} />{l}
                            </label>
                          ))}
                        </div>
                      </>}
                      {next && <div style={{ fontSize: 12, marginTop: 6, color: '#1E40AF' }}>Next: {next.type || 'Session'} · {fmtWhen(next.starts_at)}</div>}
                      {stage === 'live' && days !== null && (
                        <div style={{ fontSize: 12, fontWeight: 600, color: days >= 3 ? '#166534' : '#B45309' }}>
                          {days >= 3 ? `Healthy · used ${days} of the last 7 days` : `Quiet · used ${days} of the last 7 days. Check in.`}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        {stage !== STAGES[0][0] && <button className="btn" style={{ padding: '4px 10px' }} onClick={() => move(r, -1)} aria-label="Move back">←</button>}
                        {stage !== 'live' && <button className="btn btn-primary" style={{ padding: '4px 10px', marginLeft: 'auto' }} onClick={() => move(r, 1)}>Next stage →</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <p style={{ color: '#64748B', fontSize: 13 }}>Book training sessions on the Journey calendar for the subscriber; the next one shows on its card.</p>
    </div>
  )
}
