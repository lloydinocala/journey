import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './utils/supabase'
import { FACTS, resolve } from './utils/permitFormFacts'

// Fill a saved blank permit application (or NOC) inside Journey.
//  • Fillable PDF: every box on the form is listed; the ones Quincy matched arrive filled (light blue).
//  • Flat / scanned PDF: the pages show here, and Quincy's answers sit on the page where they'll print.
//    Drag an answer to move it, click an empty spot to add your own, × to remove.
// The first time a form is opened, Quincy sets it up (once) and the setup is kept on the form.
// Everything stays editable. Preview / Print show the real filled PDF; Save files it with the permit.
const NAVY = '#0F2A44', AGENT = '#CDEFFA'
const FACT_LABEL = Object.fromEntries(FACTS)
// PDF standard fonts only carry basic Western characters: swap the common fancy ones, drop the rest.
const pdfSafe = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
const prettyName = (name) => String(name).replace(/_\d+$/, '').replace(/^undefined$/i, 'Unnamed box')
const VIEW_W = 820 // on-screen page width for flat forms

async function loadPdfLib() { return import('pdf-lib') }
async function loadPdfJs() {
  const lib = await import('pdfjs-dist')
  if (!lib.GlobalWorkerOptions.workerSrc) {
    const w = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    lib.GlobalWorkerOptions.workerSrc = w.default
  }
  return lib
}
// A page picture with a labeled 50-px grid, so Quincy can say where to write.
async function gridPicture(page, width = 1000) {
  const base = page.getViewport({ scale: 1 })
  const vp = page.getViewport({ scale: width / base.width })
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height)
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
  await page.render({ canvasContext: ctx, viewport: vp }).promise
  ctx.strokeStyle = 'rgba(220,40,40,.28)'; ctx.fillStyle = 'rgba(200,30,30,.85)'; ctx.font = '10px sans-serif'; ctx.lineWidth = 1
  for (let x = 50; x < c.width; x += 50) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, c.height); ctx.stroke(); ctx.fillText(String(x), x + 2, 10) }
  for (let y = 50; y < c.height; y += 50) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(c.width, y + 0.5); ctx.stroke(); ctx.fillText(String(y), 2, y - 2) }
  return { img: c.toDataURL('image/png'), imgW: c.width, imgH: c.height, w: base.width, h: base.height }
}

async function quincySetup(body) {
  const { data, error } = await supabase.functions.invoke('permit-form-setup', { body })
  let msg = data?.error
  if (!msg && error) { try { msg = (await error.context.json())?.error } catch (_) { msg = error.message } }
  if (msg) throw new Error(msg)
  return data
}

export default function PermitFormFiller({ title, formUrl, map: mapIn, facts, setup, onMapSaved, onClose, onSave }) {
  const [bytes, setBytes] = useState(null)
  const [kind, setKind] = useState('')          // 'fields' | 'flat'
  const [fields, setFields] = useState([])      // fillable: [{ name, type, options }]
  const [map, setMap] = useState(mapIn || null)
  const [vals, setVals] = useState({})
  const [items, setItems] = useState([])        // flat: [{ id, page, x, y, size, label, template, text, check }]
  const [pages, setPages] = useState([])        // flat: [{ w, h, url }]
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [quincy, setQuincy] = useState('')      // Quincy status line
  const [preview, setPreview] = useState('')
  const [showOther, setShowOther] = useState(false)
  const drag = useRef(null)

  const isFlatMap = (m) => !!(m && m._flat && Array.isArray(m.items))

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const res = await fetch(formUrl)
        if (!res.ok) throw new Error('Couldn’t open the blank form.')
        const buf = new Uint8Array(await res.arrayBuffer())
        const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } = await loadPdfLib()
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
        const pageRefs = doc.getPages().map((p) => String(p.ref))
        const list = doc.getForm().getFields().map((f) => {
          const w = f.acroField.getWidgets()[0]
          const r = w?.getRectangle?.()
          const pr = w?.P?.()
          return {
            name: f.getName(),
            type: f instanceof PDFTextField ? 'text' : f instanceof PDFCheckBox ? 'check' : f instanceof PDFDropdown ? 'choice' : f instanceof PDFRadioGroup ? 'radio' : 'other',
            options: f instanceof PDFDropdown || f instanceof PDFRadioGroup ? f.getOptions() : null,
            page: pr ? pageRefs.indexOf(String(pr)) + 1 : null,
            rect: r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null,
          }
        }).filter((f) => f.type !== 'other')
        if (!live) return
        setBytes(buf)

        if (list.length) {
          // ---------- fillable form ----------
          setKind('fields'); setFields(list)
          let m = mapIn && !isFlatMap(mapIn) && Object.keys(mapIn).length ? mapIn : null
          if (!m && setup) {
            setQuincy('Quincy is setting up this form (first time only)…')
            try { const d = await quincySetup({ ...setup, mode: 'fields', fields: list }); m = d.map; onMapSaved?.(m); setQuincy(d.note || '') }
            catch (e) { setQuincy(''); setErr('Quincy couldn’t set up this form: ' + e.message + ' You can still fill it by hand.') }
          }
          if (!live) return
          setMap(m)
          const start = {}
          list.forEach((f) => { start[f.name] = m && f.name in m ? resolve(m[f.name], facts) : f.type === 'check' ? false : '' })
          setVals(start)
        } else {
          // ---------- flat / scanned form ----------
          setKind('flat')
          const pdfjs = await loadPdfJs()
          const pdf = await pdfjs.getDocument({ data: buf.slice() }).promise
          const shown = []
          for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) {
            const page = await pdf.getPage(i)
            const base = page.getViewport({ scale: 1 })
            const vp = page.getViewport({ scale: VIEW_W / base.width })
            const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height)
            await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise
            shown.push({ w: base.width, h: base.height, url: c.toDataURL('image/png') })
          }
          if (!live) return
          setPages(shown)
          let m = isFlatMap(mapIn) ? mapIn : null
          if (!m && setup) {
            setQuincy('Quincy is reading this form and placing the answers (first time only)…')
            try {
              const pics = []
              for (let i = 1; i <= Math.min(pdf.numPages, 4); i++) pics.push(await gridPicture(await pdf.getPage(i)))
              const d = await quincySetup({ ...setup, mode: 'flat', pages: pics })
              m = d.map; onMapSaved?.(m); setQuincy(d.note || '')
            } catch (e) { setQuincy(''); setErr('Quincy couldn’t set up this form: ' + e.message + ' Click on the page to add your answers by hand.') }
          }
          if (!live) return
          setMap(m)
          setItems((m?.items || []).map((it, i) => ({ id: 'q' + i, ...it, template: it.value, check: it.value === true, text: it.value === true ? 'X' : resolve(it.value, facts) })))
        }
      } catch (e) { if (live) setErr(e.message || 'Couldn’t open the blank form.') }
    })()
    return () => { live = false }
  }, [formUrl])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  // ---------- fillable helpers ----------
  const mapped = useMemo(() => fields.filter((f) => map && !map._flat && f.name in map), [fields, map])
  const other = useMemo(() => fields.filter((f) => !(map && !map._flat && f.name in map)), [fields, map])
  const labelOf = (f) => {
    const m = map?.[f.name]
    const single = typeof m === 'string' && m.match(/^\{(\w+)\}$/)
    return single && FACT_LABEL[single[1]] ? `${FACT_LABEL[single[1]]}` : prettyName(f.name)
  }

  async function build() {
    const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, StandardFonts, rgb } = await loadPdfLib()
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
    if (kind === 'fields') {
      const form = doc.getForm()
      for (const f of fields) {
        const field = form.getField(f.name), v = vals[f.name]
        try {
          if (field instanceof PDFTextField) {
            let t = pdfSafe(v)
            const max = field.getMaxLength(); if (max && t.length > max) t = t.slice(0, max)
            field.setText(t)
          } else if (field instanceof PDFCheckBox) { v ? field.check() : field.uncheck() }
          else if (field instanceof PDFDropdown && v) field.select(String(v))
          else if (field instanceof PDFRadioGroup && v) field.select(String(v))
        } catch (_) { /* a box that won't take a value is left as is */ }
      }
    } else {
      const font = await doc.embedFont(StandardFonts.Helvetica)
      const pgs = doc.getPages()
      for (const it of items) {
        const pg = pgs[(it.page || 1) - 1]; if (!pg) continue
        const t = pdfSafe(it.text); if (!t.trim()) continue
        pg.drawText(t, { x: it.x, y: it.y, size: it.size || 10, font, color: rgb(0.05, 0.1, 0.3) })
      }
    }
    return doc.save()
  }
  async function doPreview() {
    setBusy('preview'); setErr('')
    try { const out = await build(); setPreview(URL.createObjectURL(new Blob([out], { type: 'application/pdf' }))) }
    catch (e) { setErr(e.message || 'Couldn’t build the preview.') }
    setBusy('')
  }
  async function doPrint() {
    setBusy('print'); setErr('')
    try { const out = await build(); window.open(URL.createObjectURL(new Blob([out], { type: 'application/pdf' })), '_blank') }
    catch (e) { setErr(e.message || 'Couldn’t build the form.') }
    setBusy('')
  }
  async function doSave() {
    setBusy('save'); setErr('')
    try {
      // Flat forms remember where answers sit (moved or added), so next time they land right.
      if (kind === 'flat' && setup && onMapSaved) {
        const keep = { _flat: true, items: items.map(({ page, x, y, size, label, template }) => ({ page, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, size, label: label || '', value: template ?? '' })) }
        await supabase.from(setup.kind === 'county' ? 'counties' : 'building_authorities').update({ [setup.kind === 'county' ? 'noc_form_map' : 'blank_form_map']: keep }).eq('id', setup.id)
        onMapSaved(keep)
      }
      const out = await build(); await onSave(new Blob([out], { type: 'application/pdf' }))
    } catch (e) { setErr(e.message || 'Couldn’t save the filled form.'); setBusy(''); return }
    setBusy('')
  }

  // ---------- flat-form page editing ----------
  function onPageClick(e, pageNo, pg) {
    if (e.target !== e.currentTarget) return
    const box = e.currentTarget.getBoundingClientRect(), s = VIEW_W / pg.w
    const x = (e.clientX - box.left) / s, y = pg.h - (e.clientY - box.top + 4) / s
    setItems((xs) => [...xs, { id: 'u' + Date.now(), page: pageNo, x, y, size: 10, label: '', template: '', text: '', check: false, fresh: true }])
  }
  function startDrag(e, it, pg) {
    e.preventDefault()
    const s = VIEW_W / pg.w
    drag.current = { id: it.id, sx: e.clientX, sy: e.clientY, x0: it.x, y0: it.y, s }
    const move = (ev) => {
      const d = drag.current; if (!d) return
      setItems((xs) => xs.map((x) => (x.id === d.id ? { ...x, x: d.x0 + (ev.clientX - d.sx) / d.s, y: d.y0 - (ev.clientY - d.sy) / d.s } : x)))
    }
    const up = () => { drag.current = null; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
  }

  // A render helper (not a component), so typing in a box never loses focus.
  const box = (f, agent) => (
    <label key={f.name} style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '6px 9px', borderRadius: 9, border: `2px solid ${NAVY}`, background: agent ? AGENT : '#fff', minWidth: 0 }}>
      <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.05em', textTransform: 'uppercase', color: '#2C4A6B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f.name}>{labelOf(f)}</span>
      {f.type === 'check'
        ? <input type="checkbox" checked={!!vals[f.name]} onChange={(e) => setVals((s) => ({ ...s, [f.name]: e.target.checked }))} style={{ width: 18, height: 18 }} />
        : f.options
          ? <select value={vals[f.name] || ''} onChange={(e) => setVals((s) => ({ ...s, [f.name]: e.target.value }))} style={{ border: 'none', background: 'transparent', fontFamily: 'inherit', fontWeight: 700, fontSize: 13 }}>
              <option value="">—</option>{f.options.map((o) => <option key={o}>{o}</option>)}
            </select>
          : <input value={vals[f.name] ?? ''} onChange={(e) => setVals((s) => ({ ...s, [f.name]: e.target.value }))} placeholder="—" style={{ border: 'none', background: 'transparent', fontFamily: 'inherit', fontWeight: 700, fontSize: 13, color: NAVY, outline: 'none' }} />}
    </label>
  )

  const filledCount = kind === 'fields' ? mapped.length : items.filter((i) => !i.fresh && String(i.text || '').trim()).length
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(10,22,40,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <div style={{ width: 'min(1400px, 100%)', height: '94vh', background: '#EEF4FB', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', background: NAVY, color: '#fff' }}>
          <b style={{ flex: 1, fontSize: 16 }}>{title}</b>
          <button type="button" onClick={doPreview} disabled={!bytes || !!busy || !!quincy.endsWith('…')} style={hb('#fff', NAVY)}>{busy === 'preview' ? 'Building…' : 'Preview'}</button>
          <button type="button" onClick={doPrint} disabled={!bytes || !!busy || !!quincy.endsWith('…')} style={hb('#fff', NAVY)}>{busy === 'print' ? 'Building…' : 'Print'}</button>
          <button type="button" onClick={doSave} disabled={!bytes || !!busy || !!quincy.endsWith('…')} style={hb('#2FB86E', '#fff')}>{busy === 'save' ? 'Saving…' : 'Save to Journey'}</button>
          <button type="button" onClick={onClose} style={hb('transparent', '#fff', '1px solid #fff')}>Close</button>
        </div>
        {err && <div style={{ background: '#FDECEC', color: '#9B1C1C', padding: '8px 16px', fontSize: 13.5 }}>{err}</div>}
        {quincy && <div style={{ background: AGENT, color: NAVY, padding: '8px 16px', fontSize: 13.5, fontWeight: 600 }}>{quincy}</div>}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: preview ? 'minmax(380px, 0.9fr) 1.1fr' : '1fr', minHeight: 0 }}>
          <div style={{ overflowY: 'auto', padding: '14px 16px' }}>
            {!bytes && !err && <div style={{ color: '#2C4A6B' }}>Opening the blank form…</div>}

            {bytes && kind === 'fields' && (
              <>
                <div style={{ fontSize: 13, color: '#2C4A6B', marginBottom: 10 }}>
                  {mapped.length ? `Quincy filled ${filledCount} boxes from this permit (light blue). Change anything, fill the rest, then Print or Save.` : 'Every box is empty. Fill what you need, then Print or Save.'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${preview ? 2 : 4}, minmax(0, 1fr))`, gap: 8 }}>
                  {mapped.map((f) => box(f, true))}
                </div>
                {other.length > 0 && (
                  <>
                    <button type="button" onClick={() => setShowOther((x) => !x)} style={{ marginTop: 14, background: 'none', border: 'none', color: '#1B5E96', fontWeight: 800, cursor: 'pointer', fontSize: 13, padding: 0 }}>
                      {showOther ? '▾' : '▸'} Other boxes on this form, to fill by hand ({other.length})
                    </button>
                    {showOther && <div style={{ display: 'grid', gridTemplateColumns: `repeat(${preview ? 2 : 4}, minmax(0, 1fr))`, gap: 8, marginTop: 8 }}>{other.map((f) => box(f, false))}</div>}
                  </>
                )}
              </>
            )}

            {bytes && kind === 'flat' && (
              <>
                <div style={{ fontSize: 13, color: '#2C4A6B', marginBottom: 10 }}>
                  {items.length ? `Quincy placed ${filledCount} answers on the form (light blue). Drag one to move it, click an empty spot to add your own, × to remove. Then Print or Save.` : quincy.endsWith('…') ? '' : 'Click anywhere on the page to type an answer there. Drag to move it.'}
                </div>
                {pages.map((pg, i) => {
                  const s = VIEW_W / pg.w
                  return (
                    <div key={i} onClick={(e) => onPageClick(e, i + 1, pg)}
                      style={{ position: 'relative', width: VIEW_W, height: pg.h * s, margin: '0 auto 16px', backgroundImage: `url(${pg.url})`, backgroundSize: '100% 100%', boxShadow: '0 2px 10px rgba(0,0,0,.25)', cursor: 'text' }}>
                      {items.filter((it) => it.page === i + 1).map((it) => {
                        const fs = Math.max(9, (it.size || 10) * s)
                        return (
                          <div key={it.id} style={{ position: 'absolute', left: it.x * s - 14, top: (pg.h - it.y) * s - fs - 3, display: 'flex', alignItems: 'center', gap: 1 }}>
                            <span onMouseDown={(e) => startDrag(e, it, pg)} title={it.label ? `${it.label} — drag to move` : 'Drag to move'} style={{ cursor: 'move', width: 12, height: fs + 4, background: NAVY, borderRadius: 3, opacity: 0.55 }} />
                            <input value={it.text} autoFocus={!!it.fresh} placeholder={it.label || 'Type…'} onChange={(e) => setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
                              style={{ font: `${fs}px Helvetica, Arial, sans-serif`, color: '#0D1A4D', background: it.fresh ? 'rgba(255,255,255,.85)' : 'rgba(205,239,250,.85)', border: '1px dashed #1170B8', padding: '0 2px', height: fs + 4, width: Math.max(40, (String(it.text || it.label || '').length + 2) * fs * 0.55) }} />
                            <button type="button" onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))} title="Remove" style={{ border: 'none', background: 'transparent', color: '#B5462F', fontWeight: 900, cursor: 'pointer', fontSize: 13, padding: 0 }}>×</button>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </>
            )}
            {bytes && <div style={{ fontSize: 12, color: '#5B6B84', marginTop: 14 }}>Signatures and notary sections are left for signing by hand.</div>}
          </div>
          {preview && <iframe title="Preview" src={preview} style={{ border: 'none', width: '100%', height: '100%', background: '#fff' }} />}
        </div>
      </div>
    </div>
  )
}
const hb = (bg, fg, border = 'none') => ({ background: bg, color: fg, border, borderRadius: 8, padding: '7px 14px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 })
