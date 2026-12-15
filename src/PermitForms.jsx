import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'
import OrgPicker from './OrgPicker'
import { viewingOrg } from './utils/viewingOrg'

// Permit & NOC Forms — the company's library of blank forms, kept once and reused on every permit:
//   • a blank permit application per building authority (or its online form link)
//   • a blank Notice of Commencement per county (NOCs are recorded with the county)
// Blank government forms aren't private, so they live with the other blank forms in org-logos.
const BUCKET = 'org-logos'
const linkUrl = (u) => (u ? (/^https?:\/\//i.test(u) ? u : 'https://' + u) : null)

const BLUE = '#1170B8', NAVY = '#0F2A44', TILE = '#CDEFFA'
const panel = { background: BLUE, borderRadius: 8, padding: '16px 18px 18px', marginBottom: 18, color: '#fff' }
const h3 = { margin: '0 0 4px', fontSize: 18, fontWeight: 800, color: '#fff' }
const sub = { margin: '0 0 14px', fontSize: 13, color: '#DCEBFA' }
const row = { display: 'grid', gridTemplateColumns: 'minmax(180px, 1.4fr) minmax(160px, 1fr) auto', gap: 10, alignItems: 'center', background: '#fff', color: '#10213D', borderRadius: 10, padding: '10px 12px', marginTop: 8, border: `2px solid ${NAVY}` }
const btn = (tone) => ({ fontFamily: 'inherit', fontSize: 12, fontWeight: 800, letterSpacing: '.03em', textTransform: 'uppercase', padding: '7px 12px', borderRadius: 9, cursor: 'pointer', border: `2px solid ${NAVY}`, background: tone === 'agent' ? TILE : '#fff', color: NAVY, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' })

export default function PermitForms({ profile }) {
  const isSuper = profile.role === 'super_admin'
  const [orgs, setOrgs] = useState([])
  const [org, setOrg] = useState(() => profile.org_id || viewingOrg())
  const [auths, setAuths] = useState([])
  const [counties, setCounties] = useState([])
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => { if (isSuper) supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || [])) }, [])
  useEffect(() => { if (org) load() }, [org])

  async function load() {
    const [{ data: a }, { data: c }] = await Promise.all([
      supabase.from('building_authorities').select('id, name, online_form_url, blank_form_path, blank_form_name, county_id, is_active').eq('org_id', org).order('name'),
      supabase.from('counties').select('id, name, state, noc_form_path, noc_form_name, is_active').eq('org_id', org).order('name'),
    ])
    setAuths((a || []).filter((x) => x.is_active !== false)); setCounties((c || []).filter((x) => x.is_active !== false))
  }

  function openForm(path, name) {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
    if (data?.publicUrl) window.open(data.publicUrl, '_blank')
  }

  async function upload(kind, rec, file) {
    if (!file) return
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) { setErr('Blank forms need to be PDF files.'); return }
    setErr(''); setBusy(kind + rec.id)
    // The company's own folder comes first, so office admins (not only super admins) can save forms.
    const path = kind === 'permit' ? `${org}/permit-forms/${rec.id}.pdf` : `${org}/noc-forms/${rec.id}.pdf`
    const up = await supabase.storage.from(BUCKET).upload(path, file, { upsert: true, contentType: 'application/pdf' })
    if (up.error) { setBusy(''); setErr(up.error.message); return }
    const { error } = kind === 'permit'
      ? await supabase.from('building_authorities').update({ blank_form_path: path, blank_form_name: file.name }).eq('id', rec.id)
      : await supabase.from('counties').update({ noc_form_path: path, noc_form_name: file.name }).eq('id', rec.id)
    setBusy('')
    if (error) { setErr(error.message); return }
    load()
  }

  const Upload = ({ kind, rec, has }) => (
    <label style={btn('manual')}>
      {busy === kind + rec.id ? 'Saving…' : has ? 'Replace PDF' : 'Save blank PDF'}
      <input type="file" accept="application/pdf" style={{ display: 'none' }} disabled={!!busy} onChange={(e) => { upload(kind, rec, e.target.files?.[0]); e.target.value = '' }} />
    </label>
  )

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0 }}>Permit &amp; NOC Forms</h2>
          <div style={{ fontSize: 13.5, color: 'var(--mist)', marginTop: 2 }}>Save each blank form once. Every permit package uses it from here.</div>
        </div>
        {isSuper && <OrgPicker orgs={orgs} value={org} onChange={setOrg} />}
      </div>
      {err && <div style={{ background: '#FDECEC', color: '#9B1C1C', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13.5 }}>{err}</div>}

      <section style={panel}>
        <h3 style={h3}>Permit applications</h3>
        <p style={sub}>One blank application per building authority. Add new authorities on the Building Authorities page.</p>
        {auths.length === 0 && <div style={{ ...row, gridTemplateColumns: '1fr' }}>No building authorities yet.</div>}
        {auths.map((a) => (
          <div key={a.id} style={row}>
            <b style={{ fontSize: 14 }}>{a.name}</b>
            <span style={{ fontSize: 12.5, color: '#475569' }}>{a.blank_form_path ? (a.blank_form_name || 'Blank application on file') : a.online_form_url ? 'Online form only' : 'No form yet'}</span>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {a.blank_form_path && <button type="button" style={btn('agent')} onClick={() => openForm(a.blank_form_path, a.blank_form_name)}>View</button>}
              {a.online_form_url && <a style={btn('agent')} href={linkUrl(a.online_form_url)} target="_blank" rel="noreferrer">Website form ↗</a>}
              <Upload kind="permit" rec={a} has={!!a.blank_form_path} />
            </span>
          </div>
        ))}
      </section>

      <section style={panel}>
        <h3 style={h3}>Notice of Commencement</h3>
        <p style={sub}>One blank NOC per county, since NOCs are recorded with the county. Add counties on the Building Authorities page.</p>
        {counties.length === 0 && <div style={{ ...row, gridTemplateColumns: '1fr' }}>No counties yet.</div>}
        {counties.map((c) => (
          <div key={c.id} style={row}>
            <b style={{ fontSize: 14 }}>{c.name} County{c.state ? `, ${c.state}` : ''}</b>
            <span style={{ fontSize: 12.5, color: '#475569' }}>{c.noc_form_path ? (c.noc_form_name || 'Blank NOC on file') : 'No form yet'}</span>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {c.noc_form_path && <button type="button" style={btn('agent')} onClick={() => openForm(c.noc_form_path, c.noc_form_name)}>View</button>}
              <Upload kind="noc" rec={c} has={!!c.noc_form_path} />
            </span>
          </div>
        ))}
      </section>
    </div>
  )
}
