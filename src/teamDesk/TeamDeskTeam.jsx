import { useEffect, useState } from 'react'
import { supabase } from '../utils/supabase'
import { JOURNEY_ORG, DUTIES, loadScores } from './teamDeskData'

// Who's on the Journey team (duties, Spanish, on shift), the hand-out and speed-to-lead rules,
// and each person's scorecard. The scorecard rewards follow-through and subscribers who stay —
// not just sign-ups — so nobody is paid to oversell a plan.
const card = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: 12, padding: '14px 16px' }
const num = { width: 70 }

export default function TeamDeskTeam({ team, profile, onChange }) {
  const canEdit = profile?.role === 'super_admin' || profile?.role === 'org_admin'
  const [rules, setRules] = useState(team.settings || {})
  const [adding, setAdding] = useState('')
  const [scores, setScores] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { setRules(team.settings || {}) }, [team])
  useEffect(() => {
    const ids = team.members.map((m) => m.user_id)
    if (ids.length) loadScores(ids).then(setScores); else setScores({})
  }, [team])

  const upd = async (m, patch) => {
    setMsg('')
    const { error } = await supabase.from('team_members').update(patch).eq('org_id', JOURNEY_ORG).eq('user_id', m.user_id)
    if (error) setMsg('Could not save: ' + error.message); else onChange()
  }
  const toggleDuty = (m, d) => upd(m, { duties: m.duties.includes(d) ? m.duties.filter((x) => x !== d) : [...m.duties, d] })
  const toggleEs = (m) => upd(m, { languages: m.languages.includes('es') ? m.languages.filter((x) => x !== 'es') : [...m.languages, 'es'] })
  const add = async () => {
    if (!adding) return
    const { error } = await supabase.from('team_members').upsert({ org_id: JOURNEY_ORG, user_id: adding, duties: ['sales'], languages: ['en'], on_shift: true, active: true })
    if (error) setMsg('Could not add: ' + error.message); else { setAdding(''); onChange() }
  }
  const remove = async (m) => {
    if (!window.confirm(`Take ${team.nameOf[m.user_id]} off the team? Their leads keep their owner until you reassign them.`)) return
    upd(m, { active: false })
  }
  const saveRules = async () => {
    setMsg('')
    const r = rules
    const n = (v, d) => Math.max(1, parseInt(v, 10) || d)
    const { error } = await supabase.from('team_desk_settings').upsert({
      org_id: JOURNEY_ORG, contact_minutes: n(r.contact_minutes, 15), nudge_minutes: n(r.nudge_minutes, 10),
      escalate_minutes: n(r.escalate_minutes, 15), reassign_minutes: n(r.reassign_minutes, 30), big_company_techs: n(r.big_company_techs, 16),
      big_company_user: r.big_company_user || null, fallback_user: r.fallback_user || null, updated_at: new Date().toISOString(),
    })
    if (error) setMsg('Could not save the rules: ' + error.message); else { setMsg('Rules saved.'); onChange() }
  }
  const notOn = team.staff.filter((u) => !team.members.some((m) => m.user_id === u.id))
  const set = (k) => (e) => setRules({ ...rules, [k]: e.target.value })
  const people = team.members.map((m) => [m.user_id, team.nameOf[m.user_id]])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {msg && <div style={{ color: msg === 'Rules saved.' ? '#166534' : '#B42318' }}>{msg}</div>}

      <section style={card}>
        <h2 style={{ margin: '0 0 10px', fontSize: 18 }}>The team</h2>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead><tr style={{ textAlign: 'left', fontSize: 12, textTransform: 'uppercase', color: '#475569' }}>
              <th style={{ padding: '6px 8px' }}>Person</th>{DUTIES.map(([, l]) => <th key={l}>{l}</th>)}<th>Speaks Spanish</th><th>On shift</th><th></th>
            </tr></thead>
            <tbody>
              {team.members.map((m) => (
                <tr key={m.user_id} style={{ borderTop: '1px solid #E2E8F0' }}>
                  <td style={{ padding: '8px' }}><b>{team.nameOf[m.user_id]}</b></td>
                  {DUTIES.map(([d, l]) => <td key={d}><input type="checkbox" aria-label={`${team.nameOf[m.user_id]}: ${l}`} disabled={!canEdit} checked={m.duties.includes(d)} onChange={() => toggleDuty(m, d)} /></td>)}
                  <td><input type="checkbox" aria-label="Speaks Spanish" disabled={!canEdit} checked={m.languages.includes('es')} onChange={() => toggleEs(m)} /></td>
                  <td><input type="checkbox" aria-label="On shift" checked={m.on_shift} disabled={!canEdit && m.user_id !== profile?.id} onChange={() => (canEdit ? upd(m, { on_shift: !m.on_shift }) : supabase.rpc('team_desk_set_shift', { p_on: !m.on_shift }).then(onChange))} /></td>
                  <td>{canEdit && <button className="btn" onClick={() => remove(m)}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canEdit && (
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Add a person">
              <option value="">Add someone…</option>
              {notOn.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            </select>
            <button className="btn btn-primary" disabled={!adding} onClick={add}>Add to team</button>
            <span style={{ color: '#64748B', fontSize: 13 }}>New hires first get a Journey login under Admin → Team.</span>
          </div>
        )}
      </section>

      <section style={card}>
        <h2 style={{ margin: '0 0 10px', fontSize: 18 }}>Rules</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12, fontSize: 14 }}>
          <label>Goal: first call within <input style={num} type="number" min="1" value={rules.contact_minutes ?? 15} onChange={set('contact_minutes')} disabled={!canEdit} /> min</label>
          <label>Phone alert to the owner at <input style={num} type="number" min="1" value={rules.nudge_minutes ?? 10} onChange={set('nudge_minutes')} disabled={!canEdit} /> min</label>
          <label>Alert the manager at <input style={num} type="number" min="1" value={rules.escalate_minutes ?? 15} onChange={set('escalate_minutes')} disabled={!canEdit} /> min</label>
          <label>Move it to the next rep at <input style={num} type="number" min="1" value={rules.reassign_minutes ?? 30} onChange={set('reassign_minutes')} disabled={!canEdit} /> min</label>
          <label>Companies with <input style={num} type="number" min="1" value={rules.big_company_techs ?? 16} onChange={set('big_company_techs')} disabled={!canEdit} /> or more techs go to{' '}
            <select value={rules.big_company_user || ''} onChange={set('big_company_user')} disabled={!canEdit}><option value="">(take turns like everyone)</option>{people.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
          </label>
          <label>When nobody is on shift, leads go to{' '}
            <select value={rules.fallback_user || ''} onChange={set('fallback_user')} disabled={!canEdit}><option value="">Nobody</option>{team.staff.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}</select>
          </label>
        </div>
        {canEdit && <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={saveRules}>Save rules</button>}
        <p style={{ color: '#64748B', fontSize: 13, marginBottom: 0 }}>Spanish-speaking callers go to someone marked "Speaks Spanish" when one is on shift. Leads Clara already booked a demo for skip the timer.</p>
      </section>

      <section style={card}>
        <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Scorecards (last 90 days)</h2>
        <p style={{ color: '#64748B', fontSize: 13, marginTop: 0 }}>Speed and follow-through come first; sign-ups count only alongside subscribers who stay and plans that fit.</p>
        {!scores ? <div>Loading…</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead><tr style={{ textAlign: 'left', fontSize: 12, textTransform: 'uppercase', color: '#475569' }}>
                <th style={{ padding: '6px 8px' }}>Person</th><th>Leads</th><th>Avg. first call</th><th>Called within goal</th><th>Follow-ups on time</th><th>Still with us at 90 days</th><th>Plans that fit</th><th>Demos</th><th>Sign-ups</th>
              </tr></thead>
              <tbody>
                {team.members.map((m) => {
                  const s = scores[m.user_id] || {}
                  return (
                    <tr key={m.user_id} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '8px' }}><b>{team.nameOf[m.user_id]}</b></td>
                      <td>{s.leads ?? 0}</td>
                      <td>{s.avgMin == null ? '—' : `${s.avgMin} min`}</td>
                      <td>{s.onTimePct == null ? '—' : `${s.onTimePct}%`}</td>
                      <td>{s.followDue ? `${s.followOnTime} of ${s.followDue}` : '—'}</td>
                      <td>{s.stayedOf ? `${s.stayed} of ${s.stayedOf}` : '—'}</td>
                      <td>{s.rightOf ? `${s.rightSized} of ${s.rightOf}` : '—'}</td>
                      <td>{s.demos ?? 0}</td>
                      <td>{s.signed ?? 0}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
