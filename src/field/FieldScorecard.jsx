import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FieldShell from './FieldShell'
import { loadScores, loadTeam } from '../teamDesk/teamDeskData'

// SCORECARD — a Journey rep's own numbers for the last 90 days. It rewards follow-through and
// subscribers who stay, not just sign-ups; sign-ups are listed last on purpose.
const box = { background: '#fff', borderRadius: 12, padding: '12px 14px', marginBottom: 10 }

function Row({ title, value, sub, pct }) {
  return (
    <div style={box}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}><b style={{ fontSize: 15 }}>{title}</b><span style={{ fontSize: 20, fontWeight: 800 }}>{value}</span></div>
      <div style={{ fontSize: 12.5, color: '#475569', marginTop: 2 }}>{sub}</div>
      {pct != null && <div style={{ height: 6, background: '#E2E8F0', borderRadius: 3, marginTop: 8 }}><div style={{ width: `${Math.min(100, pct)}%`, height: 6, background: pct >= 80 ? '#16A34A' : '#D97706', borderRadius: 3 }} /></div>}
    </div>
  )
}

export default function FieldScorecard({ profile }) {
  const navigate = useNavigate()
  const [s, setS] = useState(null)
  const [goal, setGoal] = useState(15)
  useEffect(() => {
    if (!profile?.id) return
    loadTeam().then((t) => setGoal(t.settings?.contact_minutes || 15))
    loadScores([profile.id]).then((r) => setS(r[profile.id] || {}))
  }, [profile?.id])
  const pct = (a, b) => (b ? Math.round(100 * a / b) : null)
  return (
    <FieldShell profile={profile} title="Scorecard" onBack={() => navigate('/tech/field')}>
      <p className="fa-muted" style={{ margin: '0 0 10px', fontSize: 13 }}>Last 90 days. What counts most: reaching people fast, doing what you promised, and customers who stay.</p>
      {!s ? <p className="fa-empty">Loading…</p> : <>
        <Row title="Speed to lead" value={s.avgMin == null ? '—' : `${s.avgMin} min`} sub={`Average time to your first call · goal under ${goal}${s.onTimePct != null ? ` · ${s.onTimePct}% on time` : ''}`} pct={s.onTimePct} />
        <Row title="Follow-through" value={s.followDue ? `${pct(s.followOnTime, s.followDue)}%` : '—'} sub={s.followDue ? `${s.followOnTime} of ${s.followDue} follow-ups done on time` : 'No follow-ups due yet'} pct={pct(s.followOnTime, s.followDue)} />
        <Row title="Still with us at 90 days" value={s.stayedOf ? `${s.stayed} of ${s.stayedOf}` : '—'} sub="Subscribers you signed who are still active" pct={pct(s.stayed, s.stayedOf)} />
        <Row title="Plans that fit" value={s.rightOf ? `${s.rightSized} of ${s.rightOf}` : '—'} sub="No cancellation in the first 60 days" />
        <Row title="Demos" value={s.demos ?? 0} sub={`From ${s.leads ?? 0} leads`} />
        <Row title="New subscribers" value={s.signed ?? 0} sub="Listed last on purpose: fit matters more than count" />
      </>}
    </FieldShell>
  )
}
