import { useState, useEffect, useRef } from 'react'
import { parseEstimateSystems, EQUIP_CATEGORIES } from './utils/estimateEquipment'
import { dialWithJourneyPhone, journeyPhoneReady } from './Softphone'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { AuthorityOptions, AUTHORITY_SELECT, routeSummary } from './utils/authorityOptions'
import { createPurchaseOrder, updatePurchaseOrder } from './modules/elements-hvac/data'
import PermitFormFiller from './PermitFormFiller'
import { buildFacts } from './utils/permitFormFacts'

const AHRI_URL = 'https://www.ahridirectory.org/'
const linkUrl = (u) => (u ? (/^https?:\/\//i.test(u) ? u : 'https://' + u) : null)
const money = (v) => (v == null || v === '' ? '—' : '$' + Number(v).toFixed(2))
const fmtDate = (d) => (d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')

// ── Permitting Station look (Lloyd's Dec 14 mockup) ──
// Strong-blue step panels with white titles; tiles are LIGHT BLUE when Quincy or the system fills
// them (still editable where it makes sense) and WHITE when a person fills or clicks them. Amber is
// used only when Quincy asks for a second look. Navy "Confirm & Next Step" on every step.
const BLUE = '#1170B8', NAVY = '#0F2A44', AGENT = '#CDEFFA', AMBER = '#FFE9A8', PAGE = '#DCEAF7'
const tileBase = { borderRadius: 10, border: `2px solid ${NAVY}`, padding: '6px 10px 7px', minHeight: 52, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3, color: NAVY, minWidth: 0 }
const tileLabel = { fontSize: 10.5, fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase', color: '#2C4A6B', textAlign: 'center' }
const fieldIn = { border: 'none', background: 'transparent', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 700, color: NAVY, textAlign: 'center', outline: 'none', padding: '1px 2px' }
const grid6 = { display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 12 }

function Tile({ label, kind = 'agent', warn, span = 1, children, title }) {
  return (
    <div title={title} style={{ ...tileBase, gridColumn: `span ${span}`, background: warn ? AMBER : kind === 'agent' ? AGENT : '#fff', borderColor: warn ? '#C9961A' : NAVY }}>
      <div style={tileLabel}>{label}</div>
      {children}
    </div>
  )
}
// A tile that is a button or link (Open AHRI Directory, Save to Journey, Show in Window, Print…).
function TileButton({ label, kind = 'manual', onClick, href, disabled, span = 1, file, accept, onFile, done }) {
  const st = { ...tileBase, gridColumn: `span ${span}`, background: kind === 'agent' ? AGENT : '#fff', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1, textDecoration: 'none', alignItems: 'center', fontFamily: 'inherit', boxShadow: '0 2px 0 rgba(15,42,68,.35)' }
  const inner = <span style={{ ...tileLabel, color: NAVY, fontSize: 11.5 }}>{label}{done ? ' ✓' : ''}</span>
  if (file) return <label style={st}>{inner}<input type="file" accept={accept} style={{ display: 'none' }} disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} /></label>
  if (href) return <a style={st} href={href} target="_blank" rel="noreferrer" onClick={onClick}>{inner}</a>
  return <button type="button" style={st} disabled={disabled} onClick={onClick}>{inner}</button>
}
function StepCard({ n, current, title, children, onNext, saving, nextLabel, extra, subtitle }) {
  const locked = n > current
  return (
    <section style={{ background: BLUE, borderRadius: 6, padding: '16px 18px 18px', marginBottom: 20, opacity: locked ? 0.5 : 1, pointerEvents: locked ? 'none' : 'auto', boxShadow: '0 4px 14px rgba(15,42,68,.18)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: '#fff' }}>Step {n}: {title} {n < current && <span style={{ fontSize: 15, color: '#BFF5C9' }}>✓</span>}</h3>
          {subtitle && <div style={{ fontSize: 13, color: '#DCEBFA', marginTop: 3 }}>{subtitle}</div>}
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {extra}
          {locked ? <span style={{ fontSize: 12, color: '#DCEBFA', fontWeight: 700 }}>🔒 Locked</span>
            : onNext && n === current && <button type="button" onClick={onNext} disabled={saving} style={navyBtn}>{nextLabel || 'Confirm & Next Step'}</button>}
        </div>
      </div>
      {!locked && children}
    </section>
  )
}
const navyBtn = { fontFamily: 'inherit', fontSize: 13.5, fontWeight: 800, letterSpacing: '.03em', textTransform: 'uppercase', color: '#fff', background: NAVY, border: '2px solid #fff', borderRadius: 9, padding: '10px 18px', cursor: 'pointer', boxShadow: '0 3px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap' }
const sysLabel = { color: '#fff', fontWeight: 800, fontSize: 15, margin: '4px 0 10px' }

// "Show in window": the document opens in a viewer inside Journey (print from the viewer's own toolbar).
function DocViewer({ doc, onClose }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(10,22,40,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(1000px, 100%)', height: '90vh', background: '#fff', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: NAVY, color: '#fff' }}>
          <b style={{ flex: 1 }}>{doc.title}</b>
          <a href={doc.url} target="_blank" rel="noreferrer" style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>Open in new tab to print ↗</a>
          <button type="button" onClick={onClose} style={{ background: '#fff', color: NAVY, border: 'none', borderRadius: 8, padding: '5px 12px', fontWeight: 800, cursor: 'pointer' }}>Close</button>
        </div>
        <iframe title={doc.title} src={doc.url} style={{ flex: 1, border: 'none', width: '100%' }} />
      </div>
    </div>
  )
}

export default function PermitWorkflow({ profile }) {
  const { packageId } = useParams()
  const nav = useNavigate()
  const [pkg, setPkg] = useState(null)
  const [permits, setPermits] = useState([])
  const [authority, setAuthority] = useState(null)
  const [county, setCounty] = useState(null)
  const [property, setProperty] = useState(null)
  // Property card read by Quincy: which boxes it filled, which it's unsure of, and its note.
  const [cardRead, setCardRead] = useState(null) // { filled:Set, unsure:Set, note }
  const [cardBusy, setCardBusy] = useState(false)
  const [cardErr, setCardErr] = useState('')
  const [cardDrag, setCardDrag] = useState(false)
  const [viewer, setViewer] = useState(null) // { url, title } for Show in window
  const [filler, setFiller] = useState(null) // the permit whose application is being filled in Journey
  const [nocFiller, setNocFiller] = useState(null) // the permit whose NOC is being filled in Journey
  const [org, setOrg] = useState(null)
  const [customer, setCustomer] = useState(null)
  const [estimate, setEstimate] = useState(null)
  const [job, setJob] = useState(null)
  const [inspections, setInspections] = useState([])
  const [vendors, setVendors] = useState([])
  const [vendorBrandMap, setVendorBrandMap] = useState({})
  const [nocThreshold, setNocThreshold] = useState(15000)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [estimateHasEquipment, setEstimateHasEquipment] = useState(true)
  const reservingRef = useRef(new Set())
  const [orgCounties, setOrgCounties] = useState([])
  const [orgAuthorities, setOrgAuthorities] = useState([])
  const orgId = profile.org_id

  useEffect(() => { load() }, [packageId])

  async function load() {
    setLoading(true)
    const { data: p } = await supabase.from('permit_packages').select('*').eq('id', packageId).single()
    if (!p) { setLoading(false); return }
    // The building authority picked on the sales visit / estimate fills Step 5 automatically.
    if (!p.building_authority_id && p.estimate_id) {
      const { data: e0 } = await supabase.from('invoices').select('building_authority_id, job_id').eq('id', p.estimate_id).single()
      let a0 = e0?.building_authority_id || null
      if (!a0 && e0?.job_id) { const { data: j0 } = await supabase.from('jobs').select('building_authority_id').eq('id', e0.job_id).single(); a0 = j0?.building_authority_id || null }
      if (a0) {
        await supabase.from('permit_packages').update({ building_authority_id: a0 }).eq('id', p.id)
        await supabase.from('permits').update({ building_authority_id: a0 }).eq('package_id', p.id).is('building_authority_id', null)
        p.building_authority_id = a0
      }
    }
    setPkg(p)
    const [{ data: prm }, { data: auth }, { data: prop }, { data: cust }, { data: est }, { data: vend }, { data: vbrands }, { data: orgRow }] = await Promise.all([
      supabase.from('permits').select('*').eq('package_id', packageId).order('system_label'),
      p.building_authority_id ? supabase.from('building_authorities').select('*').eq('id', p.building_authority_id).single() : Promise.resolve({ data: null }),
      p.property_id ? supabase.from('properties').select('*').eq('id', p.property_id).single() : Promise.resolve({ data: null }),
      p.customer_id ? supabase.from('customers').select('id, display_name, primary_phone, secondary_phone, email:email_1').eq('id', p.customer_id).single() : Promise.resolve({ data: null }),
      p.estimate_id ? supabase.from('invoices').select('id, invoice_number, spawned_job_id, converted_to_job_id, job_total, payment_confirmed_at, paid_at').eq('id', p.estimate_id).single() : Promise.resolve({ data: null }),
      supabase.from('vendors').select('id, name, phone').eq('org_id', p.org_id).eq('is_active', true).order('name'),
      supabase.from('vendor_brands').select('vendor_id, brand, is_preferred').eq('org_id', p.org_id),
      supabase.from('organizations').select('noc_threshold, name, dba_name, qualifier_name, license_number, business_street, business_city, business_state, business_zip, business_phone, business_email').eq('id', p.org_id).single(),
    ])
    const bmap = {}
    ;(vbrands || []).forEach((r) => {
      const k = (r.brand || '').trim().toUpperCase(); if (!k) return
      const e = bmap[k] || (bmap[k] = { preferred: null, ids: [] })
      e.ids.push(r.vendor_id); if (r.is_preferred) e.preferred = r.vendor_id
    })
    setVendorBrandMap(bmap)
    setNocThreshold(Number(orgRow?.noc_threshold ?? 15000))
    setOrg(orgRow || null)
    // Quincy fills each system's equipment from the approved estimate (never overwriting an edit).
    let prmFilled = prm || []
    let estSystems = []
    if (p.estimate_id) {
      const { data: lines } = await supabase.from('invoice_line_items').select('category, description, sort_order').eq('invoice_id', p.estimate_id).in('category', EQUIP_CATEGORIES).order('sort_order')
      estSystems = parseEstimateSystems(lines || [])
      prmFilled = await fillFromEstimate(p, prmFilled, estSystems)
    }
    setEstimateHasEquipment(estSystems.length > 0)
    const seeded = prmFilled.map((pm) => {
      if (pm.act_vendor_id || !pm.req_brand) return pm
      const info = bmap[(pm.req_brand || '').trim().toUpperCase()]
      if (!info) return pm
      const pick = info.preferred || (info.ids.length === 1 ? info.ids[0] : '')
      return pick ? { ...pm, act_vendor_id: pick, _vendorAutofilled: true } : pm
    })
    const poIds = seeded.map((x) => x.po_id).filter(Boolean)
    if (poIds.length) {
      const { data: pos } = await supabase.from('elements_purchase_orders').select('id, po_number, status').in('id', poIds)
      const byId = Object.fromEntries((pos || []).map((x) => [x.id, x]))
      seeded.forEach((x) => { if (x.po_id && byId[x.po_id]) { x.po_number = byId[x.po_id].po_number; x.po_status = byId[x.po_id].status } })
    }
    // Every system gets its PO number up front, so the office has it in hand when they call the order in.
    if (p.status === 'in_progress') {
      for (const x of seeded) {
        if (x.po_id || reservingRef.current.has(x.id)) continue
        reservingRef.current.add(x.id)
        const r = await reservePO(x, cust)
        if (r) Object.assign(x, r)
      }
    }
    setPermits(seeded); setAuthority(auth); setProperty(prop); setCustomer(cust); setEstimate(est); setVendors(vend || [])
    if (auth?.county_id) { const { data: c } = await supabase.from('counties').select('*').eq('id', auth.county_id).single(); setCounty(c) }
    const { data: allC } = await supabase.from('counties').select('*').eq('org_id', p.org_id)
    setOrgCounties(allC || [])
    const { data: allA } = await supabase.from('building_authorities').select(AUTHORITY_SELECT).eq('org_id', p.org_id).order('name')
    setOrgAuthorities((allA || []).filter((a) => a.is_active !== false))
    // The property's own county (from its address) decides which appraiser site to open.
    if (prop && !prop.county) {
      supabase.functions.invoke('property-county', { body: { property_id: prop.id } })
        .then(({ data }) => { if (data?.county) setProperty((x) => (x && x.id === prop.id ? { ...x, county: data.county } : x)) })
        .catch(() => {})
    }
    const jobId0 = est?.spawned_job_id || est?.converted_to_job_id || p.job_id
    if (jobId0) { const { data: j } = await supabase.from('jobs').select('id, job_number, status, job_date').eq('id', jobId0).single(); setJob(j) }
    const { data: insp } = await supabase.from('permit_inspections').select('*').eq('package_id', packageId).order('created_at')
    setInspections(insp || [])
    setLoading(false)
  }

  async function fillFromEstimate(p, list, systems) {
    if (!systems.length) return list
    const blank = (pm) => !pm.req_brand && !pm.req_condenser_model && !pm.req_ahu_model && !pm.req_furnace_model && !pm.req_ahri
    const out = [...list]
    const used = new Set()
    for (const sy of systems) {
      const req = { req_brand: sy.brand || null, req_condenser_model: sy.condenser || null, req_ahu_model: sy.ahu || null, req_furnace_model: sy.furnace || null, req_ahri: sy.ahri || null }
      let pm = out.find((x) => !used.has(x.id) && (x.system_label || '').toLowerCase() === sy.label.toLowerCase())
      if (!pm) pm = out.find((x) => !used.has(x.id) && blank(x))
      if (pm) {
        used.add(pm.id)
        const patch = {}
        Object.entries(req).forEach(([k, v]) => { if (v && !pm[k]) patch[k] = v })
        if (blank(pm) && pm.system_label !== sy.label) patch.system_label = sy.label
        if (Object.keys(patch).length) {
          await supabase.from('permits').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', pm.id)
          out[out.indexOf(pm)] = { ...pm, ...patch }
        }
      } else if (systems.length > out.length) {
        const { data } = await supabase.from('permits').insert({
          org_id: p.org_id, package_id: p.id, estimate_id: p.estimate_id, property_id: p.property_id,
          building_authority_id: p.building_authority_id, system_label: sy.label, status: 'not_applied', ...req,
        }).select().single()
        if (data) { used.add(data.id); out.push(data) }
      }
    }
    return out
  }

  async function advance(toStep) {
    setSaving(true)
    await supabase.from('permit_packages').update({ current_step: Math.max(pkg.current_step, toStep), updated_at: new Date().toISOString() }).eq('id', pkg.id)
    setPkg({ ...pkg, current_step: Math.max(pkg.current_step, toStep) })
    setSaving(false)
  }
  async function savePermit(id, patch) {
    setSaving(true)
    await supabase.from('permits').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    setPermits((ps) => ps.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    setSaving(false)
  }
  function setPermitLocal(id, patch) { setPermits((ps) => ps.map((x) => (x.id === id ? { ...x, ...patch } : x))) }

  async function addSystem() {
    const { data } = await supabase.from('permits').insert({
      org_id: orgId, package_id: pkg.id, estimate_id: pkg.estimate_id, property_id: pkg.property_id,
      building_authority_id: pkg.building_authority_id, system_label: `System ${permits.length + 1}`, status: 'not_applied',
    }).select().single()
    if (data) {
      const r = await reservePO(data)
      setPermits((ps) => [...ps, { ...data, ...(r || {}) }])
    }
  }

  // ---- Step 1: order equipment + PO ----
  const poNotes = (pm) => [`Condenser: ${pm.act_condenser_model || pm.req_condenser_model || ''}`, `AHU/Coil: ${pm.act_ahu_model || pm.req_ahu_model || ''}`, `Furnace: ${pm.act_furnace_model || pm.req_furnace_model || ''}`, `AHRI: ${pm.act_ahri || pm.req_ahri || ''}`].join('\n')
  // Takes the next PO number from the company's PO counter and holds it as a draft PO for this system.
  async function reservePO(pm, cust) {
    const jobName = `${(cust || customer)?.display_name || 'Install'} — ${pm.system_label || 'System 1'}`
    const { po, error } = await createPurchaseOrder(pm.org_id || orgId, { vendor_id: pm.act_vendor_id || null, expected_at: pm.act_available_date || null, job_name: jobName, notes: poNotes(pm), lines: [] })
    if (error || !po) return null
    await supabase.from('permits').update({ po_id: po.id, updated_at: new Date().toISOString() }).eq('id', pm.id)
    return { po_id: po.id, po_number: po.po_number, po_status: po.status }
  }
  async function setVendor(pm, vendorId) {
    await savePermit(pm.id, { act_vendor_id: vendorId || null })
    if (pm.po_id) await updatePurchaseOrder(orgId, pm.po_id, { vendor_id: vendorId || null })
  }
  // The office has called/emailed the order in: mark the PO ordered and date it.
  async function markOrdered(pm) {
    if (!pm.act_vendor_id) { alert('Pick the vendor first.'); return }
    setSaving(true)
    const today = new Date().toISOString().slice(0, 10)
    await updatePurchaseOrder(orgId, pm.po_id, { status: 'ordered', ordered_at: new Date().toISOString(), vendor_id: pm.act_vendor_id, expected_at: pm.act_available_date || null, notes: poNotes(pm) })
    await savePermit(pm.id, { order_date: pm.order_date || today })
    setPermitLocal(pm.id, { po_status: 'ordered' })
    setSaving(false)
  }

  // ---- file upload to the active-package bucket ----
  async function uploadDoc(pm, kind, file, pathField) {
    setSaving(true)
    const path = `${orgId}/${pkg.id}/${kind}-${pm.id}.pdf`
    const up = await supabase.storage.from('permit-packages').upload(path, file, { upsert: true, contentType: 'application/pdf' })
    if (up.error) { setSaving(false); alert(up.error.message); return }
    await savePermit(pm.id, { [pathField]: path })
    setSaving(false)
  }
  // Print: open the PDF in a new tab (print from there on any printer). Show: open it inside Journey.
  async function signed(bucket, path) {
    const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 600)
    return data?.signedUrl || null
  }
  // Save a form filled in Journey as this system's completed application.
  async function saveFilledApplication(pm, blob) {
    const path = `${orgId}/${pkg.id}/application-${pm.id}.pdf`
    const up = await supabase.storage.from('permit-packages').upload(path, blob, { upsert: true, contentType: 'application/pdf' })
    if (up.error) throw new Error(up.error.message)
    await savePermit(pm.id, { application_doc_path: path })
    setFiller(null)
    showDoc(path, `Permit application — ${pm.system_label || ''}`)
  }
  async function saveFilledNoc(pm, blob) {
    const path = `${orgId}/${pkg.id}/noc-${pm.id}.pdf`
    const up = await supabase.storage.from('permit-packages').upload(path, blob, { upsert: true, contentType: 'application/pdf' })
    if (up.error) throw new Error(up.error.message)
    await savePermit(pm.id, { noc_doc_path: path })
    setNocFiller(null)
    showDoc(path, `Notice of Commencement — ${pm.system_label || ''}`)
  }
  async function viewDoc(path) { const u = await signed('permit-packages', path); if (u) window.open(u, '_blank') }
  async function showDoc(path, title, bucket = 'permit-packages') { const u = await signed(bucket, path); if (u) setViewer({ url: u, title }) }

  async function callAction(action, okMsg) {
    setSaving(true)
    const { data, error } = await supabase.functions.invoke('permit-package-actions', { body: { package_id: pkg.id, action } })
    setSaving(false)
    if (error) {
      let msg = error.message
      try { const j = await error.context.json(); if (j?.error) msg = j.error } catch (_) {}
      alert(msg); return null
    }
    if (data?.error) { alert(data.error); return null }
    if (okMsg) alert(okMsg)
    await load()
    return data
  }

  // ---- Step 2: open the install job's form, creating the job from the estimate if needed ----
  async function openJobForm() {
    let id = estimate?.spawned_job_id || estimate?.converted_to_job_id || pkg.job_id
    if (!id) {
      if (!pkg.estimate_id) { alert('This package has no estimate to build the job from.'); return }
      setSaving(true)
      const { data, error } = await supabase.rpc('convert_system_estimate_to_job', { p_estimate_id: pkg.estimate_id })
      setSaving(false)
      if (error || !data) { alert(error?.message || 'Could not create the install job.'); return }
      id = data
      await supabase.from('permit_packages').update({ job_id: id, updated_at: new Date().toISOString() }).eq('id', pkg.id)
    }
    nav(`/jobs?job=${id}&edit=1`)
  }

  // Entering the install date schedules the install job: date set, status Scheduled.
  // Entering it here is the office releasing the install (same as the Calendar's "release anyway").
  async function scheduleInstall(date) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(date.slice(0, 4)) < 2000) return
    await supabase.from('permit_packages').update({ confirmed_job_date: date, updated_at: new Date().toISOString() }).eq('id', pkg.id)
    let id = estimate?.spawned_job_id || estimate?.converted_to_job_id || pkg.job_id
    setSaving(true)
    if (!id && pkg.estimate_id) {
      const { data, error } = await supabase.rpc('convert_system_estimate_to_job', { p_estimate_id: pkg.estimate_id })
      if (error || !data) { setSaving(false); alert(error?.message || 'Could not create the install job.'); return }
      id = data
    }
    if (!id) { setSaving(false); return }
    const patch = { job_date: date, date_pending: false }
    if (!job?.status || job.status === 'unscheduled') patch.status = 'scheduled'
    const { error } = await supabase.from('jobs').update(patch).eq('id', id)
    await supabase.from('permit_packages').update({ job_id: id }).eq('id', pkg.id)
    setSaving(false)
    if (error) { alert(error.message); return }
    setPkg((p) => ({ ...p, job_id: id, confirmed_job_date: date }))
    const { data: j } = await supabase.from('jobs').select('id, job_number, status, job_date').eq('id', id).single()
    setJob(j)
    if (!estimate?.spawned_job_id && !estimate?.converted_to_job_id) setEstimate((e) => (e ? { ...e, spawned_job_id: id } : e))
  }

  // ---- Step 2: confirm/schedule the (already spawned) job ----
  async function confirmJob() {
    const jobId = estimate?.spawned_job_id || estimate?.converted_to_job_id || pkg.job_id
    setSaving(true)
    await supabase.from('permit_packages').update({ job_id: jobId || null, confirmed_job_date: pkg.confirmed_job_date || null, current_step: Math.max(pkg.current_step, 3), updated_at: new Date().toISOString() }).eq('id', pkg.id)
    if (jobId && pkg.confirmed_job_date) await supabase.from('jobs').update({ job_date: pkg.confirmed_job_date, date_pending: false, ...(!job?.status || job.status === 'unscheduled' ? { status: 'scheduled' } : {}) }).eq('id', jobId)
    setPkg({ ...pkg, job_id: jobId, current_step: Math.max(pkg.current_step, 3) })
    setSaving(false)
  }

  // ---- Step 5: pick (or change) the building authority from the ones on file ----
  async function chooseAuthority(id) {
    const v = id || null
    setSaving(true)
    await supabase.from('permit_packages').update({ building_authority_id: v, updated_at: new Date().toISOString() }).eq('id', pkg.id)
    await supabase.from('permits').update({ building_authority_id: v }).eq('package_id', pkg.id)
    if (pkg.estimate_id) await supabase.from('invoices').update({ building_authority_id: v }).eq('id', pkg.estimate_id)
    let a = null
    if (v) { const { data } = await supabase.from('building_authorities').select('*').eq('id', v).single(); a = data }
    setAuthority(a)
    setPkg((p) => ({ ...p, building_authority_id: v, _formChoice: undefined }))
    setPermits((ps) => ps.map((x) => ({ ...x, building_authority_id: v })))
    setSaving(false)
  }

  // ---- Step 4: appraiser data -> property ----
  async function saveProperty(patch) {
    setSaving(true)
    await supabase.from('properties').update(patch).eq('id', property.id)
    setProperty({ ...property, ...patch })
    setSaving(false)
  }

  // Property card: upload the card (PDF or picture) and have Quincy read it. Quincy only fills the
  // boxes; nothing is saved until someone checks them and moves on (Next saves the property).
  async function readPropertyCard(file) {
    if (!file || !property) return
    if (!/pdf|image\//.test(file.type || '') && !/\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name || '')) { setCardErr('Use a PDF or a picture of the property card.'); return }
    setCardBusy(true); setCardErr('')
    const ext = (file.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z]/g, '') || 'pdf'
    const path = `${property.org_id}/properties/${property.id}/property-card-${Date.now()}.${ext}`
    const up = await supabase.storage.from('job-photos').upload(path, file, { upsert: true, contentType: file.type || undefined })
    if (up.error) { setCardBusy(false); setCardErr(up.error.message); return }
    await runCardRead(path, file.name)
  }
  // Quincy reads the saved card and the results are saved on the property right away (still editable),
  // so a page refresh never loses them.
  async function runCardRead(path, name) {
    setCardBusy(true); setCardErr('')
    const { data, error } = await supabase.functions.invoke('property-card-read', { body: { property_id: property.id, file_path: path, file_name: name || 'Property card' } })
    setCardBusy(false)
    let msg = data?.error
    if (!msg && error) { try { msg = (await error.context.json())?.error } catch (_) { msg = error.message } }
    if (msg || !data?.fields) { setCardErr(msg || 'Quincy couldn’t read that card.'); return }
    setProperty((p) => ({ ...p, ...data.fields, property_card_path: path }))
    setCardRead({ filled: new Set(Object.keys(data.fields)), unsure: new Set(data.unsure || []), note: data.note || '' })
    const { error: saveErr } = await supabase.from('properties').update(data.fields).eq('id', property.id)
    if (saveErr) setCardErr('Quincy filled the boxes, but they did not save: ' + saveErr.message)
  }
  function viewPropertyCard() { return showDoc(property.property_card_path, 'Property card', 'job-photos') }
  // A box Quincy is unsure of shows amber until someone edits it.
  const cardWarn = (f) => !!(cardRead && cardRead.unsure.has(f))
  const editProp = (f, v) => { setProperty({ ...property, [f]: v }); if (cardRead?.filled.has(f)) { const filled = new Set(cardRead.filled); filled.delete(f); const unsure = new Set(cardRead.unsure); unsure.delete(f); setCardRead({ ...cardRead, filled, unsure }) } }

  async function reloadInspections() {
    const { data } = await supabase.from('permit_inspections').select('*').eq('package_id', packageId).order('created_at')
    setInspections(data || [])
  }
  async function markInstallComplete() {
    if (!window.confirm('Mark the install complete for permitting? This lets you schedule inspections. It does NOT change the install job\'s status in dispatch.')) return
    setSaving(true)
    const ts = new Date().toISOString()
    await supabase.from('permit_packages').update({ install_completed_at: ts, updated_at: ts }).eq('id', pkg.id)
    setPkg((x) => ({ ...x, install_completed_at: ts })); setSaving(false)
  }
  async function undoInstallComplete() {
    setSaving(true)
    await supabase.from('permit_packages').update({ install_completed_at: null, updated_at: new Date().toISOString() }).eq('id', pkg.id)
    setPkg((x) => ({ ...x, install_completed_at: null })); setSaving(false)
  }
  async function scheduleInspection(pm, date, isReschedule) {
    if (!date) return
    setSaving(true)
    await supabase.from('permit_inspections').insert({ org_id: orgId, permit_id: pm.id, package_id: pkg.id, job_id: job?.id || null, scheduled_date: date, result: 'pending', is_reschedule: !!isReschedule })
    await reloadInspections(); setSaving(false)
  }
  async function setInspectionResult(insp, result) {
    setSaving(true)
    await supabase.from('permit_inspections').update({ result }).eq('id', insp.id)
    if (result === 'pass') {
      await supabase.from('permits').update({ finaled: true, status: 'closed', updated_at: new Date().toISOString() }).eq('id', insp.permit_id)
      // if every permit in the package is now finaled, complete the package
      const { data: prm } = await supabase.from('permits').select('id, finaled').eq('package_id', pkg.id)
      if ((prm || []).length && prm.every((x) => x.finaled)) {
        await supabase.from('permit_packages').update({ status: 'complete', updated_at: new Date().toISOString() }).eq('id', pkg.id)
        setPkg({ ...pkg, status: 'complete' })
      }
      setPermits((ps) => ps.map((x) => (x.id === insp.permit_id ? { ...x, finaled: true, status: 'closed' } : x)))
    }
    await reloadInspections(); setSaving(false)
  }

  async function cancelPackage() {
    if (!window.confirm('Cancel this permit package? It will be removed from the permitting board. This does not delete the estimate or the job.')) return
    setSaving(true)
    await supabase.from('permit_packages').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', pkg.id)
    // Release any PO number that was held but never ordered.
    for (const pm of permits) if (pm.po_id && (!pm.po_status || pm.po_status === 'draft')) await updatePurchaseOrder(orgId, pm.po_id, { status: 'cancelled' })
    setSaving(false)
    nav('/permits')
  }

  if (loading) return <div style={{ maxWidth: 1100, margin: '0 auto' }}><p style={{ color: 'var(--mist)' }}>Loading…</p></div>
  if (!pkg) return <div style={{ maxWidth: 1100, margin: '0 auto' }}><p>Package not found. <Link to="/permits">Back to Permits</Link></p></div>

  const cur = pkg.current_step
  const jobId = estimate?.spawned_job_id || estimate?.converted_to_job_id || pkg.job_id
  const propAddr = property ? [property.street_address, property.city, [property.state, property.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') : ''
  const multi = permits.length > 1

  // A permit field: shows the actual value, else what the estimate asked for; saves when you leave the box.
  // Property appraiser for THIS address: match the property's county to the company's county list.
  const normCounty = (n) => String(n || '').toLowerCase().replace(/\s+county$/, '').replace(/[^a-z]/g, '')
  const propCounty = property?.county ? orgCounties.find((c) => c.is_active !== false && normCounty(c.name) === normCounty(property.county)) : null
  const propCountyName = property?.county ? `${String(property.county).replace(/\s+county$/i, '')} County` : ''
  // Backup for Step 5: which building department issues permits for this address.
  const nocCounty = (propCounty && orgCounties.find((c) => c.id === propCounty.id)?.noc_form_path ? orgCounties.find((c) => c.id === propCounty.id) : null) || county
  const permitSearchUrl = property?.street_address
    ? 'https://www.google.com/search?q=' + encodeURIComponent(`which building department issues HVAC permits for ${[property.street_address, property.city, property.state, property.zip].filter(Boolean).join(' ')}${propCountyName ? ' ' + propCountyName : ''}`)
    : undefined
  const appraiserSearchUrl = property?.street_address
    ? 'https://www.google.com/search?q=' + encodeURIComponent(`${propCountyName || ''} ${property.state || ''} property appraiser ${[property.street_address, property.city, property.zip].filter(Boolean).join(' ')}`.trim())
    : undefined

  const pIn = (pm, field, reqField, extra = {}) => (
    <input style={fieldIn} value={pm[field] ?? (reqField ? pm[reqField] || '' : '')} placeholder="—" {...extra}
      onChange={(e) => setPermitLocal(pm.id, { [field]: e.target.value })}
      onBlur={(e) => savePermit(pm.id, { [field]: e.target.value === '' ? null : e.target.value })} />
  )
  // A property field (Step 4): Quincy may fill it from the property card; Confirm saves them all.
  const prIn = (f, extra = {}) => (
    <input style={fieldIn} value={property?.[f] ?? ''} placeholder="—" {...extra} onChange={(e) => editProp(f, e.target.value)} />
  )
  const PT = (label, f, opts = {}) => <Tile label={label} kind="agent" warn={cardWarn(f)} span={opts.span}>{prIn(f, opts.input)}</Tile>
  const sel = (value, onChange, options) => (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} style={{ ...fieldIn, cursor: 'pointer' }}>
      <option value="">—</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  )

  // Step 5: which version of the application this authority uses.
  const formChoices = [
    authority?.blank_form_path && { key: 'pdf', label: 'Blank PDF' },
    authority?.online_form_url && { key: 'web', label: 'Website form' },
  ].filter(Boolean)
  const formChoice = pkg._formChoice || formChoices[0]?.key || ''
  function openApplicationForm() {
    if (formChoice === 'web') window.open(linkUrl(authority.online_form_url), '_blank')
    else if (formChoice === 'pdf') { const { data } = supabase.storage.from('org-logos').getPublicUrl(authority.blank_form_path); if (data?.publicUrl) setViewer({ url: data.publicUrl, title: `${authority.name} — blank application` }) }
  }

  // Step 8 finish: file the permit, AHRI and NOC to the customer's record (the AHRI also shows in
  // their Customer App), then close out prep.
  async function finishPrep() {
    setSaving(true)
    const filed = pkg.copied_to_permanent_at ? true : !!(await callAction('archive', null))
    await supabase.from('permit_packages').update({ current_step: Math.max(pkg.current_step, 9), updated_at: new Date().toISOString() }).eq('id', pkg.id)
    setSaving(false)
    alert(filed ? 'Permit prep complete. The permit and AHRI are filed on the customer\'s record. Inspections open once the install is complete.' : 'Permit prep complete. Inspections open once the install is complete.')
    nav('/permits')
  }

  return (
    <div style={{ background: PAGE, borderRadius: 14, padding: '18px 22px 8px', maxWidth: 1180, margin: '0 auto' }}>
      {viewer && <DocViewer doc={viewer} onClose={() => setViewer(null)} />}
      {filler && authority?.blank_form_path && (
        <PermitFormFiller
          title={`${authority.name} — permit application${multi ? ' · ' + (filler.system_label || '') : ''}`}
          formUrl={supabase.storage.from('org-logos').getPublicUrl(authority.blank_form_path).data.publicUrl}
          map={authority.blank_form_map || null}
          setup={{ kind: 'authority', id: authority.id }}
          onMapSaved={(m) => setAuthority((a) => (a ? { ...a, blank_form_map: m } : a))}
          facts={buildFacts({ customer, property, org, estimate, permit: filler })}
          onClose={() => setFiller(null)}
          onSave={(blob) => saveFilledApplication(filler, blob)} />
      )}
      {nocFiller && nocCounty?.noc_form_path && (
        <PermitFormFiller
          title={`${nocCounty.name} — Notice of Commencement${multi ? ' · ' + (nocFiller.system_label || '') : ''}`}
          formUrl={supabase.storage.from('org-logos').getPublicUrl(nocCounty.noc_form_path).data.publicUrl}
          map={nocCounty.noc_form_map || null}
          setup={{ kind: 'county', id: nocCounty.id }}
          onMapSaved={(m) => { setOrgCounties((cs) => cs.map((c) => (c.id === nocCounty.id ? { ...c, noc_form_map: m } : c))); setCounty((c) => (c && c.id === nocCounty.id ? { ...c, noc_form_map: m } : c)) }}
          facts={buildFacts({ customer, property, org, estimate, permit: nocFiller })}
          onClose={() => setNocFiller(null)}
          onSave={(blob) => saveFilledNoc(nocFiller, blob)} />
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <Link to="/permits" style={{ fontSize: 13, color: '#1B5E96', textDecoration: 'none', fontWeight: 700 }}>← Permits</Link>
          <h2 style={{ margin: '4px 0 0', fontSize: 30, color: NAVY }}>{estimate?.invoice_number || 'Permit Package'} - {customer?.display_name || ''}</h2>
          <div style={{ fontSize: 13, color: '#2C4A6B', marginTop: 2 }}>{propAddr}{authority ? `  ·  ${authority.name}` : '  ·  no building authority set'}</div>
        </div>
        <button type="button" style={{ fontSize: 12, padding: '6px 12px', borderRadius: 8, background: '#fff', color: '#B5462F', border: '1px solid rgba(181,70,47,0.4)', fontWeight: 700, cursor: 'pointer' }} disabled={saving} onClick={cancelPackage}>Cancel package</button>
      </div>

      {/* STEP 1 — Order equipment / verify availability (from the approved estimate) */}
      <StepCard n={1} current={cur} title="Order Equipment / Verify Availability" onNext={() => advance(2)} saving={saving}
        extra={<button type="button" style={navyBtn} onClick={addSystem}>+ Add another system</button>}>
        {permits.map((pm) => {
          const info = pm.req_brand ? vendorBrandMap[(pm.req_brand || '').trim().toUpperCase()] : null
          const carrierIds = info ? info.ids : []
          return (
            <div key={pm.id} style={{ marginBottom: 14 }}>
              <div style={sysLabel}>{pm.system_label || 'System 1'}</div>
              {!estimateHasEquipment && <div style={{ background: '#FFE9B8', color: '#6B4A00', border: '1px solid #E0A526', borderRadius: 8, padding: '7px 12px', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>The approved estimate doesn't list model or AHRI numbers, so Quincy had nothing to fill in. Type them in the boxes below.</div>}
              <div style={grid6}>
                <Tile label="AHRI #">{pIn(pm, 'act_ahri', 'req_ahri')}</Tile>
                <Tile label="Brand"><div style={{ ...fieldIn }}>{pm.req_brand || '—'}</div></Tile>
                <Tile label="Furnace or Pkg Unit">{pIn(pm, 'act_furnace_model', 'req_furnace_model')}</Tile>
                <Tile label="AH / Cased Coil">{pIn(pm, 'act_ahu_model', 'req_ahu_model')}</Tile>
                <Tile label="Condensing Unit">{pIn(pm, 'act_condenser_model', 'req_condenser_model')}</Tile>
                <Tile label="Order Date" kind="manual">{pIn(pm, 'order_date', null, { type: 'date' })}</Tile>
                <Tile label="Vendor" title={info?.preferred ? `Preferred vendor for ${pm.req_brand}` : ''}>
                  <select style={{ ...fieldIn, cursor: 'pointer' }} value={pm.act_vendor_id || ''} onChange={(e) => setVendor(pm, e.target.value)}>
                    <option value="">—</option>
                    {vendors.filter((v) => carrierIds.includes(v.id)).map((v) => <option key={v.id} value={v.id}>{info?.preferred === v.id ? '★ ' : ''}{v.name}</option>)}
                    {vendors.filter((v) => !carrierIds.includes(v.id)).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </Tile>
                <Tile label="PO #">
                  <div style={{ ...fieldIn, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <b>{pm.po_number || '…'}</b>
                    {pm.po_id && (pm.po_status && pm.po_status !== 'draft'
                      ? <span style={{ fontSize: 11, fontWeight: 800, color: '#1B7A3E' }}>ORDERED ✓</span>
                      : <button type="button" disabled={saving} onClick={() => markOrdered(pm)} style={{ fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 6, border: 'none', background: NAVY, color: '#fff', cursor: 'pointer' }}>MARK ORDERED</button>)}
                  </div>
                </Tile>
                <Tile label="How Ordered" kind="manual">{sel(pm.how_ordered, (v) => savePermit(pm.id, { how_ordered: v || null }), ['Phone', 'Email', 'Vendor website', 'At the counter', 'Rep / in person'])}</Tile>
                <Tile label="Availability Date" kind="manual">{pIn(pm, 'act_available_date', null, { type: 'date' })}</Tile>
                <Tile label="Received" kind="manual">{pIn(pm, 'received_date', null, { type: 'date' })}</Tile>
                <Tile label="Invoice Amount" kind="manual">{pIn(pm, 'act_cost', null, { type: 'number', step: '0.01', placeholder: '$' })}</Tile>
              </div>
            </div>
          )
        })}
      </StepCard>

      {/* STEP 2 — Job / verify with customer */}
      <StepCard n={2} current={cur} title="Job / Verify With Customer" onNext={confirmJob} saving={saving}>
        <div style={grid6}>
          <TileButton label={jobId ? `Job form${job?.job_number ? ' #' + job.job_number : ''}` : 'Create install job'} kind="manual" disabled={saving} onClick={openJobForm} />
          <Tile label="Customer Phone" warn={!customer?.primary_phone && !customer?.secondary_phone}>
            <div style={{ ...fieldIn, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {[customer?.primary_phone, customer?.secondary_phone].filter(Boolean).map((ph) => (
                <a key={ph} href={`tel:${ph}`} title="Call with Journey Phone"
                  onClick={(e) => { if (journeyPhoneReady()) { e.preventDefault(); dialWithJourneyPhone(ph) } }}
                  style={{ color: '#0F4C81', fontWeight: 800, textDecoration: 'underline' }}>📞 {ph}</a>
              ))}
              {!customer?.primary_phone && !customer?.secondary_phone && <span>No phone on the customer's record</span>}
            </div>
          </Tile>
          <Tile label="Job Status"><div style={fieldIn}>{job?.status ? job.status.replace(/_/g, ' ') : jobId ? 'linked' : 'no job yet'}</div></Tile>
          <Tile label="Install Date" kind="manual"><input type="date" style={fieldIn} value={pkg.confirmed_job_date || ''} onChange={(e) => { const v = e.target.value; setPkg({ ...pkg, confirmed_job_date: v }); if (v && v !== (job?.job_date || '')) scheduleInstall(v) }} /></Tile>
        </div>
      </StepCard>

      {/* STEP 3 — AHRI verification / certificate */}
      <StepCard n={3} current={cur} title="AHRI Verification / Certificate" onNext={() => advance(4)} saving={saving}>
        {permits.map((pm) => (
          <div key={pm.id} style={{ marginBottom: multi ? 12 : 0 }}>
            {multi && <div style={sysLabel}>{pm.system_label}</div>}
            <div style={grid6}>
              <Tile label="AHRI #">{pIn(pm, 'act_ahri', 'req_ahri')}</Tile>
              <TileButton label="Open AHRI Directory" kind="agent" href={AHRI_URL} />
              <TileButton label={pm.ahri_cert_path ? 'Replace in Journey' : 'Save to Journey'} kind="manual" file accept="application/pdf" onFile={(f) => uploadDoc(pm, 'ahri', f, 'ahri_cert_path')} done={!!pm.ahri_cert_path} />
              <TileButton label="Show in window" kind="manual" disabled={!pm.ahri_cert_path} onClick={() => showDoc(pm.ahri_cert_path, `AHRI certificate — ${pm.system_label || ''}`)} />
            </div>
          </div>
        ))}
      </StepCard>

      {/* STEP 4 — Property appraiser / property card */}
      <StepCard n={4} current={cur} title="Property Appraiser / Property Card" saving={saving}
        subtitle={cardBusy ? 'Quincy is reading the property card…' : cardRead ? `Quincy filled ${cardRead.filled.size} boxes from the card${cardRead.unsure.size ? '; amber boxes need a second look' : ''}.${cardRead.note ? ' ' + cardRead.note : ''}` : 'Save the property card to Journey and Quincy fills in the boxes. Drop it anywhere on this step.'}
        onNext={async () => { await saveProperty({ prime_key: property.prime_key || null, parcel_number: property.parcel_number || null, legal_sec: property.legal_sec || null, legal_twp: property.legal_twp || null, legal_rge: property.legal_rge || null, legal_unit: property.legal_unit || null, legal_blk: property.legal_blk || null, legal_lot: property.legal_lot || null, plat_book: property.plat_book || null, plat_page: property.plat_page || null, subdivision: property.subdivision || null, appraiser_owner_name: property.appraiser_owner_name || null, appraiser_owner_address: property.appraiser_owner_address || null, appraiser_owner_csz: property.appraiser_owner_csz || null, appraiser_owner_phone: property.appraiser_owner_phone || null, appraiser_owner_email: property.appraiser_owner_email || null, legal_description: property.legal_description || null, year_built: property.year_built ? Number(property.year_built) || null : null, heated_sqft: property.heated_sqft ? Number(property.heated_sqft) || null : null, land_use: property.land_use || null }); setCardRead(null); advance(5) }}>
        {property ? (
          <div onDragOver={(e) => { e.preventDefault(); setCardDrag(true) }} onDragLeave={() => setCardDrag(false)}
            onDrop={(e) => { e.preventDefault(); setCardDrag(false); readPropertyCard(e.dataTransfer.files?.[0]) }}
            style={{ borderRadius: 8, outline: cardDrag ? '3px dashed #fff' : 'none', outlineOffset: 6 }}>
            <div style={{ ...grid6, marginBottom: 14 }}>
              <Tile label="County" warn={!property.county}><input style={fieldIn} value={property.county || ''} placeholder="Looking up…" onChange={(e) => editProp('county', e.target.value)} onBlur={(e) => saveProperty({ county: e.target.value.trim() || null })} /></Tile>
              {propCounty?.property_appraiser_url
                ? <TileButton label={`${propCountyName} Property Search`} kind="agent" href={linkUrl(propCounty.property_appraiser_url)} />
                : <TileButton label={property.county ? `Add ${propCountyName} search link` : 'County search link'} kind="manual" disabled={!property.county} onClick={() => nav('/property-appraisers')} />}
              <TileButton label="Backup: web search" kind="agent" href={appraiserSearchUrl} disabled={!property.street_address} />
              <TileButton label={cardBusy ? 'Quincy is reading…' : property.property_card_path ? 'Replace in Journey' : 'Save to Journey'} kind="manual" file accept="application/pdf,image/*" disabled={cardBusy} onFile={readPropertyCard} done={!!property.property_card_path} />
              <TileButton label="Show in window" kind="manual" disabled={!property.property_card_path} onClick={viewPropertyCard} />
              {property.property_card_path && <TileButton label={cardBusy ? 'Quincy is reading…' : 'Quincy: read again'} kind="agent" disabled={cardBusy} onClick={() => runCardRead(property.property_card_path)} />}
            </div>
            {cardErr && <div style={{ background: '#FDECEC', color: '#9B1C1C', borderRadius: 8, padding: '7px 12px', marginBottom: 12, fontSize: 13 }}>{cardErr}</div>}
            <div style={grid6}>
              {PT('Prime Key', 'prime_key')}
              {PT('Parcel #', 'parcel_number')}
              {PT('Property Owner', 'appraiser_owner_name')}
              {PT('Owner Address', 'appraiser_owner_address')}
              {PT('Owner City, State, Zip', 'appraiser_owner_csz')}
              {PT('Subdivision', 'subdivision')}
              {PT('Sec', 'legal_sec')}
              {PT('Twp', 'legal_twp')}
              {PT('Rge', 'legal_rge')}
              {PT('Plat Book', 'plat_book')}
              {PT('Page', 'plat_page')}
              {PT('Lot', 'legal_lot')}
              {PT('Block', 'legal_blk')}
              {PT('Unit', 'legal_unit')}
              {PT('Year Built', 'year_built', { input: { inputMode: 'numeric' } })}
              {PT('Heated Sq Ft', 'heated_sqft', { input: { inputMode: 'numeric' } })}
              {PT('Land Use', 'land_use', { span: 2 })}
              <Tile label="Legal Description" kind="agent" warn={cardWarn('legal_description')} span={6}>
                <textarea style={{ ...fieldIn, textAlign: 'left', fontWeight: 600, minHeight: 40, resize: 'vertical' }} value={property.legal_description || ''} onChange={(e) => editProp('legal_description', e.target.value)} placeholder="—" />
              </Tile>
              <Tile label="Owner Phone (if not the customer)" kind="manual" span={2}><input style={fieldIn} value={property.appraiser_owner_phone || ''} onChange={(e) => setProperty({ ...property, appraiser_owner_phone: e.target.value })} placeholder="—" /></Tile>
              <Tile label="Owner Email (if not the customer)" kind="manual" span={2}><input style={fieldIn} value={property.appraiser_owner_email || ''} onChange={(e) => setProperty({ ...property, appraiser_owner_email: e.target.value })} placeholder="—" /></Tile>
            </div>
          </div>
        ) : <p style={{ color: '#fff' }}>No property on the estimate.</p>}
      </StepCard>

      {/* STEP 5 — Apply for permit */}
      <StepCard n={5} current={cur} title="Apply for Permit" onNext={() => advance(6)} saving={saving}>
        <div style={grid6}>
          <Tile label="Building Authority" warn={!authority}>
            <select style={{ ...fieldIn, cursor: 'pointer', fontSize: 12.5 }} value={authority?.id || ''} disabled={saving} onChange={(e) => chooseAuthority(e.target.value)}>
              <option value="">{authority ? '—' : 'Choose the authority…'}</option>
              <AuthorityOptions authorities={orgAuthorities} firstCountyName={propCountyName} />
            </select>
            {authority?.phone && <a href={`tel:${authority.phone}`} style={{ ...fieldIn, fontSize: 11.5, fontWeight: 600, textDecoration: 'none' }}>{authority.phone}{authority.phone_extension ? ' x' + authority.phone_extension : ''}</a>}
          </Tile>
          <Tile label="Blank PDF or Website Form">
            {formChoices.length === 0
              ? <Link to="/permit-forms" style={{ ...fieldIn, fontSize: 12, textDecoration: 'underline' }}>Add a form</Link>
              : <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <select style={{ ...fieldIn, cursor: 'pointer', fontSize: 12.5 }} value={formChoice} onChange={(e) => setPkg({ ...pkg, _formChoice: e.target.value })}>
                    {formChoices.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                  <button type="button" onClick={openApplicationForm} style={{ border: `1.5px solid ${NAVY}`, background: '#fff', borderRadius: 6, fontWeight: 800, fontSize: 11, padding: '2px 6px', cursor: 'pointer', color: NAVY }}>Open</button>
                </div>}
          </Tile>
          <TileButton label="Backup: web search" kind="agent" href={permitSearchUrl} disabled={!property?.street_address} />
          <TileButton label={pkg.application_sent_at ? `Emailed ${fmtDate(pkg.application_sent_at)}` : authority?.email ? 'Email package' : 'No authority email'} kind="agent"
            disabled={saving || !authority?.email || !permits.some((pm) => pm.application_doc_path)}
            onClick={() => callAction('authority', 'Application package emailed to the building authority.')} done={!!pkg.application_sent_at} />
        </div>
        {permits.map((pm) => (
          <div key={pm.id} style={{ marginTop: 14 }}>
            <div style={sysLabel}>Completed application{multi ? ` — ${pm.system_label}` : ''}</div>
            <div style={grid6}>
              {authority?.blank_form_path
                ? <TileButton label={pm.application_doc_path ? 'Fill in Journey again' : 'Fill in Journey'} kind="agent" onClick={() => setFiller(pm)} />
                : <TileButton label="Add blank form to fill" kind="agent" onClick={() => nav('/permit-forms')} />}
              <TileButton label={pm.application_doc_path ? 'Replace in Journey' : 'Save to Journey'} kind="manual" file accept="application/pdf" onFile={(f) => uploadDoc(pm, 'application', f, 'application_doc_path')} done={!!pm.application_doc_path} />
              <TileButton label="Show in window" kind="manual" disabled={!pm.application_doc_path} onClick={() => showDoc(pm.application_doc_path, `Permit application — ${pm.system_label || ''}`)} />
            </div>
          </div>
        ))}
        {authority && (routeSummary(authority) || authority.prerequisite || authority.needs_verification || authority.hvac_filing_url) && (
          <div style={{ marginTop: 12, background: '#fff', borderRadius: 10, padding: '10px 14px', color: NAVY, fontSize: 13, lineHeight: 1.5 }}>
            <div style={{ fontWeight: 800, marginBottom: 2 }}>How {authority.name} handles permits</div>
            {routeSummary(authority) && <div>{routeSummary(authority)}</div>}
            {authority.filing_office && authority.filing_office !== authority.name && <div>Where to file: {authority.filing_office}</div>}
            {authority.prerequisite && <div><strong>First:</strong> {authority.prerequisite}</div>}
            {authority.hvac_filing_url && <div><a href={linkUrl(authority.hvac_filing_url)} target="_blank" rel="noreferrer" style={{ color: NAVY, fontWeight: 700 }}>HVAC filing instructions ↗</a>{authority.hvac_filing_note ? ` (${authority.hvac_filing_note})` : ''}</div>}
            {authority.needs_verification && <div style={{ marginTop: 4, color: '#8A5A00', fontWeight: 700 }}>Needs verification: {authority.research_status || 'confirm this office before filing'}. <Link to="/building-authorities" style={{ color: '#8A5A00' }}>Open Building Authorities</Link></div>}
          </div>
        )}
      </StepCard>

      {/* STEP 6 — Notice of Commencement (filed per county) */}
      <StepCard n={6} current={cur} title="Apply for Notice of Commencement" onNext={() => advance(7)} saving={saving}>
        {(() => {
          const total = Number(estimate?.job_total || 0)
          const byPrice = total >= nocThreshold
          const nocRequired = byPrice || !!authority?.noc_required
          if (!nocRequired) return <div style={{ color: '#fff', fontSize: 14 }}>Estimate {money(total)} is below the {money(nocThreshold)} threshold, so a Notice of Commencement isn’t required. Confirm to move on.</div>
          const anyNoc = permits.some((pm) => pm.noc_doc_path)
          const recorder = nocCounty?.recorder_vendor_id ? (vendors.find((v) => v.id === nocCounty.recorder_vendor_id)?.name || '') : ''
          return (
            <>
              <div style={{ color: '#fff', fontSize: 13.5, marginBottom: 12, fontWeight: 600 }}>{byPrice ? `Estimate ${money(total)} is at or above the ${money(nocThreshold)} threshold, so a Notice of Commencement is required.` : 'This authority requires a Notice of Commencement regardless of price.'}</div>
              <div style={{ ...grid6, marginBottom: 12 }}>
                {nocCounty?.noc_form_path
                  ? <TileButton label={`Blank NOC — ${nocCounty.name}`} kind="agent" onClick={() => { const { data } = supabase.storage.from('org-logos').getPublicUrl(nocCounty.noc_form_path); if (data?.publicUrl) setViewer({ url: data.publicUrl, title: `${nocCounty.name} — blank Notice of Commencement` }) }} />
                  : <TileButton label="Add blank NOC to fill" kind="manual" onClick={() => nav('/permit-forms')} />}
                <Tile label="Recorder"><div style={{ ...fieldIn, fontSize: 12.5 }}>{recorder || 'None set on county'}</div></Tile>
                <TileButton label={`Send ${multi ? 'all NOCs' : 'NOC'} to recorder`} kind="agent" disabled={saving || !anyNoc || !recorder} onClick={() => callAction('recorder', 'NOC emailed to the recorder for recording.')} done={permits.some((pm) => pm.noc_sent_at)} />
              </div>
              {permits.map((pm) => (
                <div key={pm.id} style={{ marginBottom: multi ? 12 : 0 }}>
                  {multi && <div style={sysLabel}>{pm.system_label}</div>}
                  <div style={grid6}>
                    {nocCounty?.noc_form_path && <TileButton label={pm.noc_doc_path ? 'Fill in Journey again' : 'Fill in Journey'} kind="agent" onClick={() => setNocFiller(pm)} />}
                    <Tile label="Date Notarized" kind="manual">{pIn(pm, 'noc_notarized_date', null, { type: 'date' })}</Tile>
                    <TileButton label={pm.noc_doc_path ? 'Replace in Journey' : 'Save to Journey'} kind="manual" file accept="application/pdf" onFile={(f) => uploadDoc(pm, 'noc', f, 'noc_doc_path')} done={!!pm.noc_doc_path} />
                    <TileButton label="Show in window" kind="manual" disabled={!pm.noc_doc_path} onClick={() => showDoc(pm.noc_doc_path, `Notice of Commencement — ${pm.system_label || ''}`)} />
                    {pm.noc_sent_at && <Tile label="Sent to Recorder"><div style={fieldIn}>{fmtDate(pm.noc_sent_at)}</div></Tile>}
                  </div>
                </div>
              ))}
            </>
          )
        })()}
      </StepCard>

      {/* STEP 7 — Receive & record permit */}
      <StepCard n={7} current={cur} title="Receive & Record Permit" onNext={() => advance(8)} saving={saving}>
        {permits.map((pm) => (
          <div key={pm.id} style={{ marginBottom: multi ? 12 : 0 }}>
            {multi && <div style={sysLabel}>{pm.system_label}</div>}
            <div style={grid6}>
              <Tile label="Date Filed"><div style={fieldIn}>{fmtDate(pm.application_date || pkg.application_sent_at) || '—'}</div></Tile>
              <Tile label="Date Received">{pIn(pm, 'permit_received_date', null, { type: 'date' })}</Tile>
              <Tile label="Permit #" kind="manual">{pIn(pm, 'permit_number')}</Tile>
              <TileButton label={pm.permit_doc_path ? 'Replace in Journey' : 'Save to Journey'} kind="manual" file accept="application/pdf" onFile={(f) => uploadDoc(pm, 'permit', f, 'permit_doc_path')} done={!!pm.permit_doc_path} />
              <TileButton label="Show in window" kind="manual" disabled={!pm.permit_doc_path} onClick={() => showDoc(pm.permit_doc_path, `Permit — ${pm.system_label || ''}`)} />
              <TileButton label="Print" kind="manual" disabled={!pm.permit_doc_path} onClick={() => viewDoc(pm.permit_doc_path)} />
            </div>
          </div>
        ))}
      </StepCard>

      {/* STEP 8 — Print for the job; Confirm files everything to the customer's record */}
      <StepCard n={8} current={cur} title="Print Permit & AHRI for the Job" onNext={finishPrep} saving={saving} nextLabel="Confirm & Finish Prep"
        subtitle={pkg.copied_to_permanent_at ? `Filed to the customer's record ${fmtDate(pkg.copied_to_permanent_at)}.` : 'Confirming files the permit and AHRI on the customer\'s record (the AHRI also shows in their Customer App).'}>
        {permits.map((pm) => (
          <div key={pm.id} style={{ marginBottom: multi ? 12 : 0 }}>
            {multi && <div style={sysLabel}>{pm.system_label}</div>}
            <div style={grid6}>
              <TileButton label="Print Permit" kind="manual" disabled={!pm.permit_doc_path} onClick={() => viewDoc(pm.permit_doc_path)} />
              <TileButton label="Print AHRI" kind="manual" disabled={!pm.ahri_cert_path} onClick={() => viewDoc(pm.ahri_cert_path)} />
            </div>
          </div>
        ))}
      </StepCard>

      {/* STEP 9 — Schedule inspections (opens once the install is complete) */}
      <section style={{ background: BLUE, borderRadius: 6, padding: '16px 18px 18px', marginBottom: 20, boxShadow: '0 4px 14px rgba(15,42,68,.18)' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 19, fontWeight: 800, color: '#fff' }}>Step 9: Schedule Inspections</h3>
        {!(job?.status === 'completed' || pkg?.install_completed_at) ? (
          <>
            <div style={{ color: '#DCEBFA', fontSize: 13, marginBottom: 12 }}>Inspections open once the install is complete{job ? ` (install job ${job.job_number} is "${job.status || 'unknown'}")` : ''}.</div>
            <div style={grid6}><TileButton label="Mark install complete" kind="manual" disabled={saving} onClick={markInstallComplete} /></div>
          </>
        ) : (
          <>
            {pkg?.install_completed_at && job?.status !== 'completed' && (
              <div style={{ color: '#DCEBFA', fontSize: 12.5, marginBottom: 10 }}>Install marked complete {fmtDate(pkg.install_completed_at)} (permitting only). <button type="button" onClick={undoInstallComplete} disabled={saving} style={{ background: 'none', border: 'none', color: '#fff', textDecoration: 'underline', cursor: 'pointer', fontSize: 12.5 }}>Undo</button></div>
            )}
            {authority?.inspections_by && authority.inspections_by !== (authority.jurisdiction || authority.name) && (
              <div style={{ color: '#DCEBFA', fontSize: 13, marginBottom: 8 }}>Inspections for {authority.name} are done by <strong style={{ color: '#fff' }}>{authority.inspections_by}</strong>.</div>
            )}
            <div style={{ ...grid6, marginBottom: 12 }}>
              <TileButton label={authority?.inspection_scheduling_url ? `${authority?.name || 'Authority'} — schedule online` : (authority?.name || 'Inspection authority')} kind="agent" href={authority?.inspection_scheduling_url ? linkUrl(authority.inspection_scheduling_url) : undefined} disabled={!authority?.inspection_scheduling_url} span={2} />
              {(() => { const ph = authority?.inspection_scheduling_phone || authority?.phone; return <TileButton label={ph ? `Inspections: ${ph}` : 'No inspection phone'} kind="agent" href={ph ? `tel:${ph}` : undefined} disabled={!ph} /> })()}
            </div>
            {permits.map((pm) => {
              const rows = inspections.filter((i) => i.permit_id === pm.id)
              const passed = rows.some((r) => r.result === 'pass')
              const pending = rows.find((r) => r.result === 'pending')
              const lastFailed = rows.length > 0 && rows[rows.length - 1].result === 'fail'
              return (
                <div key={pm.id} style={{ marginBottom: 12 }}>
                  <div style={sysLabel}>{pm.system_label} · Permit {pm.permit_number || '—'} {passed && <span style={{ color: '#BFF5C9' }}>· PASSED ✓</span>}</div>
                  <div style={grid6}>
                    {rows.map((r) => (
                      <Tile key={r.id} label={r.is_reschedule ? 'Re-inspection' : 'Date Scheduled'} kind="agent">
                        <div style={fieldIn}>{fmtDate(r.scheduled_date) || '—'}{r.result !== 'pending' && <span style={{ color: r.result === 'pass' ? '#157F3B' : '#B42318' }}> · {r.result === 'pass' ? 'PASS' : 'FAIL'}</span>}</div>
                      </Tile>
                    ))}
                    {pending && <>
                      <TileButton label="Pass" kind="manual" disabled={saving} onClick={() => setInspectionResult(pending, 'pass')} />
                      <TileButton label="Fail" kind="manual" disabled={saving} onClick={() => setInspectionResult(pending, 'fail')} />
                    </>}
                    {!passed && !pending && (
                      <Tile label={lastFailed ? 'New date (re-inspection)' : 'Date Scheduled'} kind="agent">
                        <input type="date" style={fieldIn} onBlur={(e) => { const v = e.target.value; if (v && Number(v.slice(0, 4)) >= 2000) scheduleInspection(pm, v, lastFailed) }} title="Pick the date, then click away to schedule it" />
                      </Tile>
                    )}
                  </div>
                </div>
              )
            })}
          </>
        )}
      </section>
    </div>
  )
}
