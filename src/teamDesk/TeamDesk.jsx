import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import { dialWithJourneyPhone, journeyPhoneReady } from '../Softphone'
import { JOURNEY_ORG, SOURCES, fmtPhone, fmtWhen, dayET, minsSince, minsBetween, isOpen, isWaiting, loadTeam, markReached } from './teamDeskData'
import TeamDeskOnboarding from './TeamDeskOnboarding'
import TeamDeskTeam from './TeamDeskTeam'

// TEAM DESK — the Journey office's own work desk. Every lead gets an owner the moment it arrives
// (Spanish → a Spanish speaker, big company → the senior rep, otherwise take turns), and the
// speed-to-lead clock nudges, escalates and reassigns anything nobody has called.
const STATUS = { new: ['New', '#64748B'], demo_booked: ['Demo booked', '#2F79C4'], demo_done: ['Demo done', '#7C3AED'], signed_up: ['Signed up', '#16A34A'], lost: ['Lost', '#94A3B8'] }
const card = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: 12, padding: '12px 16px' }
const badge = (bg, fg) => ({ background: bg, color: fg, borderRadius: 6, padding: '3px 8px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' })

export default function TeamDesk({ profile }) {
  const isSuper = profile?.role === 'super_admin'
  const canSee = isSuper || profile?.org_id === JOURNEY_ORG
  const [tab, setTab] = useState('leads')
  const [leads, setLeads] = useState(null)
  const [team, setTeam] = useState(null)
  const [filter, setFilter] = useState('open')
  const [msg, setMsg] = useState('')
  const [, tick] = useState(0)

  const load = async () => {
    const [{ data }, t] = await Promise.all([
      supabase.from('sales_leads').select('*').in('kind', ['demo', 'signup']).order('created_at', { ascending: false }).limit(500),
      loadTeam(),
    ])
    setLeads(data || []); setTeam(t)
  }
  useEffect(() => { if (canSee) load() }, [])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t) }, [])
  if (!canSee) return <div className="page-container">Journey platform account only.</div>
  if (!leads || !team) return <div className="page-container">Loading…</div>

  const s = team.settings || {}
  const nudge = s.nudge_minutes || 10, goal = s.contact_minutes || 15
  // Demo requests and sign-ups. Other Clara calls already talked to Clara and stay on the Sales page.
  const all = leads.filter((l) => l.kind !== 'call')
  const open = all.filter(isOpen)
  const shown = open.filter((l) => filter === 'open' ? true
    : filter === 'mine' ? l.owner_id === profile?.id
    : filter === 'unassigned' ? !l.owner_id
    : isWaiting(l))
  const since30 = Date.now() - 30 * 864e5
  const waits = all.filter((l) => l.first_contact_at && l.assigned_at && new Date(l.created_at) > since30 && !(l.source === 'clara' && l.callback_at))
    .map((l) => minsBetween(l.assigned_at, l.first_contact_at))
  const avg = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null
  const today = dayET()
  const demosToday = all.filter((l) => l.callback_at && dayET(new Date(l.callback_at)) === today && l.callback_status !== 'canceled').length

  const assign = async (l, uid) => {
    setMsg('')
    const { error } = await supabase.from('sales_leads').update({ owner_id: uid || null, assign_note: uid ? `Assigned by ${profile?.full_name || 'manager'}` : null, updated_at: new Date().toISOString() }).eq('id', l.id)
    if (error) setMsg('Could not assign: ' + error.message); else load()
  }
  const call = async (l) => {
    const n = String(l.phone || '').replace(/\D/g, '').slice(-10)
    if (!n) return
    await markReached(l.id)
    if (journeyPhoneReady()) dialWithJourneyPhone(n); else window.location.href = `tel:${n}`
    load()
  }
  const reached = async (l) => { await markReached(l.id); load() }

  const contactCell = (l) => {
    if (l.first_contact_at && !(l.source === 'clara' && l.callback_at)) {
      const m = minsBetween(l.assigned_at || l.created_at, l.first_contact_at)
      return <span style={badge('#DCFCE7', '#166534')}>Reached in {m} min</span>
    }
    if (l.callback_at) return <span style={badge('#DBEAFE', '#1E40AF')}>Call booked</span>
    if (!isWaiting(l)) return <span style={{ color: '#64748B' }}>—</span>
    const m = minsSince(l.assigned_at || l.created_at)
    if (!l.owner_id) return <span style={badge('#B45309', '#fff')}>{m} min, no owner</span>
    return m >= nudge ? <span style={badge('#B45309', '#fff')}>{m} min waiting</span>
      : <span style={badge('#FEF3C7', '#8A4B00')}>Call within {Math.max(0, goal - m)} min</span>
  }
  const nextStep = (l) => {
    if (l.callback_at && new Date(l.callback_at) > new Date(Date.now() - 3600e3)) return `Demo ${fmtWhen(l.callback_at)}`
    const st = STATUS[l.status || 'new'] || STATUS.new
    return <span style={{ background: st[1], color: '#fff', borderRadius: 999, padding: '2px 9px', fontSize: 12, fontWeight: 700 }}>{st[0]}</span>
  }
  const owners = team.members.map((m) => [m.user_id, team.nameOf[m.user_id] || 'Someone'])
  const onShift = team.members.filter((m) => m.on_shift)
  const openFor = (uid) => open.filter((l) => l.owner_id === uid).length

  const Tile = ({ label, value, warn }) => (
    <div style={{ ...card, background: warn ? '#FFF4E5' : '#fff', borderColor: warn ? '#F5C17A' : '#E2E8F0' }}>
      <div style={{ fontSize: 12, color: warn ? '#8A4B00' : '#475569', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.03em' }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: warn ? '#8A4B00' : '#0F1B2D' }}>{value}</div>
    </div>
  )

  return (
    <div className="page-container" style={{ maxWidth: 1400 }}>
      <h1 style={{ marginBottom: 4 }}>Team Desk</h1>
      <p style={{ color: '#64748B', marginTop: 0 }}>Who owns each lead and new subscriber, and what's waiting on whom.</p>
      <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid #E2E8F0', marginBottom: 14, flexWrap: 'wrap' }}>
        {[['leads', 'Leads'], ['onboarding', 'Onboarding'], ['team', 'Team, rules & scorecards']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ background: 'none', border: 'none', borderBottom: tab === k ? '3px solid #2F79C4' : '3px solid transparent', padding: '8px 12px', fontWeight: 700, color: tab === k ? '#163E64' : '#64748B', cursor: 'pointer' }}>{l}</button>
        ))}
      </div>

      {tab === 'onboarding' && <TeamDeskOnboarding team={team} />}
      {tab === 'team' && <TeamDeskTeam team={team} profile={profile} onChange={load} />}

      {tab === 'leads' && <>
        {!team.members.length && (
          <div style={{ ...card, background: '#FFF4E5', borderColor: '#F5C17A', marginBottom: 12 }}>
            Nobody is on the team yet, so new leads go to the fallback person. Add people under <button className="btn" onClick={() => setTab('team')}>Team, rules & scorecards</button>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 14 }}>
          <Tile label="New, no owner" value={open.filter((l) => !l.owner_id).length} />
          <Tile label="Waiting on first call" value={open.filter(isWaiting).length} warn={open.some((l) => isWaiting(l) && minsSince(l.assigned_at || l.created_at) >= nudge)} />
          <Tile label="Demos today" value={demosToday} />
          <Tile label="Avg. time to first call (30 days)" value={avg === null ? '—' : `${avg} min`} />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <section style={{ ...card, padding: 0, flex: '999 1 640px', minWidth: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '12px 14px', flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Lead queue</h2>
              {[['open', `Open (${open.length})`], ['mine', 'Mine'], ['unassigned', 'No owner'], ['waiting', 'Waiting on a call']].map(([k, l]) => (
                <button key={k} className={filter === k ? 'btn btn-primary' : 'btn'} onClick={() => setFilter(k)}>{l}</button>
              ))}
              <Link className="btn" to="/sales-leads" style={{ marginLeft: 'auto' }}>Full sales list →</Link>
            </div>
            {msg && <div style={{ color: '#B42318', padding: '0 14px 8px' }}>{msg}</div>}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead><tr style={{ background: '#E8EEF5', textAlign: 'left', fontSize: 12, textTransform: 'uppercase', color: '#475569' }}>
                  <th style={{ padding: '9px 12px' }}>Lead</th><th>From</th><th>Owner</th><th>First call</th><th>Next step</th><th></th>
                </tr></thead>
                <tbody>
                  {!shown.length && <tr><td colSpan={6} style={{ padding: 18, color: '#64748B' }}>Nothing here right now.</td></tr>}
                  {shown.map((l) => {
                    const late = isWaiting(l) && minsSince(l.assigned_at || l.created_at) >= nudge
                    return (
                      <tr key={l.id} style={{ borderTop: '1px solid #E2E8F0', background: late ? '#FFF7ED' : undefined }}>
                        <td style={{ padding: '10px 12px' }}>
                          <b>{l.contact_name || 'No name'}</b>
                          <div style={{ color: '#64748B', fontSize: 13 }}>{[l.company_name, l.team_size, (l.language || '').startsWith('es') ? 'Español' : '', fmtPhone(l.phone)].filter(Boolean).join(' · ')}</div>
                          {l.assign_note && <div style={{ color: '#8A4B00', fontSize: 12 }}>{l.assign_note}</div>}
                        </td>
                        <td>{SOURCES[l.source] || l.source || '—'}<div style={{ color: '#64748B', fontSize: 12 }}>{l.kind === 'signup' ? 'Sign-up' : l.kind === 'call' ? 'Call' : 'Demo'}</div></td>
                        <td>
                          <select value={l.owner_id || ''} onChange={(e) => assign(l, e.target.value)} aria-label="Owner">
                            <option value="">No owner</option>
                            {owners.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
                            {l.owner_id && !owners.some(([id]) => id === l.owner_id) && <option value={l.owner_id}>{team.nameOf[l.owner_id] || 'Former member'}</option>}
                          </select>
                        </td>
                        <td>{contactCell(l)}</td>
                        <td>{nextStep(l)}</td>
                        <td style={{ whiteSpace: 'nowrap', paddingRight: 12 }}>
                          {isWaiting(l) && l.phone && <button className="btn btn-primary" onClick={() => call(l)}>Call</button>}
                          {isWaiting(l) && <button className="btn" style={{ marginLeft: 6 }} onClick={() => reached(l)}>Reached</button>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <aside style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <section style={card}>
              <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>How leads are handed out</h2>
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.6, color: '#334155' }}>
                <li>Spanish speaker → a Spanish-speaking rep</li>
                {s.big_company_user && <li>{s.big_company_techs}+ techs → <b>{team.nameOf[s.big_company_user]}</b></li>}
                <li>Everyone else → reps on shift take turns</li>
                <li>Nobody on shift → <b>{team.nameOf[s.fallback_user] || 'nobody set'}</b></li>
              </ol>
            </section>
            <section style={card}>
              <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>Speed to lead</h2>
              <div style={{ fontSize: 14, lineHeight: 1.6, color: '#334155' }}>
                <div>Goal: first call within <b>{goal} min</b></div>
                <div>At {nudge} min: phone alert to the owner</div>
                <div>At {s.escalate_minutes || 15} min: alert to the manager</div>
                <div>At {s.reassign_minutes || 30} min: moved to the next rep</div>
              </div>
              <button className="btn" style={{ marginTop: 8 }} onClick={() => setTab('team')}>Change the rules</button>
            </section>
            <section style={card}>
              <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>On shift now</h2>
              {!onShift.length && <div style={{ color: '#64748B', fontSize: 14 }}>Nobody.</div>}
              {onShift.map((m) => (
                <div key={m.user_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '3px 0' }}>
                  <span>{team.nameOf[m.user_id]}</span><span style={{ color: '#166534', fontWeight: 600 }}>{openFor(m.user_id)} open</span>
                </div>
              ))}
            </section>
          </aside>
        </div>
      </>}
    </div>
  )
}
