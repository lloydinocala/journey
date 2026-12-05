import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../utils/supabase'

// Media Library (Marketing Center). Every company's videos and pictures for social posts live here.
// Quincy's Autopilot picks from the items switched to "Use in Autopilot" (least recently posted first).
// For Journey (Platform) only, a second switch puts a video on journey-hvac.com (home page row + /watch),
// in the order set here; this page replaces the old Website Videos page.
// Videos can have two versions: wide (16:9, for computers / Facebook video / YouTube / LinkedIn) and
// tall (9:16, for phones, Reels, Shorts, TikTok). Files go to the public "marketing-media" bucket under
// <org id>/media/…; the 16 older Journey videos still live in "site-videos" (row.bucket says which, and
// replacements for those stay in that bucket).
const CSS = `
.ml-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid var(--border,#d0d7e0);background:#fff;color:#1E2A36;font:inherit;font-size:14px;font-weight:700;cursor:pointer;line-height:1.2}
.ml-btn:hover:not(:disabled){border-color:#215F9A;color:#215F9A}
.ml-btn:disabled{opacity:.45;cursor:default}
.ml-btn.ml-primary{background:#215F9A;border-color:#215F9A;color:#fff}
.ml-btn.ml-primary:hover:not(:disabled){background:#1A4D7E;color:#fff}
.ml-btn.ml-on{background:#E5F5EC;border-color:#1C9B5C;color:#126B3F}
.ml-sm{padding:5px 10px;font-size:12.5px}
.ml-lab{display:block;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mist,#7a8798);margin-bottom:4px}
.ml-thumb{position:relative;border:0;padding:0;border-radius:10px;overflow:hidden;background:#0C2A47;cursor:pointer;display:block}
.ml-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.ml-thumb .pl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;text-shadow:0 2px 8px rgba(0,0,0,.6)}
.ml-thumb .ln{position:absolute;right:5px;bottom:5px;background:rgba(0,0,0,.75);color:#fff;font-size:11.5px;font-weight:700;padding:2px 6px;border-radius:5px}
.ml-empty{display:flex;align-items:center;justify-content:center;text-align:center;border:2px dashed var(--border,#d0d7e0);border-radius:10px;color:var(--mist,#7a8798);font-size:12.5px;padding:8px;background:#fff;box-sizing:border-box}
.ml-tabs{display:flex;gap:6px;flex-wrap:wrap}
.ml-tab{padding:6px 12px;border-radius:20px;border:1px solid var(--border,#d0d7e0);background:#fff;font-weight:700;font-size:13px;cursor:pointer}
.ml-tab.on{background:#215F9A;border-color:#215F9A;color:#fff}
.ml-card{background:#fff;border:1px solid var(--border,#e2e8f0);border-radius:10px;padding:14px;margin-bottom:12px;display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}
.ml-meta{font-size:12.5px;color:var(--mist,#7a8798);margin-top:6px}
`
const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
const BUCKET = 'marketing-media'
const pub = (bucket, p) => (p ? supabase.storage.from(bucket || BUCKET).getPublicUrl(p).data.publicUrl : '')
const len = (s) => (s ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : '')
const MB = (b) => (b / 1048576).toFixed(1) + ' MB'
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
const titleFromFile = (n) => n.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(16x9|9x16|final|vertical|horizontal)\b/gi, '').replace(/\s+/g, ' ').trim()
const ago = (d) => {
  if (!d) return 'never'
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

// Read a video's length and shape and grab a still for its cover picture.
function inspectVideo(file) {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    const url = URL.createObjectURL(file)
    let done = false
    const finish = (out) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(out) }
    v.preload = 'auto'; v.muted = true; v.playsInline = true; v.src = url
    v.onloadedmetadata = () => { v.currentTime = Math.min(Math.max(1, v.duration * 0.2), Math.max(0, v.duration - 0.5)) }
    v.onseeked = () => {
      try {
        const w = v.videoHeight > v.videoWidth ? 720 : 1280, h = Math.round(w * (v.videoHeight / v.videoWidth || 9 / 16))
        const c = document.createElement('canvas'); c.width = w; c.height = h
        c.getContext('2d').drawImage(v, 0, 0, w, h)
        c.toBlob((b) => finish({ duration: Math.round(v.duration), poster: b, w: v.videoWidth, h: v.videoHeight }), 'image/jpeg', 0.82)
      } catch { finish({ duration: Math.round(v.duration || 0), poster: null, w: v.videoWidth, h: v.videoHeight }) }
    }
    v.onerror = () => finish({ duration: 0, poster: null })
    setTimeout(() => finish({ duration: Math.round(v.duration || 0), poster: null }), 15000)
  })
}
function inspectImage(file) {
  return new Promise((resolve) => {
    const img = new Image(), url = URL.createObjectURL(file)
    img.onload = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight, preview: url }) }
    img.onerror = () => resolve({ w: 0, h: 0, preview: url })
    img.src = url
  })
}

export default function MediaLibrary({ profile }) {
  const isSuper = !profile?.org_id
  const [orgs, setOrgs] = useState([])
  const [selOrg, setSelOrg] = useState('')
  const orgId = profile?.org_id || selOrg
  const isJourney = orgId === JOURNEY_ORG

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [adding, setAdding] = useState(false)
  const [playing, setPlaying] = useState(null)
  const [busy, setBusy] = useState('')
  const [tab, setTab] = useState('all')

  useEffect(() => {
    if (!isSuper) return
    supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
      const list = data || []
      setOrgs(list)
      const saved = localStorage.getItem('mkt_org')
      setSelOrg((saved && list.find((o) => o.id === saved)?.id) || JOURNEY_ORG)
    })
  }, [isSuper])
  function changeOrg(id) { setSelOrg(id); localStorage.setItem('mkt_org', id); setRows([]) }

  useEffect(() => { if (orgId) load() }, [orgId])
  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('marketing_media').select('*').eq('org_id', orgId).eq('active', true)
      .order('website_order', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false })
    if (error) setErr(error.message); else { setErr(''); setRows(data || []) }
    setLoading(false)
  }
  async function patch(r, fields) {
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, ...fields } : x)))
    const { error } = await supabase.from('marketing_media').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', r.id)
    if (error) { setErr(error.message); load() }
    return !error
  }
  // Website order (Journey only): moves among the videos showing on the website.
  async function move(r, dir) {
    const web = rows.filter((x) => x.kind === 'video' && x.show_on_website)
    const i = web.findIndex((x) => x.id === r.id), j = i + dir
    if (i < 0 || j < 0 || j >= web.length) return
    const next = web.slice(); const [it] = next.splice(i, 1); next.splice(j, 0, it)
    const order = {}; next.forEach((x, k) => { order[x.id] = (k + 1) * 10 })
    setRows((rs) => rs.map((x) => (order[x.id] != null ? { ...x, website_order: order[x.id] } : x)).sort(sorter))
    for (const x of next) {
      if (x.website_order === order[x.id]) continue
      const { error } = await supabase.from('marketing_media').update({ website_order: order[x.id] }).eq('id', x.id)
      if (error) { setErr(error.message); break }
    }
  }
  async function remove(r) {
    if (!window.confirm(`Delete "${r.title}" from the Media Library?\n\nThis removes its files from Journey for good${r.show_on_website ? ' and takes it off the website' : ''}. Posts already on Facebook and other platforms stay there. Your copies on your computer are not affected.\n\nTo stop using it without deleting, switch "Use in Autopilot" off instead.`)) return
    const { error } = await supabase.from('marketing_media').delete().eq('id', r.id)
    if (error) {   // still referenced by posts: hide it instead
      const ok = await patch(r, { active: false, use_in_autopilot: false, show_on_website: false })
      if (ok) setRows((rs) => rs.filter((x) => x.id !== r.id))
      return
    }
    const files = [r.wide_path, r.wide_poster_path, r.tall_path, r.tall_poster_path].filter(Boolean)
    if (files.length && (r.bucket === BUCKET || isSuper)) await supabase.storage.from(r.bucket || BUCKET).remove(files)
    setRows((rs) => rs.filter((x) => x.id !== r.id))
  }
  async function upload(file, folder, bucket = BUCKET) {
    const id = uid(), ext = (file.name.split('.').pop() || 'bin').toLowerCase()
    const path = bucket === BUCKET ? `${orgId}/media/${folder}/${id}.${ext}` : `${folder}/${id}.${ext}`
    const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type || undefined, cacheControl: '31536000' })
    if (error) throw new Error(error.message)
    return path
  }
  // Put a file into the wide or tall slot of an item. New files always go to marketing-media; if the item's
  // other files live in the old bucket, they are left where they are (each path is read with the row's bucket),
  // so older Journey videos keep working: their replaced slot gets a full copy in the new bucket.
  async function setVersion(r, slot, file) {
    if (!file) return
    setErr(''); setBusy(r.id)
    try {
      const isVid = r.kind === 'video'
      const info = isVid ? await inspectVideo(file) : await inspectImage(file)
      const isTall = info.h > info.w
      if (info.w && info.h && isTall !== (slot === 'tall')) {
        const ok = window.confirm(slot === 'tall'
          ? 'This file is wide, not tall. The tall (9:16) slot is for phones, Reels, Shorts and TikTok.\n\nUse it anyway?'
          : 'This file is tall, not wide. The wide (16:9) slot is for computers and regular video posts.\n\nUse it anyway?')
        if (!ok) { setBusy(''); return }
      }
      const bk = r.bucket || BUCKET   // older Journey videos stay in the website bucket (super admin only)
      const path = await upload(file, slot === 'tall' ? (bk === BUCKET ? 'tall' : 'p') : (bk === BUCKET ? 'wide' : 'v'), bk)
      let poster = null
      if (isVid && info.poster) poster = await upload(new File([info.poster], 'poster.jpg', { type: 'image/jpeg' }), 'posters', bk)
      const fields = slot === 'tall'
        ? { tall_path: path, tall_poster_path: isVid ? poster : null }
        : { wide_path: path, wide_poster_path: isVid ? poster : null }
      if (isVid && !r.duration_sec && info.duration) fields.duration_sec = info.duration
      const old = slot === 'tall' ? [r.tall_path, r.tall_poster_path] : [r.wide_path, r.wide_poster_path]
      if (await patch(r, fields)) { const gone = old.filter(Boolean); if (gone.length) supabase.storage.from(bk).remove(gone) }
    } catch (e) { setErr('Upload failed: ' + e.message) }
    setBusy('')
  }

  // Swap in a designed cover picture (thumbnail) for a video's wide or tall version.
  async function setCover(r, slot, file) {
    if (!file) return
    setErr(''); setBusy(r.id)
    try {
      const bk = r.bucket || BUCKET
      const path = await upload(file, 'posters', bk)
      const key = slot === 'tall' ? 'tall_poster_path' : 'wide_poster_path'
      const old = r[key]
      if (await patch(r, { [key]: path }) && old && !old.startsWith('seed/')) supabase.storage.from(bk).remove([old])
    } catch (e) { setErr('Upload failed: ' + e.message) }
    setBusy('')
  }

  if (!orgId && isSuper) return <div className="mkt"><div className="view-head"><h2>Media Library</h2></div><p>Loading…</p></div>

  const shown = rows.filter((r) => tab === 'all' || (tab === 'video' && r.kind === 'video') || (tab === 'image' && r.kind === 'image') || (tab === 'web' && r.show_on_website))
  const webList = rows.filter((x) => x.kind === 'video' && x.show_on_website)
  const counts = { auto: rows.filter((r) => r.use_in_autopilot).length, web: webList.length }

  return (
    <div className="mkt" style={{ maxWidth: 1080 }}>
      <style>{CSS}</style>
      <div className="view-head">
        <h2>Media Library</h2>
        <p>Your videos and pictures for social posts. Quincy's Autopilot builds the posting calendar from the items with <b>Use in Autopilot</b> on, oldest-used first, and writes a fresh caption for each platform.
          A video can have a <b>wide</b> version (16:9: computers, regular Facebook, YouTube and LinkedIn video) and a <b>tall</b> version (9:16: Reels, Shorts, TikTok). Add both when you have them.
          {isJourney && <> For Journey, <b>On website</b> also shows a video on journey-hvac.com, in the order below. <a href="https://journey-hvac.com/watch" target="_blank" rel="noreferrer">See the Videos page ↗</a></>}</p>
      </div>

      {isSuper && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
          <span className="ml-lab" style={{ margin: 0 }}>Company</span>
          <select value={selOrg} onChange={(e) => changeOrg(e.target.value)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14 }}>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', margin: '4px 0 16px' }}>
        <button type="button" className="ml-btn ml-primary" onClick={() => setAdding(true)}>+ Add videos or pictures</button>
        <div className="ml-tabs">
          {[['all', `All (${rows.length})`], ['video', 'Videos'], ['image', 'Pictures'], ...(isJourney ? [['web', `On website (${counts.web})`]] : [])].map(([k, l]) => (
            <button key={k} type="button" className={'ml-tab' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <span style={{ fontSize: 13.5, color: 'var(--mist)' }}><b>{counts.auto}</b> in Autopilot</span>
      </div>

      {adding && <AddMedia orgId={orgId} isJourney={isJourney} upload={upload} firstOrder={webList.length ? Math.min(...webList.map((r) => r.website_order || 0)) - 10 : 10}
        onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />}

      {err && <p style={{ color: '#B91C1C' }}>{err}</p>}
      {loading ? <p>Loading…</p> : !shown.length ? <p style={{ color: 'var(--mist)' }}>Nothing here yet. Click "Add videos or pictures".</p> : shown.map((r) => {
        const wi = webList.findIndex((x) => x.id === r.id)
        const isVid = r.kind === 'video'
        return (
          <div key={r.id} className="ml-card" style={{ opacity: r.use_in_autopilot || r.show_on_website ? 1 : 0.65 }}>
            {isJourney && r.show_on_website && isVid && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', paddingTop: 18 }}>
                <button type="button" className="ml-btn ml-sm" title="Earlier on the website" disabled={wi <= 0} onClick={() => move(r, -1)}>▲</button>
                <span style={{ fontWeight: 800, fontSize: 14 }}>{wi + 1}</span>
                <button type="button" className="ml-btn ml-sm" title="Later on the website" disabled={wi === webList.length - 1} onClick={() => move(r, 1)}>▼</button>
              </div>
            )}
            <Slot label={isVid ? 'Wide (16:9)' : 'Wide picture'} width={190} ratio="16/9" kind={r.kind} bucket={r.bucket} path={r.wide_path} poster={r.wide_poster_path} dur={r.duration_sec}
              busy={busy === r.id} onPlay={() => setPlaying({ r, path: r.wide_path, poster: r.wide_poster_path })} onFile={(f) => setVersion(r, 'wide', f)} onPoster={(f) => setCover(r, 'wide', f)} />
            <Slot label={isVid ? 'Tall (9:16)' : 'Tall picture'} width={106} ratio="9/16" kind={r.kind} bucket={r.bucket} path={r.tall_path} poster={r.tall_poster_path}
              busy={busy === r.id} onPlay={() => setPlaying({ r, path: r.tall_path, poster: r.tall_poster_path, tall: true })} onFile={(f) => setVersion(r, 'tall', f)} onPoster={(f) => setCover(r, 'tall', f)} />
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <Field label="Title" value={r.title} onSave={(v) => v.trim() && patch(r, { title: v.trim() })} />
              <Field label="What it shows (Quincy writes captions from this)" value={r.blurb || ''} onSave={(v) => patch(r, { blurb: v.trim() || null })} multiline />
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                <button type="button" className={'ml-btn ml-sm' + (r.use_in_autopilot ? ' ml-on' : '')} onClick={() => patch(r, { use_in_autopilot: !r.use_in_autopilot })}>
                  {r.use_in_autopilot ? '● Use in Autopilot' : '○ Not in Autopilot'}
                </button>
                {isJourney && isVid && (
                  <button type="button" className={'ml-btn ml-sm' + (r.show_on_website ? ' ml-on' : '')}
                    onClick={() => patch(r, r.show_on_website ? { show_on_website: false } : { show_on_website: true, website_order: (webList.length ? Math.max(...webList.map((x) => x.website_order || 0)) : 0) + 10 })}>
                    {r.show_on_website ? '● On website' : '○ Not on website'}
                  </button>
                )}
                <button type="button" className="ml-btn ml-sm" onClick={() => remove(r)} style={{ color: '#B91C1C' }}>Delete</button>
                {busy === r.id && <span style={{ fontWeight: 700, color: '#215F9A', fontSize: 13 }}>Uploading… keep this page open.</span>}
              </div>
              <div className="ml-meta">{isVid ? 'Video' : 'Picture'} · posted {r.times_posted || 0} time{r.times_posted === 1 ? '' : 's'} · last posted {ago(r.last_posted_at)}</div>
            </div>
          </div>
        )
      })}

      {playing && (
        <div onClick={() => setPlaying(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: playing.tall ? 'min(420px,100%)' : 'min(960px,100%)' }}>
            {playing.r.kind === 'video'
              ? <video src={pub(playing.r.bucket, playing.path)} poster={pub(playing.r.bucket, playing.poster)} controls autoPlay playsInline style={{ width: '100%', maxHeight: '80vh', borderRadius: 12, background: '#000', display: 'block' }} />
              : <img src={pub(playing.r.bucket, playing.path)} alt="" style={{ width: '100%', maxHeight: '80vh', objectFit: 'contain', borderRadius: 12, background: '#000', display: 'block' }} />}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, color: '#fff', gap: 10 }}>
              <b>{playing.r.title}</b>
              <button type="button" className="ml-btn" onClick={() => setPlaying(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
function sorter(a, b) {
  const ao = a.website_order ?? 1e9, bo = b.website_order ?? 1e9
  return ao - bo || new Date(b.created_at) - new Date(a.created_at)
}

function Slot({ label, width, ratio, kind, bucket, path, poster, dur, busy, onPlay, onFile, onPoster }) {
  const fileRef = useRef(null), picRef = useRef(null)
  const cover = kind === 'video' ? poster : path
  return (
    <div style={{ width, flex: '0 0 auto' }}>
      <span className="ml-lab">{label}</span>
      {path ? (
        <button type="button" className="ml-thumb" onClick={onPlay} title={kind === 'video' ? 'Play' : 'View'} style={{ width, aspectRatio: ratio }}>
          {cover && <img src={pub(bucket, cover)} alt="" />}
          {kind === 'video' && <span className="pl">▶</span>}
          {dur ? <span className="ln">{len(dur)}</span> : null}
        </button>
      ) : (
        <button type="button" className="ml-empty" disabled={busy} onClick={() => fileRef.current?.click()} style={{ width, aspectRatio: ratio, cursor: 'pointer' }}>
          + Add {ratio === '9/16' ? 'tall' : 'wide'}
        </button>
      )}
      <input ref={fileRef} type="file" accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp'} style={{ display: 'none' }}
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={picRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { onPoster?.(e.target.files?.[0]); e.target.value = '' }} />
      {path && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
          <button type="button" className="ml-btn ml-sm" disabled={busy} onClick={() => fileRef.current?.click()}>Replace</button>
          {kind === 'video' && <button type="button" className="ml-btn ml-sm" disabled={busy} onClick={() => picRef.current?.click()}>Cover picture</button>}
        </div>
      )}
    </div>
  )
}

function Field({ label, value, onSave, multiline }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const dirty = v !== value
  const props = {
    value: v, onChange: (e) => setV(e.target.value),
    onBlur: () => dirty && onSave(v),
    onKeyDown: (e) => { if (e.key === 'Enter' && !multiline) e.currentTarget.blur() },
    style: { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, fontFamily: 'inherit', boxSizing: 'border-box', resize: 'vertical' },
  }
  return (
    <label style={{ display: 'block', marginBottom: 8 }}>
      <span className="ml-lab">{label}{dirty ? ' · saves when you click away' : ''}</span>
      {multiline ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
    </label>
  )
}

// Add one video (wide and/or tall file) or several pictures at once.
function AddMedia({ orgId, isJourney, upload, firstOrder, onClose, onAdded }) {
  const [kind, setKind] = useState('video')
  const [wide, setWide] = useState(null)
  const [tall, setTall] = useState(null)
  const [pics, setPics] = useState([])     // [{file, info}]
  const [title, setTitle] = useState('')
  const [blurb, setBlurb] = useState('')
  const [onWeb, setOnWeb] = useState(isJourney)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const inputRef = useRef(null)

  async function pick(files) {
    setErr('')
    const list = [...(files || [])]
    if (!list.length) return
    setBusy('Reading…')
    if (kind === 'video') {
      for (const f of list.slice(0, 2)) {
        const info = await inspectVideo(f)
        const item = { file: f, info, preview: info.poster ? URL.createObjectURL(info.poster) : '' }
        if (info.h > info.w) setTall(item); else setWide(item)
        if (!title) setTitle(titleFromFile(f.name))
      }
    } else {
      const add = []
      for (const f of list.slice(0, 20)) add.push({ file: f, info: await inspectImage(f), title: titleFromFile(f.name) })
      setPics((p) => [...p, ...add].slice(0, 20))
    }
    setBusy('')
  }
  async function save() {
    setErr('')
    try {
      if (kind === 'video') {
        if ((!wide && !tall) || !title.trim()) return
        const row = { org_id: orgId, kind: 'video', title: title.trim(), blurb: blurb.trim() || null, bucket: BUCKET, active: true, use_in_autopilot: true,
          show_on_website: isJourney && onWeb, website_order: isJourney && onWeb ? firstOrder : null, duration_sec: (wide || tall).info.duration || null }
        for (const [item, slot] of [[wide, 'wide'], [tall, 'tall']]) {
          if (!item) continue
          setBusy(`Uploading the ${slot} version (${MB(item.file.size)})… keep this page open.`)
          row[`${slot}_path`] = await upload(item.file, slot)
          if (item.info.poster) row[`${slot}_poster_path`] = await upload(new File([item.info.poster], 'poster.jpg', { type: 'image/jpeg' }), 'posters')
        }
        setBusy('Saving…')
        const { error } = await supabase.from('marketing_media').insert(row)
        if (error) throw new Error(error.message)
      } else {
        if (!pics.length) return
        const rows = []
        for (let i = 0; i < pics.length; i++) {
          const p = pics[i]
          setBusy(`Uploading picture ${i + 1} of ${pics.length}…`)
          const tallPic = p.info.h > p.info.w
          const path = await upload(p.file, tallPic ? 'tall' : 'wide')
          rows.push({ org_id: orgId, kind: 'image', title: (p.title || 'Picture').trim(), blurb: blurb.trim() || null, bucket: BUCKET, active: true, use_in_autopilot: true,
            [tallPic ? 'tall_path' : 'wide_path']: path })
        }
        setBusy('Saving…')
        const { error } = await supabase.from('marketing_media').insert(rows)
        if (error) throw new Error(error.message)
      }
      setBusy(''); onAdded()
    } catch (e) { setBusy(''); setErr('Upload failed: ' + e.message) }
  }
  const box = (item, ratio, w, label) => (
    <div style={{ width: w }}>
      <span className="ml-lab">{label}</span>
      <div style={{ width: w, aspectRatio: ratio, borderRadius: 10, overflow: 'hidden', background: '#0C2A47', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9fb3c8', fontSize: 12, textAlign: 'center' }}>
        {item?.preview ? <img src={item.preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : item ? 'Ready' : 'Not added'}
      </div>
      {item && <div style={{ fontSize: 11.5, marginTop: 4, wordBreak: 'break-all' }}>{item.file.name} · {MB(item.file.size)}{item.info.duration ? ' · ' + len(item.info.duration) : ''}</div>}
      {item && <button type="button" className="ml-btn ml-sm" style={{ marginTop: 4 }} onClick={() => (ratio === '9/16' ? setTall(null) : setWide(null))}>Remove</button>}
    </div>
  )
  const inp = { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, fontFamily: 'inherit', boxSizing: 'border-box' }

  return (
    <div className="ml-card" style={{ border: '2px solid #215F9A', display: 'block', padding: 18 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
        <b style={{ fontSize: 16 }}>Add</b>
        <div className="ml-tabs">
          <button type="button" className={'ml-tab' + (kind === 'video' ? ' on' : '')} disabled={!!busy} onClick={() => { setKind('video'); setPics([]) }}>A video</button>
          <button type="button" className={'ml-tab' + (kind === 'image' ? ' on' : '')} disabled={!!busy} onClick={() => { setKind('image'); setWide(null); setTall(null) }}>Pictures</button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        {kind === 'video' ? <>{box(wide, '16/9', 220, 'Wide (16:9)')}{box(tall, '9/16', 112, 'Tall (9:16)')}</> : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', maxWidth: 360 }}>
            {pics.length ? pics.map((p, i) => (
              <div key={i} style={{ width: 80 }}>
                <img src={p.info.preview} alt="" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                <button type="button" className="ml-btn ml-sm" style={{ marginTop: 3, padding: '2px 6px' }} onClick={() => setPics((ps) => ps.filter((_, k) => k !== i))}>Remove</button>
              </div>
            )) : <div className="ml-empty" style={{ width: 180, height: 110 }}>No pictures yet</div>}
          </div>
        )}
        <div style={{ flex: '1 1 300px' }}>
          <button type="button" className="ml-btn ml-primary" onClick={() => inputRef.current?.click()} disabled={!!busy}>1. Choose {kind === 'video' ? 'the video file(s)' : 'pictures'}</button>
          <input ref={inputRef} type="file" multiple accept={kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp'} style={{ display: 'none' }}
            onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 6 }}>
            {kind === 'video' ? <>Pick the wide file, the tall file, or both (hold <b>Ctrl</b> and click both). Each goes in the right box by its shape.</> : <>Pick up to 20 pictures at once (hold <b>Ctrl</b>). Each becomes its own item.</>}
          </div>
          {kind === 'video' && (
            <label style={{ display: 'block', marginTop: 12 }}>
              <span className="ml-lab">2. Title</span>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={90} style={inp} />
            </label>
          )}
          <label style={{ display: 'block', marginTop: 10 }}>
            <span className="ml-lab">{kind === 'video' ? '3.' : '2.'} What it shows (optional, helps Quincy write captions)</span>
            <textarea rows={2} value={blurb} onChange={(e) => setBlurb(e.target.value)} maxLength={300} style={inp} />
          </label>
          {isJourney && kind === 'video' && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10, fontSize: 14 }}>
              <input type="checkbox" checked={onWeb} onChange={(e) => setOnWeb(e.target.checked)} /> Also show it on journey-hvac.com (first in the row)
            </label>
          )}
          {err && <p style={{ color: '#B45309', fontSize: 13.5 }}>{err}</p>}
          {busy && <p style={{ fontWeight: 700, color: '#215F9A', fontSize: 14 }}>{busy}</p>}
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button type="button" className="ml-btn ml-primary" disabled={!!busy || (kind === 'video' ? ((!wide && !tall) || !title.trim()) : !pics.length)} onClick={save}>Save to the library</button>
            <button type="button" className="ml-btn" disabled={!!busy} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  )
}
