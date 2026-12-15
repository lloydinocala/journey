import { useEffect, useMemo, useState } from 'react'
import { FACTS, resolve } from './utils/permitFormFacts'

// Fill a blank permit (or NOC) form inside Journey.
// The form's boxes come from the PDF itself; the ones set up for this form (its map) arrive
// already filled from what Steps 1–4 gathered (light blue). Every box can be changed. Preview shows
// the real filled PDF; Save files it with the permit. The form stays fillable, so it can still be
// touched up in any PDF program later.
const NAVY = '#0F2A44', AGENT = '#CDEFFA'
const FACT_LABEL = Object.fromEntries(FACTS)
// PDF standard fonts only carry basic Western characters: swap the common fancy ones, drop the rest.
const pdfSafe = (s) => String(s ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
const prettyName = (name) => String(name).replace(/_\d+$/, '').replace(/^undefined$/i, 'Unnamed box')

async function loadPdfLib() { return import('pdf-lib') }

export default function PermitFormFiller({ title, formUrl, map, facts, onClose, onSave }) {
  const [bytes, setBytes] = useState(null)
  const [fields, setFields] = useState([]) // [{ name, type }]
  const [vals, setVals] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [preview, setPreview] = useState('')
  const [showOther, setShowOther] = useState(false)

  useEffect(() => {
    let live = true
    ;(async () => {
      try {
        const res = await fetch(formUrl)
        if (!res.ok) throw new Error('Couldn’t open the blank form.')
        const buf = new Uint8Array(await res.arrayBuffer())
        const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } = await loadPdfLib()
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true })
        const list = doc.getForm().getFields().map((f) => ({
          name: f.getName(),
          type: f instanceof PDFTextField ? 'text' : f instanceof PDFCheckBox ? 'check' : f instanceof PDFDropdown ? 'choice' : f instanceof PDFRadioGroup ? 'radio' : 'other',
          options: f instanceof PDFDropdown || f instanceof PDFRadioGroup ? f.getOptions() : null,
        })).filter((f) => f.type !== 'other')
        if (!list.length) throw new Error('This PDF has no fillable boxes. It needs the one-time setup for flat forms.')
        const start = {}
        list.forEach((f) => { start[f.name] = map && f.name in map ? resolve(map[f.name], facts) : f.type === 'check' ? false : '' })
        if (live) { setBytes(buf); setFields(list); setVals(start) }
      } catch (e) { if (live) setErr(e.message || 'Couldn’t open the blank form.') }
    })()
    return () => { live = false }
  }, [formUrl])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const mapped = useMemo(() => fields.filter((f) => map && f.name in map), [fields, map])
  const other = useMemo(() => fields.filter((f) => !(map && f.name in map)), [fields, map])
  const labelOf = (f) => {
    const m = map?.[f.name]
    const single = typeof m === 'string' && m.match(/^\{(\w+)\}$/)
    return single && FACT_LABEL[single[1]] ? `${FACT_LABEL[single[1]]}` : prettyName(f.name)
  }

  async function build() {
    const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup } = await loadPdfLib()
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true })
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
    return doc.save()
  }
  async function doPreview() {
    setBusy('preview'); setErr('')
    try { const out = await build(); setPreview(URL.createObjectURL(new Blob([out], { type: 'application/pdf' }))) }
    catch (e) { setErr(e.message || 'Couldn’t build the preview.') }
    setBusy('')
  }
  async function doSave() {
    setBusy('save'); setErr('')
    try { const out = await build(); await onSave(new Blob([out], { type: 'application/pdf' })) }
    catch (e) { setErr(e.message || 'Couldn’t save the filled form.'); setBusy(''); return }
    setBusy('')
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

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(10,22,40,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <div style={{ width: 'min(1400px, 100%)', height: '94vh', background: '#EEF4FB', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', background: NAVY, color: '#fff' }}>
          <b style={{ flex: 1, fontSize: 16 }}>{title}</b>
          <button type="button" onClick={doPreview} disabled={!bytes || !!busy} style={hb('#fff', NAVY)}>{busy === 'preview' ? 'Building…' : 'Preview'}</button>
          <button type="button" onClick={doSave} disabled={!bytes || !!busy} style={hb('#2FB86E', '#fff')}>{busy === 'save' ? 'Saving…' : 'Save to Journey'}</button>
          <button type="button" onClick={onClose} style={hb('transparent', '#fff', '1px solid #fff')}>Close</button>
        </div>
        {err && <div style={{ background: '#FDECEC', color: '#9B1C1C', padding: '8px 16px', fontSize: 13.5 }}>{err}</div>}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: preview ? 'minmax(380px, 0.9fr) 1.1fr' : '1fr', minHeight: 0 }}>
          <div style={{ overflowY: 'auto', padding: '14px 16px' }}>
            {!bytes && !err && <div style={{ color: '#2C4A6B' }}>Opening the blank form…</div>}
            {bytes && (
              <>
                <div style={{ fontSize: 13, color: '#2C4A6B', marginBottom: 10 }}>
                  {mapped.length ? `${mapped.length} boxes filled from this permit (light blue). Change anything, then Preview or Save.` : 'This form hasn’t been set up yet, so every box is empty. Fill what you need, or set the form up once on the Permit & NOC Forms page.'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${preview ? 2 : 4}, minmax(0, 1fr))`, gap: 8 }}>
                  {mapped.map((f) => box(f, true))}
                </div>
                {other.length > 0 && (
                  <>
                    <button type="button" onClick={() => setShowOther((x) => !x)} style={{ marginTop: 14, background: 'none', border: 'none', color: '#1B5E96', fontWeight: 800, cursor: 'pointer', fontSize: 13, padding: 0 }}>
                      {showOther ? '▾' : '▸'} Other boxes on this form ({other.length})
                    </button>
                    {showOther && <div style={{ display: 'grid', gridTemplateColumns: `repeat(${preview ? 2 : 4}, minmax(0, 1fr))`, gap: 8, marginTop: 8 }}>{other.map((f) => box(f, false))}</div>}
                  </>
                )}
                <div style={{ fontSize: 12, color: '#5B6B84', marginTop: 14 }}>Signatures and notary sections are left for signing by hand.</div>
              </>
            )}
          </div>
          {preview && <iframe title="Preview" src={preview} style={{ border: 'none', width: '100%', height: '100%', background: '#fff' }} />}
        </div>
      </div>
    </div>
  )
}
const hb = (bg, fg, border = 'none') => ({ background: bg, color: fg, border, borderRadius: 8, padding: '7px 14px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 })
