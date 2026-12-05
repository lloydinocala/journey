import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'

// AutopilotAlert: a banner for busy pages (the Calendar) when Quincy Autopilot needs a person:
// posts waiting for approval, YouTube Shorts whose "Related video" still has to be set in Studio,
// or posts that failed. Shown only to admins of a company with the Marketing module; hidden when
// nothing is waiting. "Go to Autopilot" opens the Quincy Autopilot page on the same company.
export default function AutopilotAlert({ orgId, profile }) {
  const nav = useNavigate()
  const [n, setN] = useState({ review: 0, related: 0, failed: 0 })
  const allowed = profile?.role === 'super_admin' || (profile?.role === 'org_admin' && profile?.marketingEntitled)

  useEffect(() => {
    if (!orgId || !allowed) return
    let alive = true
    async function load() {
      const since = new Date(Date.now() - 3600e3).toISOString()
      const recent = new Date(Date.now() - 3 * 86400e3).toISOString()
      const base = () => supabase.from('marketing_content_items').select('id', { count: 'exact', head: true }).eq('org_id', orgId)
      const [a, b, c] = await Promise.all([
        base().eq('status', 'pending_review').gte('scheduled_for', since),
        base().eq('platform', 'youtube').eq('status', 'posted').not('related_video_id', 'is', null).is('related_set_at', null),
        base().eq('status', 'failed').gte('scheduled_for', recent),
      ])
      if (alive) setN({ review: a.count || 0, related: b.count || 0, failed: c.count || 0 })
    }
    load()
    const t = setInterval(load, 120000)
    window.addEventListener('focus', load)
    return () => { alive = false; clearInterval(t); window.removeEventListener('focus', load) }
  }, [orgId, allowed])

  if (!allowed || !(n.review || n.related || n.failed)) return null
  const parts = []
  if (n.review) parts.push(`${n.review} post${n.review === 1 ? '' : 's'} waiting for your OK`)
  if (n.related) parts.push(`${n.related} YouTube Short${n.related === 1 ? '' : 's'} need${n.related === 1 ? 's' : ''} its Related video set`)
  if (n.failed) parts.push(`${n.failed} post${n.failed === 1 ? '' : 's'} failed`)
  const urgent = n.failed > 0

  return (
    <div role="alert" style={{
      display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 14, padding: '12px 16px', borderRadius: 10,
      background: urgent ? '#FEE2E2' : '#FEF3C7', border: `2px solid ${urgent ? '#DC2626' : '#F59E0B'}`, color: urgent ? '#7F1D1D' : '#78350F',
      boxShadow: '0 2px 10px rgba(0,0,0,.08)',
    }}>
      <span aria-hidden style={{ fontSize: 22 }}>📣</span>
      <div style={{ flex: '1 1 320px', minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>Quincy Autopilot needs you</div>
        <div style={{ fontSize: 14 }}>{parts.join(' · ')}</div>
      </div>
      <button type="button" onClick={() => { try { localStorage.setItem('mkt_org', orgId) } catch (e) { /* storage blocked */ } nav('/marketing/autopilot') }}
        style={{ padding: '9px 16px', borderRadius: 8, border: 0, background: urgent ? '#DC2626' : '#B45309', color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>
        Go to Autopilot →
      </button>
    </div>
  )
}
