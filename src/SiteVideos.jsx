import { useEffect, useRef, useState } from 'react'
import { supabase } from './utils/supabase'

// Website Videos (Journey Platform, super admin only). The videos on journey-hvac.com: the carousel on the
// home page and the Videos page (/watch) both show the videos switched ON here, in this order. Changes show
// on the website as soon as they're saved. Each video can have two versions: a Computer version (16:9,
// played in place on computers) and a Phone version (9:16, played full screen on phones, swipe for the next).
// If only one version exists, it's used everywhere. Files live in the public "site-videos" storage bucket;
// the list lives in public.site_videos (anyone can read the ON videos; only super admins can change anything).
const CSS = `
.sv-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid var(--border,#d0d7e0);background:#fff;color:#1E2A36;font:inherit;font-size:14px;font-weight:700;cursor:pointer;line-height:1.2}
.sv-btn:hover:not(:disabled){border-color:#215F9A;color:#215F9A}
.sv-btn:disabled{opacity:.45;cursor:default}
.sv-btn.sv-primary{background:#215F9A;border-color:#215F9A;color:#fff}
.sv-btn.sv-primary:hover:not(:disabled){background:#1A4D7E;color:#fff}
.sv-sm{padding:5px 10px;font-size:12.5px}
.sv-lab{display:block;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:var(--mist);margin-bottom:4px}
.sv-thumb{position:relative;border:0;padding:0;border-radius:10px;overflow:hidden;background:#0C2A47;cursor:pointer;display:block}
.sv-thumb img{width:100%;height:100%;object-fit:cover;display:block}
.sv-thumb .pl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px;text-shadow:0 2px 8px rgba(0,0,0,.6)}
.sv-thumb .ln{position:absolute;right:5px;bottom:5px;background:rgba(0,0,0,.75);color:#fff;font-size:11.5px;font-weight:700;padding:2px 6px;border-radius:5px}
.sv-empty{display:flex;align-items:center;justify-content:center;text-align:center;border:2px dashed var(--border,#d0d7e0);border-radius:10px;color:var(--mist);font-size:12.5px;padding:8px;background:#fff;box-sizing:border-box}
`
const BUCKET = 'site-videos'
const pub = (p) => (p ? supabase.storage.from(BUCKET).getPublicUrl(p).data.publicUrl : '')
const len = (s) => (s ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : '')
const MB = (b) => (b / 1048576).toFixed(1) + ' MB'
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
const titleFromFile = (n) => n.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(16x9|9x16|final)\b/gi, '').replace(/\s+/g, ' ').trim()

// Read the video's length and grab a still from it to use as the cover picture.
function inspect(file) {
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
      } catch (e) { finish({ duration: Math.round(v.duration || 0), poster: null }) }
    }
    v.onerror = () => finish({ duration: 0, poster: null })
    setTimeout(() => finish({ duration: Math.round(v.duration || 0), poster: null }), 15000)
  })
}

export default function SiteVideos({ profile }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [adding, setAdding] = useState(false)
  const [playing, setPlaying] = useState(null)   // { path, poster, title, tall }
  const [busy, setBusy] = useState('')            // row id being uploaded to

  useEffect(() => { load() }, [])
  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('site_videos').select('*').order('sort_order').order('created_at')
    if (error) setErr(error.message); else { setErr(''); setRows(data || []) }
    setLoading(false)
  }
  async function patch(r, fields) {
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, ...fields } : x)))
    const { error } = await supabase.from('site_videos').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', r.id)
    if (error) { setErr(error.message); load() }
    return !error
  }
  async function move(i, dir) {
    const j = i + dir; if (j < 0 || j >= rows.length) return
    const next = rows.slice(); const [it] = next.splice(i, 1); next.splice(j, 0, it)
    setRows(next)
    const ups = next.map((r, k) => ({ id: r.id, sort_order: (k + 1) * 10 })).filter((u, k) => next[k].sort_order !== u.sort_order)
    for (const u of ups) {
      const { error } = await supabase.from('site_videos').update({ sort_order: u.sort_order }).eq('id', u.id)
      if (error) { setErr(error.message); break }
    }
    setRows(next.map((r, k) => ({ ...r, sort_order: (k + 1) * 10 })))
  }
  async function remove(r) {
    if (!window.confirm(`Delete "${r.title}" from the website?\n\nThis removes its video files from Journey for good. Your copies on your computer and on YouTube are not affected.\n\nTo hide it for now instead, switch it OFF.`)) return
    const { error } = await supabase.from('site_videos').delete().eq('id', r.id)
    if (error) { setErr(error.message); return }
    const files = [r.video_path, r.poster_path, r.vertical_path, r.vertical_poster_path].filter(Boolean)
    if (files.length) await supabase.storage.from(BUCKET).remove(files)
    setRows((rs) => rs.filter((x) => x.id !== r.id))
  }
  // Put a file into the Computer ('wide') or Phone ('tall') slot of a row, replacing what was there.
  async function setVersion(r, slot, file) {
    if (!file) return
    setErr(''); setBusy(r.id)
    const info = await inspect(file)
    const isTall = info.h > info.w
    if (info.w && info.h && isTall !== (slot === 'tall')) {
      const ok = window.confirm(slot === 'tall'
        ? 'This file is widescreen, not vertical. The Phone version should be the vertical (9:16) video.\n\nUse it anyway?'
        : 'This file is vertical, not widescreen. The Computer version should be the widescreen (16:9) video.\n\nUse it anyway?')
      if (!ok) { setBusy(''); return }
    }
    const id = uid(), ext = (file.name.split('.').pop() || 'mp4').toLowerCase()
    const vPath = `${slot === 'tall' ? 'p' : 'v'}/${id}.${ext}`
    const up = await supabase.storage.from(BUCKET).upload(vPath, file, { contentType: file.type || 'video/mp4', cacheControl: '31536000' })
    if (up.error) { setBusy(''); setErr('Upload failed: ' + up.error.message); return }
    let pPath = null
    if (info.poster) {
      pPath = `posters/${id}.jpg`
      const pu = await supabase.storage.from(BUCKET).upload(pPath, info.poster, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (pu.error) pPath = null
    }
    const fields = slot === 'tall'
      ? { vertical_path: vPath, ...(pPath ? { vertical_poster_path: pPath } : {}) }
      : { video_path: vPath, ...(pPath ? { poster_path: pPath } : {}) }
    if (!r.duration_sec && info.duration) fields.duration_sec = info.duration
    const old = slot === 'tall' ? [r.vertical_path, pPath ? r.vertical_poster_path : null] : [r.video_path, pPath ? r.poster_path : null]
    const ok = await patch(r, fields)
    setBusy('')
    if (ok) { const gone = old.filter(Boolean); if (gone.length) supabase.storage.from(BUCKET).remove(gone) }
    else supabase.storage.from(BUCKET).remove([vPath, pPath].filter(Boolean))
  }
  async function dropVersion(r, slot) {
    const other = slot === 'tall' ? r.video_path : r.vertical_path
    if (!other) { window.alert('A video needs at least one version. Add the other version first, or delete the whole video.'); return }
    if (!window.confirm(slot === 'tall'
      ? 'Remove the Phone version? Phones will play the Computer version instead.'
      : 'Remove the Computer version? Computers will play the Phone version instead (with black bars at the sides).')) return
    const fields = slot === 'tall' ? { vertical_path: null, vertical_poster_path: null } : { video_path: null, poster_path: null }
    const gone = slot === 'tall' ? [r.vertical_path, r.vertical_poster_path] : [r.video_path, r.poster_path]
    if (await patch(r, fields)) supabase.storage.from(BUCKET).remove(gone.filter(Boolean))
  }
  async function replacePoster(r, slot, file) {
    if (!file) return
    const path = `posters/${uid()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg', cacheControl: '31536000' })
    if (error) { setErr(error.message); return }
    const key = slot === 'tall' ? 'vertical_poster_path' : 'poster_path'
    const old = r[key]
    if (await patch(r, { [key]: path }) && old) supabase.storage.from(BUCKET).remove([old])
  }

  if (profile?.role !== 'super_admin') return <div><div className="page-title">Website Videos</div><p>This page is for Journey Platform only.</p></div>

  const onCount = rows.filter((r) => r.is_active).length
  const phoneCount = rows.filter((r) => r.is_active && r.vertical_path).length
  return (
    <div style={{ maxWidth: 1060 }}>
      <style>{CSS}</style>
      <div className="page-title">Website Videos</div>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 0, lineHeight: 1.5 }}>
        The videos on journey-hvac.com: the moving row on the home page and the Videos page. Visitors see the videos switched <b>ON</b>, in this order, as soon as you save.
        Each video can have two versions: the <b>Computer version</b> (widescreen 16:9) plays on computers, and the <b>Phone version</b> (vertical 9:16) plays full screen on phones, where visitors swipe up for the next video.
        If a video has only one version, it's used everywhere. <a href="https://journey-hvac.com/watch" target="_blank" rel="noreferrer">See the Videos page ↗</a>
      </p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', margin: '14px 0 18px' }}>
        <button type="button" className="sv-btn sv-primary" onClick={() => setAdding(true)}>+ Add a video</button>
        <span style={{ fontSize: 14 }}><b>{onCount}</b> showing on the website · <b>{phoneCount}</b> with a Phone version{rows.length - onCount ? ` · ${rows.length - onCount} switched off` : ''}</span>
      </div>

      {adding && <AddVideo onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} firstOrder={rows.length ? Math.min(...rows.map((r) => r.sort_order)) - 10 : 10} />}

      {err && <p style={{ color: '#B91C1C' }}>{err}</p>}
      {loading ? <p>Loading…</p> : !rows.length ? <p style={{ color: 'var(--mist)' }}>No videos yet. Click "Add a video".</p> : rows.map((r, i) => (
        <div key={r.id} className="section-card" style={{ display: 'flex', gap: 16, padding: 14, marginBottom: 12, alignItems: 'flex-start', flexWrap: 'wrap', opacity: r.is_active ? 1 : 0.6 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', paddingTop: 18 }}>
            <button type="button" className="sv-btn sv-sm" title="Move up" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
            <span style={{ fontWeight: 800, fontSize: 14 }}>{i + 1}</span>
            <button type="button" className="sv-btn sv-sm" title="Move down" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>▼</button>
          </div>

          <Slot label="Computer version (16:9)" width={200} ratio="16/9" path={r.video_path} poster={r.poster_path} dur={r.duration_sec}
            busy={busy === r.id} onPlay={() => setPlaying({ path: r.video_path, poster: r.poster_path, title: r.title })}
            onFile={(f) => setVersion(r, 'wide', f)} onPoster={(f) => replacePoster(r, 'wide', f)} onRemove={() => dropVersion(r, 'wide')} />
          <Slot label="Phone version (9:16)" width={112} ratio="9/16" path={r.vertical_path} poster={r.vertical_poster_path}
            busy={busy === r.id} onPlay={() => setPlaying({ path: r.vertical_path, poster: r.vertical_poster_path, title: r.title, tall: true })}
            onFile={(f) => setVersion(r, 'tall', f)} onPoster={(f) => replacePoster(r, 'tall', f)} onRemove={() => dropVersion(r, 'tall')} />

          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <Field label="Title on the card" value={r.title} onSave={(v) => v.trim() && patch(r, { title: v.trim() })} />
            <Field label="One line under the video" value={r.blurb || ''} onSave={(v) => patch(r, { blurb: v.trim() || null })} multiline />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" className={r.is_active ? 'sv-btn sv-primary' : 'sv-btn'} onClick={() => patch(r, { is_active: !r.is_active })} style={{ minWidth: 150 }}>
                {r.is_active ? '● ON: showing' : '○ OFF: hidden'}
              </button>
              <button type="button" className="sv-btn" onClick={() => remove(r)} style={{ color: '#B91C1C' }}>Delete</button>
              {busy === r.id && <span style={{ fontWeight: 700, color: '#215F9A', fontSize: 13.5 }}>Uploading… keep this page open.</span>}
            </div>
          </div>
        </div>
      ))}

      {playing && (
        <div onClick={() => setPlaying(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: playing.tall ? 'min(420px,100%)' : 'min(960px,100%)' }}>
            <video src={pub(playing.path)} poster={pub(playing.poster)} controls autoPlay playsInline style={{ width: '100%', maxHeight: '80vh', borderRadius: 12, background: '#000', display: 'block' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, color: '#fff', gap: 10 }}>
              <b>{playing.title}</b>
              <button type="button" className="sv-btn" onClick={() => setPlaying(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// One version slot (Computer or Phone) on a video's row.
function Slot({ label, width, ratio, path, poster, dur, busy, onPlay, onFile, onPoster, onRemove }) {
  const fileRef = useRef(null), picRef = useRef(null)
  return (
    <div style={{ width, flex: '0 0 auto' }}>
      <span className="sv-lab">{label}</span>
      {path ? (
        <button type="button" className="sv-thumb" onClick={onPlay} title="Play" style={{ width, aspectRatio: ratio }}>
          {poster && <img src={pub(poster)} alt="" />}
          <span className="pl">▶</span>
          {dur ? <span className="ln">{len(dur)}</span> : null}
        </button>
      ) : (
        <button type="button" className="sv-empty" disabled={busy} onClick={() => fileRef.current?.click()} style={{ width, aspectRatio: ratio, cursor: 'pointer' }}>
          + Add {ratio === '9/16' ? 'phone' : 'computer'} version
        </button>
      )}
      <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/webm" style={{ display: 'none' }} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
      <input ref={picRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { onPoster(e.target.files?.[0]); e.target.value = '' }} />
      {path && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
          <button type="button" className="sv-btn sv-sm" disabled={busy} onClick={() => fileRef.current?.click()}>Replace video</button>
          <button type="button" className="sv-btn sv-sm" disabled={busy} onClick={() => picRef.current?.click()}>Cover picture</button>
          <button type="button" className="sv-btn sv-sm" disabled={busy} onClick={onRemove} style={{ color: '#B91C1C' }}>Remove</button>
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
      <span className="sv-lab">{label}{dirty ? ' · saves when you click away' : ''}</span>
      {multiline ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
    </label>
  )
}

// New video: pick one or both versions. Each file goes to the right slot by its shape.
function AddVideo({ onClose, onAdded, firstOrder }) {
  const [wide, setWide] = useState(null)   // { file, info, preview }
  const [tall, setTall] = useState(null)
  const [title, setTitle] = useState('')
  const [blurb, setBlurb] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const inputRef = useRef(null)

  async function pick(files) {
    setErr(''); setNote('')
    const list = [...(files || [])].slice(0, 2)
    if (!list.length) return
    setBusy('Reading the video…')
    for (const f of list) {
      const info = await inspect(f)
      const item = { file: f, info, preview: info.poster ? URL.createObjectURL(info.poster) : '' }
      if (info.h > info.w) setTall(item); else setWide(item)
      if (!title) setTitle(titleFromFile(f.name).replace(/\bvertical\b/i, '').trim())
    }
    setBusy('')
    setNote(list.length === 1 ? 'Got it. You can add the other version too (hold Ctrl to pick both files at once), or add it later.' : '')
  }
  async function up(item, folder) {
    const id = uid(), ext = (item.file.name.split('.').pop() || 'mp4').toLowerCase()
    const vPath = `${folder}/${id}.${ext}`
    const r = await supabase.storage.from(BUCKET).upload(vPath, item.file, { contentType: item.file.type || 'video/mp4', cacheControl: '31536000' })
    if (r.error) throw new Error(r.error.message)
    let pPath = null
    if (item.info.poster) {
      pPath = `posters/${id}.jpg`
      const pu = await supabase.storage.from(BUCKET).upload(pPath, item.info.poster, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (pu.error) pPath = null
    }
    return { vPath, pPath }
  }
  async function save() {
    if ((!wide && !tall) || !title.trim()) return
    setErr('')
    const made = []
    try {
      let w = null, t = null
      if (wide) { setBusy(`Uploading the Computer version (${MB(wide.file.size)})… keep this page open.`); w = await up(wide, 'v'); made.push(w.vPath, w.pPath) }
      if (tall) { setBusy(`Uploading the Phone version (${MB(tall.file.size)})… keep this page open.`); t = await up(tall, 'p'); made.push(t.vPath, t.pPath) }
      setBusy('Saving…')
      const { error } = await supabase.from('site_videos').insert({
        title: title.trim(), blurb: blurb.trim() || null,
        video_path: w?.vPath || null, poster_path: w?.pPath || null,
        vertical_path: t?.vPath || null, vertical_poster_path: t?.pPath || null,
        duration_sec: (wide || tall).info.duration || null, sort_order: firstOrder, is_active: true,
      })
      if (error) throw new Error(error.message)
      setBusy(''); onAdded()
    } catch (e) {
      setBusy(''); setErr('Upload failed: ' + e.message)
      const gone = made.filter(Boolean); if (gone.length) supabase.storage.from(BUCKET).remove(gone)
    }
  }
  const box = (item, ratio, w, label) => (
    <div style={{ width: w }}>
      <span className="sv-lab">{label}</span>
      <div style={{ width: w, aspectRatio: ratio, borderRadius: 10, overflow: 'hidden', background: '#0C2A47', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9fb3c8', fontSize: 12, textAlign: 'center', padding: item ? 0 : 6, boxSizing: 'border-box' }}>
        {item?.preview ? <img src={item.preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : item ? 'Ready' : 'Not added'}
      </div>
      {item && <div style={{ fontSize: 11.5, marginTop: 4, wordBreak: 'break-all' }}>{item.file.name} · {MB(item.file.size)}{item.info.duration ? ' · ' + len(item.info.duration) : ''}</div>}
      {item && <button type="button" className="sv-btn sv-sm" style={{ marginTop: 4 }} onClick={() => (ratio === '9/16' ? setTall(null) : setWide(null))}>Remove</button>}
    </div>
  )

  return (
    <div className="section-card" style={{ padding: 18, marginBottom: 18, border: '2px solid #215F9A' }}>
      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>Add a video</div>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        {box(wide, '16/9', 220, 'Computer version (16:9)')}
        {box(tall, '9/16', 112, 'Phone version (9:16)')}
        <div style={{ flex: '1 1 300px' }}>
          <button type="button" className="sv-btn sv-primary" onClick={() => inputRef.current?.click()} disabled={!!busy}>1. Choose the video file(s)</button>
          <input ref={inputRef} type="file" multiple accept="video/mp4,video/quicktime,video/webm" style={{ display: 'none' }} onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 6 }}>Pick the widescreen file, the vertical file, or both (hold <b>Ctrl</b> and click both). Each one goes in the right box by itself.</div>
          {note && <div style={{ fontSize: 13, marginTop: 6, color: '#215F9A' }}>{note}</div>}
          <label style={{ display: 'block', marginTop: 12 }}>
            <span className="sv-lab">2. Title on the card</span>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={70} placeholder="Short, like: Clara, the AI receptionist" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, boxSizing: 'border-box' }} />
          </label>
          <label style={{ display: 'block', marginTop: 10 }}>
            <span className="sv-lab">3. One line under the video (optional)</span>
            <textarea rows={2} value={blurb} onChange={(e) => setBlurb(e.target.value)} maxLength={160} placeholder="What a contractor gets out of watching it" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </label>
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 6 }}>New videos go first in the list and show on the website right away. Move them with ▲ ▼ afterward. A still from each video is used as its cover picture; you can change it later.</div>
          {err && <p style={{ color: '#B45309', fontSize: 13.5 }}>{err}</p>}
          {busy && <p style={{ fontWeight: 700, color: '#215F9A', fontSize: 14 }}>{busy}</p>}
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button type="button" className="sv-btn sv-primary" disabled={(!wide && !tall) || !title.trim() || !!busy} onClick={save}>4. Save to the website</button>
            <button type="button" className="sv-btn" disabled={!!busy} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  )
}
