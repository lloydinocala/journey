import { useEffect, useRef, useState } from 'react'
import { supabase } from './utils/supabase'

// Website Videos (Journey Platform, super admin only). The videos on journey-hvac.com: the carousel on the
// home page and the Videos page (/watch) both show the videos switched ON here, in this order. Changes show
// on the website as soon as they're saved. Files live in the public "site-videos" storage bucket; the list
// lives in public.site_videos (anyone can read the ON videos; only super admins can change anything).
const CSS = `
.sv-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:8px;border:1px solid var(--border,#d0d7e0);background:#fff;color:#1E2A36;font:inherit;font-size:14px;font-weight:700;cursor:pointer;line-height:1.2}
.sv-btn:hover:not(:disabled){border-color:#215F9A;color:#215F9A}
.sv-btn:disabled{opacity:.45;cursor:default}
.sv-btn.sv-primary{background:#215F9A;border-color:#215F9A;color:#fff}
.sv-btn.sv-primary:hover:not(:disabled){background:#1A4D7E;color:#fff}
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
        const w = 1280, h = Math.round(w * (v.videoHeight / v.videoWidth || 9 / 16))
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
  const [playing, setPlaying] = useState(null)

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
  }
  async function move(i, dir) {
    const j = i + dir; if (j < 0 || j >= rows.length) return
    const next = rows.slice(); const [it] = next.splice(i, 1); next.splice(j, 0, it)
    setRows(next)
    // renumber everything 10, 20, 30… so the order is always clean
    const ups = next.map((r, k) => ({ id: r.id, sort_order: (k + 1) * 10 })).filter((u, k) => next[k].sort_order !== u.sort_order)
    for (const u of ups) {
      const { error } = await supabase.from('site_videos').update({ sort_order: u.sort_order }).eq('id', u.id)
      if (error) { setErr(error.message); break }
    }
    setRows(next.map((r, k) => ({ ...r, sort_order: (k + 1) * 10 })))
  }
  async function remove(r) {
    if (!window.confirm(`Delete "${r.title}" from the website?\n\nThis removes the video file from Journey for good. Your copy on your computer and on YouTube are not affected.\n\nTo hide it for now instead, switch it OFF.`)) return
    const { error } = await supabase.from('site_videos').delete().eq('id', r.id)
    if (error) { setErr(error.message); return }
    const files = [r.video_path, r.poster_path].filter(Boolean)
    if (files.length) await supabase.storage.from(BUCKET).remove(files)
    setRows((rs) => rs.filter((x) => x.id !== r.id))
  }
  async function replacePoster(r, file) {
    if (!file) return
    const path = `posters/${uid()}.${(file.name.split('.').pop() || 'jpg').toLowerCase()}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg', cacheControl: '31536000' })
    if (error) { setErr(error.message); return }
    const old = r.poster_path
    await patch(r, { poster_path: path })
    if (old) supabase.storage.from(BUCKET).remove([old])
  }

  if (profile?.role !== 'super_admin') return <div><div className="page-title">Website Videos</div><p>This page is for Journey Platform only.</p></div>

  const onCount = rows.filter((r) => r.is_active).length
  return (
    <div style={{ maxWidth: 1000 }}>
      <style>{CSS}</style>
      <div className="page-title">Website Videos</div>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 0, lineHeight: 1.5 }}>
        The videos on journey-hvac.com: the moving row on the home page and the Videos page. Visitors see the videos switched <b>ON</b>, in this order, as soon as you save.
        Use widescreen (16:9) videos. <a href="https://journey-hvac.com/watch" target="_blank" rel="noreferrer">See the Videos page ↗</a>
      </p>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', margin: '14px 0 18px' }}>
        <button type="button" className="sv-btn sv-primary" onClick={() => setAdding(true)}>+ Add a video</button>
        <span style={{ fontSize: 14 }}><b>{onCount}</b> showing on the website{rows.length - onCount ? ` · ${rows.length - onCount} switched off` : ''}</span>
      </div>

      {adding && <AddVideo onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} firstOrder={rows.length ? Math.min(...rows.map((r) => r.sort_order)) - 10 : 10} />}

      {err && <p style={{ color: '#B91C1C' }}>{err}</p>}
      {loading ? <p>Loading…</p> : !rows.length ? <p style={{ color: 'var(--mist)' }}>No videos yet. Click "Add a video".</p> : rows.map((r, i) => (
        <div key={r.id} className="section-card" style={{ display: 'flex', gap: 16, padding: 14, marginBottom: 12, alignItems: 'flex-start', flexWrap: 'wrap', opacity: r.is_active ? 1 : 0.6 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', paddingTop: 4 }}>
            <button type="button" className="sv-btn" title="Move up" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} style={{ padding: '4px 10px' }}>▲</button>
            <span style={{ fontWeight: 800, fontSize: 14 }}>{i + 1}</span>
            <button type="button" className="sv-btn" title="Move down" aria-label="Move down" disabled={i === rows.length - 1} onClick={() => move(i, 1)} style={{ padding: '4px 10px' }}>▼</button>
          </div>
          <button type="button" onClick={() => setPlaying(r)} title="Play" style={{ position: 'relative', width: 220, aspectRatio: '16/9', borderRadius: 10, overflow: 'hidden', border: 0, padding: 0, background: '#0C2A47', cursor: 'pointer', flex: '0 0 auto' }}>
            {r.poster_path && <img src={pub(r.poster_path)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 30, textShadow: '0 2px 8px rgba(0,0,0,.6)' }}>▶</span>
            {r.duration_sec ? <span style={{ position: 'absolute', right: 6, bottom: 6, background: 'rgba(0,0,0,.75)', color: '#fff', fontSize: 12, fontWeight: 700, padding: '2px 6px', borderRadius: 5 }}>{len(r.duration_sec)}</span> : null}
          </button>
          <div style={{ flex: '1 1 300px', minWidth: 0 }}>
            <Field label="Title on the card" value={r.title} onSave={(v) => v.trim() && patch(r, { title: v.trim() })} />
            <Field label="One line under the video" value={r.blurb || ''} onSave={(v) => patch(r, { blurb: v.trim() || null })} multiline />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
              <button type="button" className={r.is_active ? 'sv-btn sv-primary' : 'sv-btn'} onClick={() => patch(r, { is_active: !r.is_active })} style={{ minWidth: 150 }}>
                {r.is_active ? '● ON: showing' : '○ OFF: hidden'}
              </button>
              <label className="sv-btn" style={{ cursor: 'pointer' }}>
                Change cover picture
                <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => { replacePoster(r, e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <button type="button" className="sv-btn" onClick={() => remove(r)} style={{ color: '#B91C1C' }}>Delete</button>
            </div>
          </div>
        </div>
      ))}

      {playing && (
        <div onClick={() => setPlaying(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(960px,100%)' }}>
            <video src={pub(playing.video_path)} poster={pub(playing.poster_path)} controls autoPlay playsInline style={{ width: '100%', borderRadius: 12, background: '#000', display: 'block' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, color: '#fff' }}>
              <b>{playing.title}</b>
              <button type="button" className="sv-btn" onClick={() => setPlaying(null)}>Close</button>
            </div>
          </div>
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
      <span style={{ display: 'block', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: 'var(--mist)', marginBottom: 3 }}>{label}{dirty ? ' · saves when you click away' : ''}</span>
      {multiline ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
    </label>
  )
}

function AddVideo({ onClose, onAdded, firstOrder }) {
  const [file, setFile] = useState(null)
  const [info, setInfo] = useState(null)
  const [title, setTitle] = useState('')
  const [blurb, setBlurb] = useState('')
  const [cover, setCover] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState('')
  const inputRef = useRef(null)

  async function pick(f) {
    setErr(''); setFile(f); setInfo(null)
    if (!f) return
    if (!title) setTitle(titleFromFile(f.name))
    setBusy('Reading the video…')
    const i = await inspect(f)
    setInfo(i); setBusy('')
    if (i.poster) setPreview(URL.createObjectURL(i.poster))
    if (i.w && i.h && i.h > i.w) setErr('This video is vertical. The website shows videos widescreen, so a vertical one will have black bars at the sides. Use the 16:9 version if you have it.')
  }
  async function save() {
    if (!file || !title.trim()) return
    setErr('')
    const id = uid()
    const ext = (file.name.split('.').pop() || 'mp4').toLowerCase()
    const videoPath = `v/${id}.${ext}`
    setBusy(`Uploading ${MB(file.size)}… keep this page open.`)
    const up = await supabase.storage.from(BUCKET).upload(videoPath, file, { contentType: file.type || 'video/mp4', cacheControl: '31536000' })
    if (up.error) { setBusy(''); setErr('Upload failed: ' + up.error.message); return }
    let posterPath = null
    const posterFile = cover || info?.poster
    if (posterFile) {
      posterPath = `posters/${id}.jpg`
      setBusy('Saving the cover picture…')
      const pu = await supabase.storage.from(BUCKET).upload(posterPath, posterFile, { contentType: posterFile.type || 'image/jpeg', cacheControl: '31536000' })
      if (pu.error) posterPath = null
    }
    setBusy('Saving…')
    const { error } = await supabase.from('site_videos').insert({ title: title.trim(), blurb: blurb.trim() || null, video_path: videoPath, poster_path: posterPath, duration_sec: info?.duration || null, sort_order: firstOrder, is_active: true })
    if (error) { setBusy(''); setErr(error.message); supabase.storage.from(BUCKET).remove([videoPath, posterPath].filter(Boolean)); return }
    setBusy(''); onAdded()
  }

  return (
    <div className="section-card" style={{ padding: 18, marginBottom: 18, border: '2px solid #215F9A' }}>
      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>Add a video</div>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ width: 260 }}>
          <div style={{ width: '100%', aspectRatio: '16/9', borderRadius: 10, overflow: 'hidden', background: '#0C2A47', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9fb3c8', fontSize: 13 }}>
            {cover ? <img src={URL.createObjectURL(cover)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : preview ? <img src={preview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : 'Cover picture'}
          </div>
          <label className="sv-btn" style={{ marginTop: 8, display: 'inline-block', cursor: 'pointer', fontSize: 13 }}>
            Use my own cover picture
            <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={(e) => setCover(e.target.files?.[0] || null)} />
          </label>
          <div style={{ fontSize: 12, color: 'var(--mist)', marginTop: 4 }}>Otherwise a still from the video is used. Your YouTube thumbnail (1280×720) works well.</div>
        </div>
        <div style={{ flex: '1 1 320px' }}>
          <button type="button" className="sv-btn sv-primary" onClick={() => inputRef.current?.click()} disabled={!!busy}>{file ? 'Choose a different video' : '1. Choose the video file'}</button>
          <input ref={inputRef} type="file" accept="video/mp4,video/quicktime,video/webm" style={{ display: 'none' }} onChange={(e) => pick(e.target.files?.[0] || null)} />
          {file && <div style={{ fontSize: 13, marginTop: 6 }}>{file.name} · {MB(file.size)}{info?.duration ? ' · ' + len(info.duration) : ''}</div>}
          <label style={{ display: 'block', marginTop: 12 }}>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: 'var(--mist)', marginBottom: 3 }}>2. Title on the card</span>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={70} placeholder="Short, like: Clara, the AI receptionist" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, boxSizing: 'border-box' }} />
          </label>
          <label style={{ display: 'block', marginTop: 10 }}>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: 'var(--mist)', marginBottom: 3 }}>3. One line under the video (optional)</span>
            <textarea rows={2} value={blurb} onChange={(e) => setBlurb(e.target.value)} maxLength={160} placeholder="What a contractor gets out of watching it" style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 14.5, fontFamily: 'inherit', boxSizing: 'border-box' }} />
          </label>
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 6 }}>New videos go first in the list, and show on the website right away. Move them with ▲ ▼ afterward.</div>
          {err && <p style={{ color: '#B45309', fontSize: 13.5 }}>{err}</p>}
          {busy && <p style={{ fontWeight: 700, color: '#215F9A', fontSize: 14 }}>{busy}</p>}
          <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
            <button type="button" className="sv-btn sv-primary" disabled={!file || !title.trim() || !!busy} onClick={save}>4. Save to the website</button>
            <button type="button" className="sv-btn" disabled={!!busy} onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  )
}
