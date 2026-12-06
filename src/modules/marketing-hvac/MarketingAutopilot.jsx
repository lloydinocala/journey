import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../utils/supabase'

// Quincy Autopilot (Marketing Center). The owner sets the rules once; Quincy plans each week's posts from the
// Media Library, writes a caption per platform, and puts them on the calendar.
//   Review first: each post waits here for Approve (or Skip / edit).   Autopilot: posts go out on their own.
// marketing-autoplan plans (every Sunday, or "Plan next week now"); marketing-publish posts due items every
// 10 minutes ("Post now" sends one immediately). Platform switches here decide what goes where, any time:
// switching a platform off also stops its already-planned posts.
const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
const PLATFORMS = [
  { k: 'facebook', l: 'Facebook', c: '#1877F2', note: 'Reels from tall videos, regular video otherwise, and pictures.' },
  { k: 'instagram', l: 'Instagram', c: '#C13584', note: 'Reels and pictures. Needs an Instagram business account linked to your Facebook Page.' },
  { k: 'youtube', l: 'YouTube', c: '#FF0000', note: 'Shorts from tall videos, regular videos otherwise. Videos only.' },
  { k: 'google', l: 'Google Business Profile', c: '#4285F4', note: 'Posts on your Google listing (Search and Maps): a picture, a short update and a Call button. Videos go as their cover picture.' },
  { k: 'tiktok', l: 'TikTok', c: '#111111', note: 'Tall videos only.' },
  { k: 'linkedin', l: 'LinkedIn', c: '#0A66C2', note: 'Company page posts: videos and pictures.' },
  { k: 'nextdoor', l: 'Nextdoor', c: '#00B246', note: 'Business page posts for your neighborhoods.' },
]
// Platforms that have a Connect button (the rest connect once Journey's access to them is approved)
const CONNECTABLE = ['facebook', 'instagram', 'youtube', 'google']
// Instagram connects through the same Facebook sign-in (it rides on the Facebook Page it is linked to)
const CONNECT_FN = { facebook: 'facebook', instagram: 'facebook', youtube: 'youtube', google: 'gbp' }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ZONES = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu']
const DEFAULTS = { enabled: false, mode: 'review', platforms: { facebook: true, instagram: false, youtube: false, google: false, tiktok: false, linkedin: false, nextdoor: false }, posts_per_week: 3, post_days: [2, 4, 6], post_time: '18:30', timezone: 'America/New_York', goal: '', ai_disclosure: true }
const STATUS = {
  pending_review: ['Needs your OK', '#B45309', '#FEF3C7'], scheduled: ['Scheduled', '#1D4ED8', '#DBEAFE'], approved: ['Scheduled', '#1D4ED8', '#DBEAFE'],
  processing: ['Posting…', '#6D28D9', '#EDE9FE'], posted: ['Posted', '#126B3F', '#E5F5EC'], failed: ['Failed', '#B91C1C', '#FEE2E2'],
  skipped: ['Skipped', '#64748B', '#F1F5F9'], rejected: ['Skipped', '#64748B', '#F1F5F9'],
}
const CSS = `
.ap-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid var(--border,#d0d7e0);background:#fff;color:#1E2A36;font:inherit;font-size:14px;font-weight:700;cursor:pointer;line-height:1.2}
.ap-btn:hover:not(:disabled){border-color:#215F9A;color:#215F9A}
.ap-btn:disabled{opacity:.45;cursor:default}
.ap-btn.pri{background:#215F9A;border-color:#215F9A;color:#fff}
.ap-btn.pri:hover:not(:disabled){background:#1A4D7E;color:#fff}
.ap-btn.sm{padding:5px 10px;font-size:12.5px}
.ap-card{background:#fff;border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:16px 18px;margin-bottom:14px}
.ap-h{font-weight:800;font-size:15px;margin:0 0 10px}
.ap-lab{display:block;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mist,#7a8798);margin-bottom:4px}
.ap-plat{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.ap-p{border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:11px 12px;display:flex;gap:10px;align-items:flex-start}
.ap-dot{width:30px;height:30px;border-radius:8px;color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center;flex:0 0 auto}
.ap-sw{position:relative;width:42px;height:24px;border-radius:12px;border:0;cursor:pointer;flex:0 0 auto;transition:background .15s}
.ap-sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .15s}
.ap-sw.on::after{left:21px}
.ap-chip{font-size:11px;font-weight:700;padding:2px 8px;border-radius:20px;display:inline-block}
.ap-day{font-weight:800;font-size:13.5px;margin:16px 0 8px;color:#16283c}
.ap-post{border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:12px;margin-bottom:8px;display:flex;gap:12px;align-items:flex-start;background:#fff}
.ap-post textarea{width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border,#d0d7e0);font:inherit;font-size:14px;box-sizing:border-box;resize:vertical}
.ap-seg{display:inline-flex;border:1px solid var(--border,#d0d7e0);border-radius:9px;overflow:hidden}
.ap-seg button{border:0;background:#fff;padding:8px 14px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer}
.ap-seg button.on{background:#215F9A;color:#fff}
`
const fmtDay = (d, tz) => new Date(d).toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'short', day: 'numeric' })
const fmtTime = (d, tz) => new Date(d).toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' })
const FORMAT = { reel: 'Reel', short: 'Short', video: 'Video', photo: 'Picture', text: 'Text' }

function Switch({ on, onClick, disabled }) {
  return <button type="button" className={'ap-sw' + (on ? ' on' : '')} disabled={disabled} onClick={onClick} aria-pressed={on}
    style={{ background: on ? '#1C9B5C' : '#CBD5E1', opacity: disabled ? 0.5 : 1 }} />
}

export default function MarketingAutopilot({ profile }) {
  const isSuper = !profile?.org_id
  const [orgs, setOrgs] = useState([])
  const [selOrg, setSelOrg] = useState('')
  const orgId = profile?.org_id || selOrg

  const [ap, setAp] = useState(null)          // settings (saved row or defaults)
  const [saved, setSaved] = useState(true)
  const [conns, setConns] = useState({})      // platform -> {status, account_name, last_error}
  const [items, setItems] = useState(null)
  const [mediaCount, setMediaCount] = useState(0)
  const [msg, setMsg] = useState('')
  const [planning, setPlanning] = useState(false)
  const [rowBusy, setRowBusy] = useState({})
  const [drafts, setDrafts] = useState({})

  useEffect(() => {
    if (!isSuper) return
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
      const list = data || []
      setOrgs(list)
      const s = localStorage.getItem('mkt_org')
      setSelOrg((s && list.find((o) => o.id === s)?.id) || JOURNEY_ORG)
    })
  }, [isSuper])
  function changeOrg(id) { setSelOrg(id); localStorage.setItem('mkt_org', id); setAp(null); setItems(null) }

  useEffect(() => { if (orgId) loadAll() }, [orgId])
  // Back from Google's "Connect YouTube" page: show the result once, then clean the address bar.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const yt = q.get('yt'), fb = q.get('fb'), gbp = q.get('gbp')
    if (!yt && !fb && !gbp) return
    if (gbp) setMsg(gbp === 'connected' ? `Google Business Profile connected${q.get('loc') ? ': ' + q.get('loc') : ''}.` : gbp === 'waiting' ? 'Google sign-in saved. Posting to your Google listing starts by itself once Google approves Journey\'s access.' : 'Google Business was not connected: ' + (q.get('msg') || 'unknown problem'))
    else     if (yt) setMsg(yt === 'connected' ? `YouTube connected${q.get('ch') ? ': ' + q.get('ch') : ''}.` : 'YouTube was not connected: ' + (q.get('msg') || 'unknown problem'))
    else if (fb === 'connected') setMsg(`Facebook connected${q.get('page') ? ': ' + q.get('page') : ''}. ` + (q.get('ig') ? `Instagram connected: ${q.get('ig')}.` : 'No Instagram business account is linked to that Page yet.'))
    else setMsg('Facebook was not connected: ' + (q.get('msg') || 'unknown problem'))
    window.history.replaceState(null, '', window.location.pathname)
  }, [])
  const [connecting, setConnecting] = useState('')
  async function connect(platform) {
    setConnecting(platform); setMsg('')
    try {
      const { data, error } = await supabase.functions.invoke(`${CONNECT_FN[platform] || platform}-connect`, { body: { org_id: orgId, return_to: window.location.origin + window.location.pathname } })
      if (error) throw new Error(error.message)
      if (data?.error || !data?.url) throw new Error(data?.error || 'No sign-in address came back')
      window.location.href = data.url
    } catch (e) { setMsg('Could not start connecting: ' + (e.message || e)); setConnecting('') }
  }
  async function loadAll() {
    setMsg('')
    const { data: a } = await supabase.from('marketing_autopilot').select('*').eq('org_id', orgId).maybeSingle()
    setAp(a ? { ...DEFAULTS, ...a, goal: a.goal || '', platforms: { ...DEFAULTS.platforms, ...(a.platforms || {}) } } : { ...DEFAULTS })
    setSaved(!!a)
    const { data: c } = await supabase.rpc('marketing_connection_status', { p_org: orgId })
    const map = {}; for (const r of c || []) map[r.platform] = r
    setConns(map)
    const { count } = await supabase.from('marketing_media').select('id', { count: 'exact', head: true }).eq('org_id', orgId).eq('active', true).eq('use_in_autopilot', true)
    setMediaCount(count || 0)
    loadItems()
  }
  async function loadItems() {
    const from = new Date(Date.now() - 14 * 86400000).toISOString(), to = new Date(Date.now() + 21 * 86400000).toISOString()
    const { data } = await supabase.from('marketing_content_items')
      .select('id, platform, format, title, body, status, scheduled_for, posted_at, error, external_url, external_post_id, related_video_id, related_video_title, related_set_at, video_url, image_url, media_id, planned_by, marketing_media(title, bucket, wide_poster_path, tall_poster_path, wide_path, tall_path, kind)')
      .eq('org_id', orgId).not('platform', 'is', null).gte('scheduled_for', from).lte('scheduled_for', to).order('scheduled_for')
    setItems(data || [])
  }

  function set(fields) { setAp((x) => ({ ...x, ...fields })); setSaved(false) }
  async function save(next = ap) {
    const row = { org_id: orgId, enabled: next.enabled, mode: next.mode, platforms: next.platforms, posts_per_week: next.posts_per_week,
      post_days: next.post_days, post_time: next.post_time, timezone: next.timezone, goal: next.goal?.trim() || null, ai_disclosure: next.ai_disclosure !== false, updated_at: new Date().toISOString() }
    const { error } = await supabase.from('marketing_autopilot').upsert(row)
    if (error) { setMsg('Could not save: ' + error.message); return false }
    setSaved(true); setMsg('Saved.'); setTimeout(() => setMsg(''), 2500)
    return true
  }
  // switches save at once; the rest saves with the button
  async function flip(fields) { const next = { ...ap, ...fields }; setAp(next); await save(next) }

  async function planNow() {
    if (!saved && !(await save())) return
    setPlanning(true); setMsg('Quincy is planning the week and writing captions… (about a minute)')
    try {
      const { data, error } = await supabase.functions.invoke('marketing-autoplan', { body: { org_id: orgId } })
      if (error) throw new Error(error.message)
      if (data?.error) throw new Error(data.error)
      setMsg(data?.planned ? `Quincy planned ${data.planned} post${data.planned === 1 ? '' : 's'}${ap.mode === 'review' ? '. They are waiting for your OK below.' : '. They will post on their own.'}` : (data?.note || 'Nothing new to plan.'))
      loadItems()
    } catch (e) { setMsg('Planning failed: ' + (e.message || e)) }
    setPlanning(false)
  }
  async function setStatus(it, status) {
    setRowBusy((b) => ({ ...b, [it.id]: true }))
    const patch = { status, error: null }
    if (status === 'scheduled') { patch.approved_at = new Date().toISOString(); patch.approved_by = profile?.id || null }
    if (drafts[it.id] != null && drafts[it.id] !== it.body) patch.body = drafts[it.id]
    const { error } = await supabase.from('marketing_content_items').update(patch).eq('id', it.id)
    if (error) setMsg(error.message)
    setRowBusy((b) => ({ ...b, [it.id]: false })); loadItems()
  }
  async function relatedDone(it) {
    const { error } = await supabase.from('marketing_content_items').update({ related_set_at: new Date().toISOString() }).eq('id', it.id)
    if (error) setMsg(error.message); else setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, related_set_at: new Date().toISOString() } : x)))
  }
  async function saveText(it) {
    const body = drafts[it.id]; if (body == null || body === it.body) return
    const { error } = await supabase.from('marketing_content_items').update({ body }).eq('id', it.id)
    if (error) setMsg(error.message); else setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, body } : x)))
  }
  async function postNow(it) {
    if (!window.confirm(`Post this to ${PLATFORMS.find((p) => p.k === it.platform)?.l || it.platform} right now?`)) return
    await saveText(it)
    setRowBusy((b) => ({ ...b, [it.id]: true }))
    try {
      const { data, error } = await supabase.functions.invoke('marketing-publish', { body: { item_id: it.id, org_id: orgId } })
      if (error) throw new Error(error.message)
      if (data?.error && !data?.waiting) throw new Error(data.error)
      setMsg(data?.waiting ? 'Sent. The platform is still processing the video; it will finish on its own.' : 'Posted.')
    } catch (e) { setMsg('Post failed: ' + (e.message || e)) }
    setRowBusy((b) => ({ ...b, [it.id]: false })); loadItems()
  }

  if (!orgId || !ap) return <div className="mkt"><style>{CSS}</style><div className="view-head"><h2>Quincy Autopilot</h2></div><p>Loading…</p></div>

  const tz = ap.timezone || 'America/New_York'
  const connected = (k) => conns[k]?.status === 'connected'
  const now = Date.now()
  const upcoming = (items || []).filter((i) => new Date(i.scheduled_for).getTime() >= now - 3600000 && !['posted', 'failed'].includes(i.status))
  const recent = (items || []).filter((i) => ['posted', 'failed'].includes(i.status) || (new Date(i.scheduled_for).getTime() < now - 3600000 && i.status !== 'scheduled')).reverse()
  const waiting = upcoming.filter((i) => i.status === 'pending_review').length
  // YouTube Shorts posted by Journey whose "Related video" still has to be set by hand in YouTube Studio
  const needsRelated = (items || []).filter((i) => i.platform === 'youtube' && i.status === 'posted' && i.related_video_id && !i.related_set_at && i.external_post_id)
  const byDay = {}
  for (const i of upcoming) { const d = fmtDay(i.scheduled_for, tz); (byDay[d] = byDay[d] || []).push(i) }

  const postRow = (it, past) => {
    const p = PLATFORMS.find((x) => x.k === it.platform) || { l: it.platform, c: '#5a6b80' }
    const m = it.marketing_media
    const thumbPath = m ? (m.kind === 'video' ? (it.format === 'reel' || it.format === 'short' || it.platform === 'tiktok' ? m.tall_poster_path || m.wide_poster_path : m.wide_poster_path || m.tall_poster_path) : (m.wide_path || m.tall_path)) : null
    const thumb = thumbPath ? supabase.storage.from(m.bucket || 'marketing-media').getPublicUrl(thumbPath).data.publicUrl : it.image_url
    const [sl, sc, sb] = STATUS[it.status] || [it.status, '#334155', '#F1F5F9']
    const editable = !past && ['pending_review', 'scheduled', 'approved', 'skipped', 'rejected'].includes(it.status)
    const busy = !!rowBusy[it.id]
    return (
      <div key={it.id} className="ap-post" style={{ opacity: it.status === 'skipped' || it.status === 'rejected' ? 0.55 : 1 }}>
        <div style={{ width: 64, flex: '0 0 auto' }}>
          {thumb ? <img src={thumb} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, display: 'block', background: '#0C2A47' }} /> : <div style={{ width: 64, height: 64, borderRadius: 8, background: '#E2E8F0' }} />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
            <span className="ap-chip" style={{ background: p.c, color: '#fff' }}>{p.l}</span>
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>{FORMAT[it.format] || it.format || 'Post'}</span>
            <span style={{ fontSize: 12.5, color: 'var(--mist)' }}>{past ? fmtDay(it.posted_at || it.scheduled_for, tz) + ', ' : ''}{fmtTime(it.posted_at || it.scheduled_for, tz)}{m?.title ? ' · ' + m.title : ''}</span>
            <span className="ap-chip" style={{ background: sb, color: sc }}>{sl}</span>
            {it.planned_by === 'quincy' && <span style={{ fontSize: 11.5, color: 'var(--mist)' }}>by Quincy</span>}
          </div>
          {it.platform === 'youtube' && it.title && <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>{it.title}</div>}
          {editable
            ? <textarea rows={3} value={drafts[it.id] ?? it.body ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [it.id]: e.target.value }))} onBlur={() => saveText(it)} />
            : <div style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{it.body}</div>}
          {it.error && <div style={{ fontSize: 12.5, color: it.status === 'failed' ? '#B91C1C' : '#92400E', marginTop: 4 }}>{it.error}</div>}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {it.status === 'pending_review' && <button type="button" className="ap-btn sm pri" disabled={busy} onClick={() => setStatus(it, 'scheduled')}>Approve</button>}
            {(it.status === 'scheduled' || it.status === 'approved') && <button type="button" className="ap-btn sm" disabled={busy} onClick={() => setStatus(it, 'pending_review')}>Hold for review</button>}
            {['pending_review', 'scheduled', 'approved'].includes(it.status) && <button type="button" className="ap-btn sm" disabled={busy} onClick={() => setStatus(it, 'skipped')}>Skip</button>}
            {(it.status === 'skipped' || it.status === 'rejected') && <button type="button" className="ap-btn sm" disabled={busy} onClick={() => setStatus(it, 'pending_review')}>Bring back</button>}
            {['pending_review', 'scheduled', 'approved', 'failed'].includes(it.status) && <button type="button" className="ap-btn sm" disabled={busy} onClick={() => postNow(it)}>{it.status === 'failed' ? 'Try again now' : 'Post now'}</button>}
            {it.external_url && <a className="ap-btn sm" href={it.external_url} target="_blank" rel="noreferrer">View post ↗</a>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mkt" style={{ maxWidth: 1000 }}>
      <style>{CSS}</style>
      <div className="view-head">
        <h2>Quincy Autopilot</h2>
        <p>Set the rules once. Every Sunday Quincy plans the coming week from your <Link to="/marketing/media">Media Library</Link>, writes a caption for each platform, and puts the posts on the calendar below.
          In <b>Review first</b>, each post waits for your OK. In <b>Autopilot</b>, posts go out on their own. Switch any platform on or off at any time; that takes effect on the next post.</p>
      </div>

      {isSuper && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
          <span className="ap-lab" style={{ margin: 0 }}>Company</span>
          <select value={selOrg} onChange={(e) => changeOrg(e.target.value)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }}>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      )}

      <div className="ap-card" style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', borderColor: ap.enabled ? '#1C9B5C' : undefined }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Switch on={ap.enabled} onClick={() => flip({ enabled: !ap.enabled })} />
          <b style={{ fontSize: 15 }}>{ap.enabled ? 'Autopilot is ON' : 'Autopilot is OFF'}</b>
        </div>
        <div className="ap-seg">
          <button type="button" className={ap.mode === 'review' ? 'on' : ''} onClick={() => flip({ mode: 'review' })}>Review first</button>
          <button type="button" className={ap.mode === 'auto' ? 'on' : ''} onClick={() => flip({ mode: 'auto' })}>Autopilot (no review)</button>
        </div>
        <div style={{ flex: 1 }} />
        <button type="button" className="ap-btn pri" disabled={planning || !mediaCount} onClick={planNow} title={!mediaCount ? 'Add videos or pictures to the Media Library first' : ''}>{planning ? 'Planning…' : 'Plan next week now'}</button>
      </div>
      {msg && (
        <div role="status" style={{ position: 'fixed', left: '50%', bottom: 24, transform: 'translateX(-50%)', zIndex: 1500, maxWidth: 'min(640px, 92vw)', display: 'flex', gap: 12, alignItems: 'center',
          background: /fail|could not|not connected/i.test(msg) ? '#7F1D1D' : '#16283C', color: '#fff', padding: '12px 16px', borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,.25)', fontWeight: 700, fontSize: 14 }}>
          <span style={{ flex: 1 }}>{msg}</span>
          <button type="button" onClick={() => setMsg('')} aria-label="Close" style={{ background: 'transparent', border: 0, color: '#fff', fontSize: 18, cursor: 'pointer' }}>×</button>
        </div>
      )}
      {!mediaCount && <p style={{ color: '#B45309' }}>Your Media Library has nothing switched to "Use in Autopilot" yet, so Quincy has nothing to post. <Link to="/marketing/media">Add videos or pictures</Link>.</p>}

      {(needsRelated.length > 0 || waiting > 0) && (
        <div className="ap-card" style={{ borderColor: '#F59E0B', background: '#FFFBEB' }}>
          <div className="ap-h" style={{ color: '#92400E' }}>Needs you</div>
          {waiting > 0 && <p style={{ margin: '0 0 10px', fontSize: 14 }}><b>{waiting}</b> planned post{waiting === 1 ? ' is' : 's are'} waiting for your OK. Scroll down to <b>Coming up</b> to approve, edit or skip.</p>}
          {needsRelated.map((it) => (
            <div key={it.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0', borderTop: '1px solid #FDE68A' }}>
              <span className="ap-chip" style={{ background: '#FF0000', color: '#fff' }}>YouTube Short</span>
              <div style={{ flex: '1 1 300px', minWidth: 0, fontSize: 14 }}>
                <b>{it.title || 'Your Short'}</b> is posted. One step left: in YouTube Studio, set its <b>Related video</b> to
                {' '}<a href={`https://youtu.be/${it.related_video_id}`} target="_blank" rel="noreferrer"><b>{it.related_video_title || 'the recommended video'}</b></a>.
                <div style={{ fontSize: 12, color: 'var(--mist)', marginTop: 2 }}>YouTube only lets this box be set in Studio. The same video is already linked in the Short's description as "Watch next".</div>
              </div>
              <a className="ap-btn sm pri" href={`https://studio.youtube.com/video/${it.external_post_id}/edit`} target="_blank" rel="noreferrer">Open in YouTube Studio ↗</a>
              <button type="button" className="ap-btn sm" onClick={() => relatedDone(it)}>Done</button>
            </div>
          ))}
        </div>
      )}

      <div className="ap-card">
        <div className="ap-h">Where to post</div>
        <div className="ap-plat">
          {PLATFORMS.map((p) => {
            const ok = connected(p.k), c = conns[p.k]
            return (
              <div key={p.k} className="ap-p">
                <span className="ap-dot" style={{ background: p.c }}>{p.l.slice(0, 2)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{p.l}</div>
                  <div style={{ fontSize: 12, color: ok ? '#126B3F' : '#92400E', fontWeight: 700 }}>
                    {ok ? `Connected${c?.account_name ? ': ' + c.account_name : ''}` : c?.status === 'expired' ? 'Needs reconnecting' : c?.status === 'waiting' ? 'Signed in: waiting for Google to approve Journey\'s access' : p.k === 'instagram' ? (conns.facebook?.status === 'connected' ? 'Not linked yet: link an Instagram business account to your Facebook Page' : 'Needs the Facebook connection first') : 'Not connected yet'}
                  </div>
                  {CONNECTABLE.includes(p.k) && (
                    <button type="button" className="ap-btn sm" style={{ marginTop: 6 }} disabled={!!connecting} onClick={() => connect(p.k)}>
                      {connecting === p.k ? 'Opening…' : ok || c?.status === 'waiting' ? 'Reconnect' : p.k === 'instagram' ? 'Connect Instagram (through Facebook)' : p.k === 'google' ? 'Connect Google Business' : `Connect ${p.l}`}
                    </button>
                  )}
                  <div style={{ fontSize: 11.5, color: 'var(--mist)', marginTop: 2, lineHeight: 1.35 }}>{p.note}</div>
                  {c?.last_error && c?.status !== 'waiting' && <div style={{ fontSize: 11.5, color: '#B91C1C', marginTop: 2 }}>{c.last_error}</div>}
                  {p.k === 'youtube' && (
                    <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 11.5, marginTop: 6, lineHeight: 1.35, cursor: 'pointer' }}>
                      <input type="checkbox" checked={ap.ai_disclosure !== false} onChange={(e) => flip({ ai_disclosure: e.target.checked })} style={{ marginTop: 1 }} />
                      <span>Our videos use AI voices or AI visuals (answers YouTube's "altered or synthetic content" question: Yes)</span>
                    </label>
                  )}
                </div>
                <Switch on={!!ap.platforms[p.k]} onClick={() => flip({ platforms: { ...ap.platforms, [p.k]: !ap.platforms[p.k] } })} />
              </div>
            )
          })}
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--mist)', marginBottom: 0 }}>A platform that is switched on but not connected is skipped. Facebook, Instagram, YouTube and Google Business Profile connect with their buttons above (Instagram rides on the Facebook Page it is linked to); the others get a button as Journey's access to them is approved.</p>
      </div>

      <div className="ap-card">
        <div className="ap-h">When and how often</div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label><span className="ap-lab">Posts per week</span>
            <input type="number" min={1} max={14} value={ap.posts_per_week} onChange={(e) => set({ posts_per_week: Math.max(1, Math.min(14, parseInt(e.target.value) || 1)) })}
              style={{ width: 80, padding: '7px 9px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }} />
          </label>
          <div><span className="ap-lab">Days</span>
            <div style={{ display: 'flex', gap: 4 }}>
              {DAYS.map((d, i) => {
                const on = ap.post_days.includes(i)
                return <button key={d} type="button" className="ap-btn sm" style={on ? { background: '#215F9A', color: '#fff', borderColor: '#215F9A' } : {}}
                  onClick={() => set({ post_days: on ? ap.post_days.filter((x) => x !== i) : [...ap.post_days, i].sort() })}>{d}</button>
              })}
            </div>
          </div>
          <label><span className="ap-lab">Time</span>
            <input type="time" value={ap.post_time} onChange={(e) => set({ post_time: e.target.value })} style={{ padding: '6px 9px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }} />
          </label>
          <label><span className="ap-lab">Time zone</span>
            <select value={tz} onChange={(e) => set({ timezone: e.target.value })} style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }}>
              {ZONES.map((z) => <option key={z} value={z}>{z.replace('America/', '').replace('Pacific/', '').replace('_', ' ')}</option>)}
            </select>
          </label>
        </div>
        <label style={{ display: 'block', marginTop: 14 }}><span className="ap-lab">This month's focus (optional): Quincy leans the captions toward it</span>
          <input type="text" value={ap.goal} maxLength={200} onChange={(e) => set({ goal: e.target.value })} placeholder={orgId === JOURNEY_ORG ? 'e.g. Get contractors to book a demo before the busy season' : 'e.g. Fill January tune-up slots'}
            style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14, boxSizing: 'border-box' }} />
        </label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12 }}>
          <button type="button" className="ap-btn pri" disabled={saved} onClick={() => save()}>Save</button>
          {!saved && <span style={{ fontSize: 13, color: '#B45309' }}>Unsaved changes</span>}
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--mist)', marginBottom: 0 }}>Each post goes to every switched-on platform that fits it: a picture won't go to YouTube, and a video without a tall version won't go to TikTok.</p>
      </div>

      <div className="ap-card">
        <div className="ap-h" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>Coming up {waiting > 0 && <span className="ap-chip" style={{ background: '#FEF3C7', color: '#B45309' }}>{waiting} waiting for your OK</span>}</div>
        {items == null ? <p>Loading…</p> : !upcoming.length ? <p style={{ color: 'var(--mist)', margin: 0 }}>Nothing planned yet. Click "Plan next week now", or wait for Sunday.</p>
          : Object.entries(byDay).map(([d, list]) => (<div key={d}><div className="ap-day">{d}</div>{list.map((it) => postRow(it, false))}</div>))}
      </div>

      {!!recent.length && (
        <div className="ap-card">
          <div className="ap-h">Last two weeks</div>
          {recent.map((it) => postRow(it, true))}
        </div>
      )}
    </div>
  )
}
