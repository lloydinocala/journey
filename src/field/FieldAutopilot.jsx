import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import FieldShell from './FieldShell'
import { supabase } from '../utils/supabase'

// MARKETING — the phone version of "Quincy Autopilot needs you". Push notifications from Autopilot open here.
// Lists everything waiting on a person, for every company this person may review (their own company's admins,
// and anyone on a company's marketing notice list): posts to approve or skip (caption editable), YouTube Shorts
// whose Related video still has to be set in YouTube, and posts that failed (try again / skip).
// Reads and acts through marketing_review_list / marketing_review_act, which check permission on the server.
const PLAT = { facebook: ['Facebook', '#1877F2'], instagram: ['Instagram', '#C13584'], youtube: ['YouTube', '#FF0000'], google: ['Google Business', '#4285F4'], tiktok: ['TikTok', '#111'], linkedin: ['LinkedIn', '#0A66C2'], nextdoor: ['Nextdoor', '#00B246'] }
const FORMAT = { reel: 'Reel', short: 'Short', video: 'Video', photo: 'Picture', text: 'Text' }
const when = (d) => (d ? new Date(d).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

export default function FieldAutopilot({ profile }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState({})
  const [drafts, setDrafts] = useState({})
  const [done, setDone] = useState({})   // item_id -> 'Approved' | 'Skipped' | 'Done' | 'Sent'

  async function load() {
    const { data, error } = await supabase.rpc('marketing_review_list')
    if (error) { setErr(error.message); setRows([]); return }
    setErr(''); setRows(data || [])
  }
  // Reload every time the screen is opened, including when a notification opens it while it's already showing
  // (location.key changes on every navigation), and whenever the app comes back to the foreground.
  const location = useLocation()
  useEffect(() => { load() }, [location.key])
  useEffect(() => {
    const onShow = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('focus', onShow)
    return () => { document.removeEventListener('visibilitychange', onShow); window.removeEventListener('focus', onShow) }
  }, [])

  async function act(r, action, label) {
    setBusy((b) => ({ ...b, [r.item_id]: true }))
    const body = drafts[r.item_id] != null && drafts[r.item_id] !== r.body ? drafts[r.item_id] : null
    const { error } = await supabase.rpc('marketing_review_act', { p_item: r.item_id, p_action: action, p_body: body })
    setBusy((b) => ({ ...b, [r.item_id]: false }))
    if (error) { setErr(error.message); return }
    setDone((d) => ({ ...d, [r.item_id]: label }))
  }

  const groups = {}
  for (const r of rows || []) (groups[r.org_name] = groups[r.org_name] || []).push(r)
  const left = (rows || []).filter((r) => !done[r.item_id]).length

  return (
    <FieldShell profile={profile} title="Marketing">
      {err && <div className="fa-msg err">{err}</div>}
      {rows == null ? <div className="fa-panel">Loading…</div> : !rows.length ? (
        <div className="fa-panel" style={{ textAlign: 'center', fontWeight: 700 }}>All caught up. Quincy Autopilot doesn't need anything right now.</div>
      ) : (
        <>
          <div className="fa-panel" style={{ fontWeight: 800, fontSize: 15 }}>
            {left ? `${left} thing${left === 1 ? '' : 's'} waiting on you` : 'All done. Nice work.'}
          </div>
          {Object.entries(groups).map(([org, list]) => (
            <div key={org}>
              {Object.keys(groups).length > 1 && <div style={{ fontWeight: 800, fontSize: 13, textTransform: 'uppercase', letterSpacing: '.04em', margin: '14px 4px 6px', color: '#0C2E44' }}>{org}</div>}
              {list.map((r) => {
                const [pl, pc] = PLAT[r.platform] || [r.platform || 'Post', '#5a6b80']
                const fin = done[r.item_id]
                const b = !!busy[r.item_id]
                return (
                  <div key={r.item_id} className="fa-panel" style={{ opacity: fin ? 0.55 : 1 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      {r.thumb_url ? <img src={r.thumb_url} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, flex: '0 0 auto', background: '#0C2A47' }} /> : null}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <span style={{ background: pc, color: '#fff', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 20 }}>{pl}</span>
                          <span style={{ fontSize: 12, fontWeight: 700 }}>{FORMAT[r.format] || r.format || ''}</span>
                          {r.kind === 'failed' && <span style={{ background: '#FEE2E2', color: '#B91C1C', fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 20 }}>Failed</span>}
                        </div>
                        <div style={{ fontSize: 12.5, color: '#46586c', marginTop: 3 }}>
                          {r.kind === 'related' ? 'Posted' : 'Posts'} {when(r.scheduled_for)}{r.media_title ? ' · ' + r.media_title : ''}
                        </div>
                      </div>
                    </div>

                    {r.kind === 'related' ? (
                      <div style={{ marginTop: 10, fontSize: 14 }}>
                        <b>{r.title || 'This Short'}</b> is live. One step left: set its <b>Related video</b> to
                        {' '}<a href={`https://youtu.be/${r.related_video_id}`} target="_blank" rel="noreferrer"><b>{r.related_video_title || 'the recommended video'}</b></a>.
                        <div style={{ fontSize: 12, color: '#46586c', marginTop: 4 }}>In the YouTube Studio app: open the Short, tap Edit, then Related video.</div>
                        {fin ? <div className="fa-msg ok" style={{ marginTop: 8 }}>{fin}</div> : (
                          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                            <a className="fa-navbtn" style={{ flex: 1, textAlign: 'center', textDecoration: 'none' }} href={`https://studio.youtube.com/video/${r.external_post_id}/edit`} target="_blank" rel="noreferrer">Open YouTube</a>
                            <button type="button" className="fa-navbtn" style={{ flex: 1 }} disabled={b} onClick={() => act(r, 'related_done', 'Done')}>Done</button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ marginTop: 10 }}>
                        {r.platform === 'youtube' && r.title && <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>{r.title}</div>}
                        <textarea className="fa-textarea" style={{ minHeight: 110 }} disabled={!!fin} value={drafts[r.item_id] ?? r.body ?? ''} onChange={(e) => setDrafts((d) => ({ ...d, [r.item_id]: e.target.value }))} />
                        {r.kind === 'failed' && r.error && <div className="fa-msg err" style={{ marginTop: 6 }}>{r.error}</div>}
                        {fin ? <div className="fa-msg ok" style={{ marginTop: 8 }}>{fin}</div> : (
                          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                            {r.kind === 'failed'
                              ? <button type="button" className="fa-navbtn" style={{ flex: 2 }} disabled={b} onClick={() => act(r, 'retry', 'Sent: it will try again within 10 minutes')}>Try again</button>
                              : <button type="button" className="fa-navbtn" style={{ flex: 2, background: '#1C9B5C', color: '#fff' }} disabled={b} onClick={() => act(r, 'approve', 'Approved: it will post on schedule')}>Approve</button>}
                            <button type="button" className="fa-navbtn" style={{ flex: 1 }} disabled={b} onClick={() => act(r, 'skip', 'Skipped')}>Skip</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </>
      )}
      <button type="button" className="fa-linkbtn" onClick={load}>Refresh</button>
      {typeof window !== 'undefined' && window.innerWidth >= 900 && (profile?.role === 'super_admin' || profile?.marketingEntitled) && (
        <a className="fa-linkbtn" style={{ display: 'block', textAlign: 'center' }} href="/marketing/autopilot">Open the full Quincy Autopilot page</a>
      )}
    </FieldShell>
  )
}

// Count for the Field Management menu badge.
export async function autopilotWaitingCount() {
  const { data } = await supabase.rpc('marketing_review_list')
  return (data || []).length
}
