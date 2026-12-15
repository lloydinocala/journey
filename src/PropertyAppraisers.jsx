import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'
import OrgPicker from './OrgPicker'
import { viewingOrg } from './utils/viewingOrg'

// County Property Appraisers — one row per county the company works in (Florida has one property
// appraiser per county). Step 4 of every permit package opens the appraiser website from here.
// The details live on the county record, so a county added here is the same county used on
// Building Authorities and for the Notice of Commencement form.
const linkUrl = (u) => (u ? (/^https?:\/\//i.test(u) ? u : 'https://' + u) : null)
const BLUE = '#1170B8', NAVY = '#0F2A44', TILE = '#CDEFFA'
const panel = { background: BLUE, borderRadius: 8, padding: '16px 18px 18px', marginBottom: 18, color: '#fff' }
const btn = (tone) => ({ fontFamily: 'inherit', fontSize: 12, fontWeight: 800, letterSpacing: '.03em', textTransform: 'uppercase', padding: '7px 12px', borderRadius: 9, cursor: 'pointer', border: `2px solid ${NAVY}`, background: tone === 'agent' ? TILE : '#fff', color: NAVY, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' })
const inp = { width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13.5, padding: '7px 9px', borderRadius: 7, border: '1px solid #9DB8D6', background: '#fff', color: '#10213D' }
const lbl = { fontSize: 11, fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', color: '#2C4A6B', marginBottom: 3 }
const EMPTY = { name: '', state: 'FL', property_appraiser_url: '' }

export default function PropertyAppraisers({ profile }) {
  const isSuper = profile.role === 'super_admin'
  const [orgs, setOrgs] = useState([])
  const [org, setOrg] = useState(() => profile.org_id || viewingOrg())
  const [rows, setRows] = useState([])
  const [editId, setEditId] = useState(null) // county id, or 'new'
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { if (isSuper) supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || [])) }, [])
  useEffect(() => { if (org) load() }, [org])

  async function load() {
    const { data } = await supabase.from('counties').select('*').eq('org_id', org).order('name')
    setRows((data || []).filter((c) => c.is_active !== false))
  }

  function startEdit(c) {
    setErr('')
    if (!c) { setForm(EMPTY); setEditId('new'); return }
    const f = {}; Object.keys(EMPTY).forEach((k) => { f[k] = c[k] || '' })
    setForm(f); setEditId(c.id)
  }

  async function save() {
    if (!form.name.trim()) { setErr('Give the county a name, e.g. Marion County.'); return }
    setBusy(true); setErr('')
    const payload = {}
    Object.keys(EMPTY).forEach((k) => { payload[k] = (form[k] || '').trim() || null })
    const { error } = editId === 'new'
      ? await supabase.from('counties').insert({ ...payload, org_id: org, is_active: true })
      : await supabase.from('counties').update(payload).eq('id', editId)
    setBusy(false)
    if (error) { setErr(error.message); return }
    setEditId(null); load()
  }

  const F = (k, label, props = {}) => (
    <div style={{ gridColumn: props.span ? `span ${props.span}` : undefined }}>
      <div style={lbl}>{label}</div>
      {props.area
        ? <textarea rows={3} style={{ ...inp, resize: 'vertical' }} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={props.placeholder} />
        : <input style={inp} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={props.placeholder} />}
    </div>
  )
  const editor = (
    <div style={{ background: '#fff', color: '#10213D', borderRadius: 10, padding: 14, marginTop: 8, border: `2px solid ${NAVY}` }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr .5fr 3fr', gap: 10 }}>
        {F('name', 'County', { placeholder: 'Marion County' })}
        {F('state', 'State', { placeholder: 'FL' })}
        {F('property_appraiser_url', 'Property search link', { placeholder: 'https://…' })}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button type="button" style={{ ...btn('agent'), background: NAVY, color: '#fff' }} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" style={btn()} onClick={() => setEditId(null)}>Cancel</button>
      </div>
    </div>
  )

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0 }}>Property Appraisers</h2>
          <div style={{ fontSize: 13.5, color: 'var(--mist)', marginTop: 2 }}>One property search link per county you work in. Step 4 of each permit opens it from here.</div>
        </div>
        {isSuper && <OrgPicker orgs={orgs} value={org} onChange={setOrg} />}
      </div>
      {err && <div style={{ background: '#FDECEC', color: '#9B1C1C', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13.5 }}>{err}</div>}

      <section style={panel}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#fff' }}>Counties</h3>
          {editId !== 'new' && <button type="button" style={{ ...btn(), border: '2px solid #fff', background: NAVY, color: '#fff' }} onClick={() => startEdit(null)}>+ Add county</button>}
        </div>
        {editId === 'new' && editor}
        {rows.length === 0 && editId !== 'new' && <div style={{ marginTop: 10, fontSize: 13.5, color: '#DCEBFA' }}>No counties yet. Add the counties you work in.</div>}
        {rows.map((c) => editId === c.id ? <div key={c.id}>{editor}</div> : (
          <div key={c.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(170px, 1fr) minmax(0, 2fr) auto', gap: 10, alignItems: 'center', background: '#fff', color: '#10213D', borderRadius: 10, padding: '10px 12px', marginTop: 8, border: `2px solid ${NAVY}` }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>{c.name}{c.state ? `, ${c.state}` : ''}</div>
            <div style={{ fontSize: 12, color: '#4A6382', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.property_appraiser_url || ''}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {c.property_appraiser_url
                ? <a style={btn('agent')} href={linkUrl(c.property_appraiser_url)} target="_blank" rel="noreferrer">Property search ↗</a>
                : <span style={{ ...btn(), borderColor: '#E0A526', background: '#FFE9B8' }} onClick={() => startEdit(c)}>Add link</span>}
              <button type="button" style={btn()} onClick={() => startEdit(c)}>Edit</button>
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
