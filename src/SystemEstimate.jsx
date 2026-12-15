import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import PermitPanel from './PermitPanel'
import { loadSellablePlans } from './WarrantySettings'
import { supabase } from './utils/supabase'
import EditableDescription from './EditableDescription'
import RoutingSummary from './RoutingSummary'
import TierBuilder from './TierBuilder'
import AiAssist from './AiAssist'
import { publicOrigin } from './utils/publicOrigin'

// Homeowner-facing proposal summary for an equipment-replacement estimate. Reads only
// the line items already on the estimate (equipment, what the install includes, warranty)
// and turns the spec-heavy descriptions into a few warm, plain-language sentences the
// office can paste into the proposal or a follow-up. Editable draft — never auto-sent.
const SYS_PROPOSAL_SYS = 'You write a short, warm, customer-facing proposal summary for a residential HVAC system replacement, using only the line items provided (the equipment, what the installation includes, and the warranty). Write 3 to 5 plain-language sentences a homeowner understands: what system is being installed and why it is a solid choice, what the installation covers, and the warranty / peace-of-mind. Translate model numbers and specs into plain benefits; do not list raw model or AHRI numbers. Do not invent items, specs, or prices, and do not state any dollar total. Ready to paste into the proposal.'

// Render a section description line-by-line, bolding only the equipment name — the line that
// sits directly under an INDOOR UNIT / OUTDOOR UNIT / FURNACE label (not AHRI or model #).
function boldEquipmentLines(text) {
  const lines = (text || '').split('\n')
  const labels = ['INDOOR UNIT', 'OUTDOOR UNIT', 'FURNACE']
  let lastNonBlank = ''
  return lines.map((line, i) => {
    const bold = labels.includes(lastNonBlank)
    if (line.trim()) lastNonBlank = line.trim()
    return <div key={i} style={{ fontWeight: bold ? 700 : 400 }}>{line || '\u00A0'}</div>
  })
}


// Service calls an estimate can be tied to: recent or still-open jobs at the property
// (not installs). Tying a system estimate to the call it came from lets approval waive
// that call's charge; with no call picked, approval simply creates the new install job.
export async function loadServiceCallsForProperty(propertyId, customerId) {
  if (!propertyId && !customerId) return []
  const since = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10)
  const { data } = await supabase
    .from('jobs')
    .select('id, job_number, segment, job_date, status, job_type')
    .or([propertyId && `property_id.eq.${propertyId}`, customerId && `customer_id.eq.${customerId}`].filter(Boolean).join(','))
    .is('deleted_at', null)
    .or(`job_date.gte.${since},status.in.(scheduled,in_progress,incomplete,unscheduled)`)
    .order('job_date', { ascending: false })
    .limit(15)
  return (data || []).filter((j) => !/install|retrofit/i.test(j.job_type || ''))
}
export function pickLikelyServiceCall(jobs) {
  const today = new Date().toISOString().slice(0, 10)
  const live = jobs.find((j) => j.status === 'in_progress') || jobs.find((j) => j.job_date === today && j.status !== 'canceled')
  return live ? live.id : ''
}
export const serviceCallLabel = (j) => `${j.job_number}${j.segment > 1 ? '-' + j.segment : ''} · ${j.job_type || 'Job'} · ${j.job_date || 'no date'} · ${j.status}`

// Sections that are descriptions, never priced.
const DESC_ONLY = new Set(['INSTALLATION', 'WARRANTY'])

export default function SystemEstimate({ profile }) {
  const { jobId, estimateId } = useParams()
  const [job, setJob] = useState(null)
  const [estimate, setEstimate] = useState(null)
  const [lineItems, setLineItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState([])

  const [systemTypes, setSystemTypes] = useState([])
  const [orgTemplates, setOrgTemplates] = useState({ install: '', installByType: {}, warranty: '', thermostat: '', thermostatPrice: null })
  // Thermostat (its own priced line) and copper lineset ("Also includes") — both can be
  // added or edited on their own, without re-picking the equipment.
  const [includeThermostat, setIncludeThermostat] = useState(true)
  const [thermostatName, setThermostatName] = useState('')
  const [thermostatPrice, setThermostatPrice] = useState('')
  const [extraEdit, setExtraEdit] = useState(null) // { kind: 'lineset'|'thermostat', id, text, price }
  const [savingExtra, setSavingExtra] = useState(false)
  const [pickSystemType, setPickSystemType] = useState('')
  const [sizeOptions, setSizeOptions] = useState([])
  const [pickSize, setPickSize] = useState('')
  const [pickSeer, setPickSeer] = useState('')
  const [pickBrand, setPickBrand] = useState('')
  const [matchingEquipment, setMatchingEquipment] = useState([])
  const [equipmentSearch, setEquipmentSearch] = useState('')
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('')
  const [addingSystem, setAddingSystem] = useState(false)
  const [systemTaxable, setSystemTaxable] = useState(false)
  const [includeLineset, setIncludeLineset] = useState(false)
  const [linesetPrice, setLinesetPrice] = useState('')
  const [specialFeatures, setSpecialFeatures] = useState([])
  const [pickFeatureId, setPickFeatureId] = useState('')
  const [addingFeature, setAddingFeature] = useState(false)
  const [laborPlans, setLaborPlans] = useState([])
  const [pickPlanId, setPickPlanId] = useState('')
  const [savingPlan, setSavingPlan] = useState(false)

  const [customDesc, setCustomDesc] = useState('')
  const [customQty, setCustomQty] = useState('1')
  const [customPrice, setCustomPrice] = useState('')
  const [customTaxable, setCustomTaxable] = useState(true)
  const [addingCustom, setAddingCustom] = useState(false)

  const [discountType, setDiscountType] = useState('dollar')
  const [discountAmount, setDiscountAmount] = useState('0')
  const [taxRate, setTaxRate] = useState(0)

  const [sendingEmail, setSendingEmail] = useState(false)
  const [serviceCalls, setServiceCalls] = useState([])
  const [installJob, setInstallJob] = useState(null)
  const [sendError, setSendError] = useState('')

  async function loadJobAndEstimate() {
    setLoading(true)
    let jobData
    let existingEstimate

    if (estimateId) {
      // Property-based (job-less) system estimate — already created by the picker. Load it,
      // load its property/customer, and build a job-shaped context object so the rest of the
      // builder works unchanged. No service call, no job is ever involved here.
      const { data: est } = await supabase
        .from('invoices')
        .select('*')
        .eq('id', estimateId)
        .eq('kind', 'estimate')
        .maybeSingle()
      if (!est) { setJob(null); setLoading(false); return }
      existingEstimate = est
      const { data: prop } = await supabase
        .from('properties')
        .select('street_address, org_id, customer_id, customers!properties_customer_id_fkey(display_name, primary_phone, email_1)')
        .eq('id', est.property_id)
        .maybeSingle()
      jobData = {
        id: null,
        org_id: est.org_id,
        customer_id: est.bills_to_customer_id || prop?.customer_id || null,
        property_id: est.property_id,
        properties: prop ? { street_address: prop.street_address, customers: prop.customers } : null,
      }
    } else {
      const { data: jd } = await supabase
        .from('jobs')
        .select('id, job_number, job_date, org_id, customer_id, property_id, properties(street_address, customers!properties_customer_id_fkey(display_name, primary_phone, email_1))')
        .eq('id', jobId)
        .single()
      if (!jd) { setJob(null); setLoading(false); return }
      jobData = jd

      const { data: ee } = await supabase
        .from('invoices')
        .select('*')
        .eq('job_id', jobId)
        .eq('kind', 'estimate')
        .maybeSingle()
      existingEstimate = ee

      if (!existingEstimate) {
        const { count } = await supabase
          .from('invoices')
          .select('id', { count: 'exact', head: true })
          .eq('org_id', jobData.org_id)
          .eq('kind', 'estimate')
        const estimateNumber = 'EST-' + String((count || 0) + 1).padStart(4, '0')

        const { data: created } = await supabase
          .from('invoices')
          .insert({
            org_id: jobData.org_id,
            invoice_number: estimateNumber,
            job_id: jobId,
            invoice_date: new Date().toISOString().slice(0, 10),
            bills_to_customer_id: jobData.customer_id,
            discount_type: 'dollar',
            kind: 'estimate',
            estimate_type: 'system',
          })
          .select()
          .single()
        existingEstimate = created
      }
    }

    setJob(jobData)

    const { data: usersData } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('org_id', jobData.org_id)
      .order('full_name')
    setUsers(usersData || [])

    setEstimate(existingEstimate)
    setDiscountType(existingEstimate.discount_type || 'dollar')
    setDiscountAmount(String(existingEstimate.discount_amount || 0))

    await loadLineItems(existingEstimate.id)

    const { data: typesData } = await supabase
      .from('equipment')
      .select('system_type')
      .eq('org_id', jobData.org_id)
      .eq('active', true)
    setSystemTypes([...new Set((typesData || []).map((t) => t.system_type))].filter(Boolean).sort())

    const { data: featData } = await supabase.from('special_features').select('id, name, description, price, warranty_text').eq('org_id', jobData.org_id).eq('active', true).order('name')
    setSpecialFeatures(featData || [])
    setLaborPlans(await loadSellablePlans(jobData.org_id))

    const { data: orgData } = await supabase
      .from('organizations')
      .select('sales_tax_rate, services_taxable_by_default, system_installation_includes, system_installation_includes_by_type, system_warranty_template, system_thermostat_default, system_thermostat_price')
      .eq('id', jobData.org_id)
      .single()
    if (orgData) {
      setTaxRate(orgData.sales_tax_rate || 0)
      setCustomTaxable(orgData.services_taxable_by_default)
      setOrgTemplates({
        install: orgData.system_installation_includes || '',
        installByType: orgData.system_installation_includes_by_type || {},
        warranty: orgData.system_warranty_template || '',
        thermostat: orgData.system_thermostat_default || '',
        thermostatPrice: orgData.system_thermostat_price ?? null,
      })
      setThermostatName(orgData.system_thermostat_default || '')
      setThermostatPrice(orgData.system_thermostat_price != null ? String(orgData.system_thermostat_price) : '')
    }

    setLoading(false)
  }

  async function loadLineItems(estimateId) {
    const { data } = await supabase
      .from('invoice_line_items')
      .select('*')
      .eq('invoice_id', estimateId)
      .order('sort_order')
    setLineItems(data || [])
  }

  useEffect(() => {
    loadJobAndEstimate()
  }, [jobId, estimateId])

  useEffect(() => {
    if (!pickSystemType || !job) {
      setSizeOptions([])
      return
    }
    supabase
      .from('equipment')
      .select('size_tons')
      .eq('org_id', job.org_id)
      .eq('system_type', pickSystemType)
      .eq('active', true)
      .then(({ data }) => {
        const sizes = [...new Set((data || []).map((r) => r.size_tons))].filter((s) => s != null).sort((a, b) => a - b)
        setSizeOptions(sizes)
      })
  }, [pickSystemType, job])

  useEffect(() => {
    if (!pickSystemType || !pickSize || !job) {
      setMatchingEquipment([])
      return
    }
    supabase
      .from('equipment')
      .select('id, ahri_ref, outdoor_brand, outdoor_series, outdoor_model, outdoor_description, indoor_brand, indoor_model, furnace_model, furnace_description, indoor_description, size_tons, seer2, eer2, energy_star, installation_price, subtotal, labor_warranty, manufacturer_warranty_years, lineset_requirements')
      .eq('org_id', job.org_id)
      .eq('system_type', pickSystemType)
      .eq('size_tons', pickSize)
      .eq('active', true)
      .order('outdoor_brand')
      .order('seer2', { ascending: false })
      .then(({ data }) => setMatchingEquipment(data || []))
  }, [pickSystemType, pickSize, job])

  const seerOptions = [...new Set(matchingEquipment.map((e) => e.seer2))].filter((s) => s != null).sort((a, b) => a - b)
  const brandOptions = [...new Set(matchingEquipment.map((e) => e.outdoor_brand))].filter(Boolean).sort()

  const filteredEquipment = matchingEquipment.filter((eq) => {
    if (pickSeer && String(eq.seer2) !== String(pickSeer)) return false
    if (pickBrand && eq.outdoor_brand !== pickBrand) return false
    if (!equipmentSearch) return true
    const q = equipmentSearch.toLowerCase()
    return (
      eq.outdoor_model?.toLowerCase().includes(q) ||
      eq.indoor_model?.toLowerCase().includes(q) ||
      eq.furnace_model?.toLowerCase().includes(q) ||
      eq.outdoor_brand?.toLowerCase().includes(q)
    )
  })

  const selectedEquipment = matchingEquipment.find((eq) => eq.id === selectedEquipmentId) || null

  async function handleAddSystem() {
    if (!selectedEquipment) return
    setAddingSystem(true)
    const eq = selectedEquipment

    // Re-picking replaces the base system cleanly — clear any existing base sections first.
    await supabase.from('invoice_line_items').delete().eq('invoice_id', estimate.id).in('category', ['INDOOR_UNIT', 'OUTDOOR_UNIT', 'FURNACE', 'INSTALLATION', 'ALSO_INCLUDES', 'THERMOSTAT', 'WARRANTY'])

    const clean = (str) => str.replace(/\s+/g, ' ').trim()

    const indoorDesc = [
      eq.ahri_ref ? `AHRI# ${eq.ahri_ref}` : null,
      ['INDOOR UNIT', clean(`${eq.indoor_brand || ''} ${eq.size_tons ?? ''} TON ${eq.indoor_description || ''}`)].join('\n'),
      eq.indoor_model ? `Model # ${eq.indoor_model}` : null,
    ].filter(Boolean).join('\n\n')

    const outdoorDesc = [
      ['OUTDOOR UNIT', clean(`${eq.outdoor_brand || ''} ${eq.size_tons ?? ''} TON, ${eq.seer2 ?? ''} SEER2 ${eq.outdoor_description || ''}`)].join('\n'),
      eq.outdoor_model ? `Model # ${eq.outdoor_model}` : null,
    ].filter(Boolean).join('\n\n')

    // Use the block written for this system type; fall back to the org default when
    // that type has none of its own.
    const installForType = (orgTemplates.installByType && orgTemplates.installByType[pickSystemType]) || ''
    const installBody = (installForType.trim() ? installForType : orgTemplates.install) || ''
    const installDesc = ['Installation includes:', installBody].filter(Boolean).join('\n\n')

    const warrantyBody = (orgTemplates.warranty || '')
      .replace(/\{manufacturer_years\}/g, eq.manufacturer_warranty_years != null ? String(eq.manufacturer_warranty_years) : '')
      .replace(/\{contractor_years\}/g, eq.labor_warranty != null ? String(eq.labor_warranty) : '')
    const warrantyDesc = ['WARRANTY', warrantyBody].filter(Boolean).join('\n\n')

    const base = eq.installation_price || 0
    const sections = [
      { description: indoorDesc, unit_price: base, quantity: 1, category: 'INDOOR_UNIT', sort_order: 10, taxable: systemTaxable },
      { description: outdoorDesc, unit_price: 0, quantity: 1, category: 'OUTDOOR_UNIT', sort_order: 20, taxable: false },
    ]
    // Gas systems have a third piece — the furnace. Only add it when the system has one.
    if (eq.furnace_model) {
      const furnaceMiddle = clean(`${eq.indoor_brand || ''} ${eq.furnace_description || ''}`)
      const furnaceDesc = [
        ['FURNACE', furnaceMiddle].filter(Boolean).join('\n'),
        `Model # ${eq.furnace_model}`,
      ].join('\n\n')
      sections.push({ description: furnaceDesc, unit_price: 0, quantity: 1, category: 'FURNACE', sort_order: 25, taxable: false })
    }
    sections.push({ description: installDesc, unit_price: 0, quantity: 1, category: 'INSTALLATION', sort_order: 30, taxable: false })
    if (includeThermostat && thermostatName.trim()) {
      sections.push({ description: `THERMOSTAT\n\n${thermostatName.trim()}`, unit_price: parseFloat(thermostatPrice) || 0, quantity: 1, category: 'THERMOSTAT', sort_order: 35, taxable: systemTaxable })
    }
    // Warranty is description-only and always last (the database pins it to the end).
    sections.push({ description: warrantyDesc, unit_price: 0, quantity: 1, category: 'WARRANTY', sort_order: 10000, taxable: false })
    const rows = sections.map((r) => ({ ...r, invoice_id: estimate.id, org_id: job.org_id, is_custom: false }))

    await supabase.from('invoice_line_items').insert(rows)

    if (includeLineset) {
      const linesetText = ['Also includes:', eq.lineset_requirements || ''].filter(Boolean).join('\n\n')
      await supabase.from('invoice_line_items').insert({
        invoice_id: estimate.id, org_id: job.org_id,
        description: linesetText, unit_price: parseFloat(linesetPrice) || 0, quantity: 1,
        taxable: systemTaxable, is_custom: false, category: 'ALSO_INCLUDES', sort_order: 40,
      })
    }

    setAddingSystem(false)
    setPickSystemType('')
    setPickSize('')
    setPickSeer('')
    setPickBrand('')
    setMatchingEquipment([])
    setSelectedEquipmentId('')
    setEquipmentSearch('')
    setIncludeLineset(false)
    setLinesetPrice('')
    loadLineItems(estimate.id)
  }

  async function handleAddFeature() {
    const f = specialFeatures.find((x) => x.id === pickFeatureId)
    if (!f) return
    setAddingFeature(true)
    const desc = [f.name, f.description, f.warranty_text].filter(Boolean).join('\n')
    const existingSF = lineItems.filter((li) => li.category === 'SPECIAL_FEATURE').length
    await supabase.from('invoice_line_items').insert({
      invoice_id: estimate.id, org_id: job.org_id,
      description: desc, unit_price: f.price || 0, quantity: 1,
      taxable: systemTaxable, is_custom: false, category: 'SPECIAL_FEATURE', sort_order: 100 + existingSF,
    })
    setAddingFeature(false)
    setPickFeatureId('')
    loadLineItems(estimate.id)
  }

  // One labor plan per estimate; it sits right after the factory WARRANTY section so the
  // customer reads what's already covered, then what the plan adds.
  async function handleSetPlan() {
    const p = laborPlans.find((x) => x.id === pickPlanId)
    if (!p) return
    setSavingPlan(true)
    await supabase.from('invoice_line_items').delete().eq('invoice_id', estimate.id).eq('category', 'LABOR_PLAN')
    const desc = [`OPTIONAL EXTENDED LABOR PLAN — ${p.name}`, p.customer_description, `Plan administered by ${p.administrator}.`].filter(Boolean).join('\n')
    await supabase.from('invoice_line_items').insert({
      invoice_id: estimate.id, org_id: job.org_id, description: desc, unit_price: p.price || 0, quantity: 1,
      taxable: !!p.taxable, is_custom: false, category: 'LABOR_PLAN', sort_order: 10001, warranty_plan_id: p.id,
    })
    setSavingPlan(false)
    setPickPlanId('')
    loadLineItems(estimate.id)
  }
  async function handleRemovePlan() {
    await supabase.from('invoice_line_items').delete().eq('invoice_id', estimate.id).eq('category', 'LABOR_PLAN')
    loadLineItems(estimate.id)
  }

  async function handleAddCustom(e) {
    e.preventDefault()
    if (!customDesc.trim() || !customPrice) return
    setAddingCustom(true)
    const before = lineItems.filter((li) => li.category !== 'WARRANTY' && li.category !== 'LABOR_PLAN')
    const nextSort = before.length > 0 ? Math.max(...before.map((li) => li.sort_order)) + 1 : 1
    await supabase.from('invoice_line_items').insert({
      invoice_id: estimate.id,
      org_id: job.org_id,
      description: customDesc.trim(),
      unit_price: parseFloat(customPrice) || 0,
      quantity: parseFloat(customQty) || 1,
      taxable: customTaxable,
      is_custom: true,
      sort_order: nextSort,
    })
    setAddingCustom(false)
    setCustomDesc('')
    setCustomQty('1')
    setCustomPrice('')
    loadLineItems(estimate.id)
  }

  async function removeLineItem(id) {
    await supabase.from('invoice_line_items').delete().eq('id', id)
    loadLineItems(estimate.id)
  }

  async function updateLineItem(id, field, value) {
    await supabase.from('invoice_line_items').update({ [field]: value }).eq('id', id)
    loadLineItems(estimate.id)
  }

  // ---- Lineset & thermostat: add or edit on their own ----
  const linesetLine = lineItems.find((li) => li.category === 'ALSO_INCLUDES') || null
  const thermostatLine = lineItems.find((li) => li.category === 'THERMOSTAT') || null
  const stripHeader = (text, header) => (text || '').replace(new RegExp('^' + header + '\\s*', 'i'), '').trim()

  async function startLinesetEdit() {
    if (linesetLine) {
      setExtraEdit({ kind: 'lineset', id: linesetLine.id, text: stripHeader(linesetLine.description, 'Also includes:'), price: String(linesetLine.unit_price ?? '') })
      return
    }
    // New lineset: pre-fill from the chosen equipment's lineset requirements when we can find it.
    let req = ''
    const outdoor = lineItems.find((li) => li.category === 'OUTDOOR_UNIT')
    const model = (outdoor?.description || '').match(/Model #\s*(\S+)/)?.[1]
    if (model && job) {
      const { data } = await supabase.from('equipment').select('lineset_requirements').eq('org_id', job.org_id).eq('outdoor_model', model).not('lineset_requirements', 'is', null).limit(1)
      req = data?.[0]?.lineset_requirements || ''
    }
    setExtraEdit({ kind: 'lineset', id: null, text: req || 'New copper refrigerant lineset', price: '' })
  }
  function startThermostatEdit() {
    if (thermostatLine) setExtraEdit({ kind: 'thermostat', id: thermostatLine.id, text: stripHeader(thermostatLine.description, 'THERMOSTAT'), price: String(thermostatLine.unit_price ?? '') })
    else setExtraEdit({ kind: 'thermostat', id: null, text: orgTemplates.thermostat || '', price: orgTemplates.thermostatPrice != null ? String(orgTemplates.thermostatPrice) : '' })
  }
  async function saveExtra() {
    if (!extraEdit || !extraEdit.text.trim()) return
    setSavingExtra(true)
    const isLineset = extraEdit.kind === 'lineset'
    const description = isLineset ? `Also includes:\n\n${extraEdit.text.trim()}` : `THERMOSTAT\n\n${extraEdit.text.trim()}`
    const unit_price = parseFloat(extraEdit.price) || 0
    if (extraEdit.id) {
      await supabase.from('invoice_line_items').update({ description, unit_price }).eq('id', extraEdit.id)
    } else {
      await supabase.from('invoice_line_items').insert({
        invoice_id: estimate.id, org_id: job.org_id, description, unit_price, quantity: 1,
        taxable: systemTaxable, is_custom: false,
        category: isLineset ? 'ALSO_INCLUDES' : 'THERMOSTAT', sort_order: isLineset ? 40 : 35,
      })
    }
    setSavingExtra(false); setExtraEdit(null)
    loadLineItems(estimate.id)
  }

  const isFieldAdmin = !!(profile && (['org_admin', 'super_admin'].includes(profile.role) || profile.is_field_supervisor))

  async function approveCustom(li) {
    if (!(Number(li.unit_price) > 0)) return
    await supabase.from('invoice_line_items').update({
      custom_status: 'approved',
      custom_approved_by: profile?.id || null,
      custom_approved_at: new Date().toISOString(),
    }).eq('id', li.id)
    loadLineItems(estimate.id)
  }

  async function updateEstimatingTechnician(userId) {
    await supabase.from('invoices').update({ estimating_technician_id: userId || null }).eq('id', estimate.id)
    setEstimate((prev) => ({ ...prev, estimating_technician_id: userId || null }))
  }

  async function updateApprovalStatus(status) {
    if (status === 'Approved' && !estimate.approved_at) {
      const call = serviceCalls.find((j) => j.id === estimate.reference_job_id)
      const msg = 'Record this estimate as APPROVED?\n\n' +
        '• A new install job is created (unscheduled, in Needs Dispatch).\n' +
        '• This estimate becomes that job\'s invoice — same lines and price.\n' +
        (call ? `• Service call ${call.job_number} is set to $0 (new system sold).` : '• No service call is linked, so nothing is waived.')
      if (!window.confirm(msg)) return
      const { error } = await supabase.from('invoices').update({
        approval_status: 'Approved', approved_at: new Date().toISOString(), approved_by: profile?.full_name || 'Office',
      }).eq('id', estimate.id)
      if (error) { alert(error.message); return }
      const { data: fresh } = await supabase.from('invoices').select('*').eq('id', estimate.id).single()
      if (fresh) setEstimate(fresh)
      return
    }
    await supabase.from('invoices').update({ approval_status: status }).eq('id', estimate.id)
    setEstimate((prev) => ({ ...prev, approval_status: status }))
  }

  async function linkServiceCall(jobIdToLink) {
    const { error } = await supabase.from('invoices').update({ reference_job_id: jobIdToLink || null }).eq('id', estimate.id)
    if (error) { alert(error.message); return }
    setEstimate((prev) => ({ ...prev, reference_job_id: jobIdToLink || null }))
  }

  // Service calls at this property (for linking) + the install job once approved.
  useEffect(() => {
    if (!estimate?.id || (!job?.property_id && !job?.customer_id)) return
    loadServiceCallsForProperty(job.property_id, job.customer_id).then(setServiceCalls)
  }, [estimate?.id, job?.property_id, job?.customer_id])
  useEffect(() => {
    const jid = estimate?.spawned_job_id || estimate?.converted_to_job_id
    if (!jid) { setInstallJob(null); return }
    supabase.from('jobs').select('id, job_number, status').eq('id', jid).maybeSingle().then(({ data }) => setInstallJob(data || null))
  }, [estimate?.spawned_job_id, estimate?.converted_to_job_id])

  async function saveDiscount() {
    await supabase
      .from('invoices')
      .update({ discount_type: discountType, discount_amount: parseFloat(discountAmount) || 0 })
      .eq('id', estimate.id)
  }

  async function handleSend(channel) {
    setSendingEmail(true)
    setSendError('')
    const { data, error } = await supabase.functions.invoke('send-invoice-email', { body: { invoiceId: estimate.id, channel } })
    setSendingEmail(false)
    if (error) {
      let detail = error.message
      if (error.context) {
        try {
          const body = await error.context.json()
          if (body?.error) detail = body.error
        } catch {}
      }
      setSendError(detail)
    } else if (data?.error) {
      setSendError(data.error)
    } else {
      loadJobAndEstimate()
    }
  }

  const isPendingCustom = (li) => li.is_custom && li.custom_status === 'pending'
  const billable = lineItems.filter((li) => !isPendingCustom(li))
  const subtotal = billable.reduce((sum, li) => sum + li.quantity * li.unit_price, 0)
  const taxableSubtotal = billable.filter((li) => li.taxable).reduce((sum, li) => sum + li.quantity * li.unit_price, 0)
  const salesTax = taxableSubtotal * (taxRate / 100)
  const discountValue =
    discountType === 'percent' ? subtotal * ((parseFloat(discountAmount) || 0) / 100) : parseFloat(discountAmount) || 0
  const totalDue = Math.max(subtotal + salesTax - discountValue, 0)

  useEffect(() => {
    if (!estimate) return
    supabase
      .from('invoices')
      .update({ subtotal, sales_tax: salesTax, job_total: totalDue, amount_due: totalDue, balance: totalDue })
      .eq('id', estimate.id)
      .then(() => {})
  }, [subtotal, salesTax, totalDue, estimate])

  return (
    <div>
      {loading ? (
        <p style={{ color: 'var(--mist)' }}>Loading…</p>
      ) : !job ? (
        <p style={{ color: 'var(--mist)' }}>Job not found.</p>
      ) : (
        <>
          <Link to="/jobs" className="nav-link">← Back to Jobs</Link>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', margin: '16px 0 24px' }}>
            <div>
              <h2 className="page-title" style={{ marginBottom: 4 }}>{estimate.invoice_number} — Job {job.job_number} (System Estimate)</h2>
              <p style={{ color: 'var(--mist)', margin: 0 }}>{job.properties?.customers?.display_name}</p>
              <p style={{ color: 'var(--mist)', margin: 0 }}>{job.properties?.street_address}</p>
              <p style={{ color: 'var(--mist)', margin: 0 }}>{job.properties?.customers?.primary_phone} · {job.properties?.customers?.email_1}</p>
              {lineItems.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <AiAssist title="Draft proposal summary" label="✨ AI: draft proposal"
                    system={SYS_PROPOSAL_SYS}
                    prompt="Write a short, warm customer-facing proposal summary for this system-replacement estimate, based on its line items."
                    context={{ estimate: estimate.invoice_number, customer: job.properties?.customers?.display_name, line_items: lineItems.filter((li) => !isPendingCustom(li)).map((li) => ({ section: li.category, description: li.description })) }} />
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ marginBottom: 8 }}>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--mist)', marginBottom: 2 }}>Estimating Technician</label>
                <select
                  value={estimate.estimating_technician_id || ''}
                  onChange={(e) => updateEstimatingTechnician(e.target.value)}
                  style={{ fontSize: 13 }}
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--mist)', marginBottom: 2 }}>Approval Status</label>
                <select
                  value={estimate.approval_status || 'Pending'}
                  onChange={(e) => updateApprovalStatus(e.target.value)}
                  style={{ fontSize: 13 }}
                >
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Pending Financing">Pending Financing</option>
                </select>
              </div>
              {estimateId && !estimate.approved_at && (
                <div style={{ marginTop: 8 }}>
                  <label style={{ display: 'block', fontSize: 12, color: 'var(--mist)', marginBottom: 2 }}>From service call</label>
                  <select value={estimate.reference_job_id || ''} onChange={(e) => linkServiceCall(e.target.value)} style={{ fontSize: 13, maxWidth: 280 }}>
                    <option value="">None — becomes a new job only</option>
                    {serviceCalls.map((j) => <option key={j.id} value={j.id}>{serviceCallLabel(j)}</option>)}
                  </select>
                </div>
              )}
              {installJob && (
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  Install job: <Link to={`/jobs?job=${installJob.id}`} style={{ fontWeight: 700 }}>{installJob.job_number}</Link> <span style={{ color: 'var(--mist)' }}>({installJob.status})</span>
                </div>
              )}
            </div>
          </div>

          <RoutingSummary customerId={job.customer_id} propertyId={job.property_id} label="Estimate" />

          <div className="grid-table" style={{ gridTemplateColumns: '2fr 0.6fr 0.9fr 0.9fr 0.6fr 0.6fr', marginBottom: 20 }}>
            <div className="grid-cell grid-head">Description</div>
            <div className="grid-cell grid-head">Qty</div>
            <div className="grid-cell grid-head">Unit Price</div>
            <div className="grid-cell grid-head">Extension</div>
            <div className="grid-cell grid-head">Tax</div>
            <div className="grid-cell grid-head"></div>

            {lineItems.map((li) => (
              <>
                <div className="grid-cell">
                  <EditableDescription li={li} setLineItems={setLineItems} locked={estimate?.approval_status === 'Approved' || estimate?.approval_status === 'Declined'} render={boldEquipmentLines} />
                  {isPendingCustom(li) && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 700, color: '#B8860B', background: 'rgba(184,134,11,0.12)', padding: '2px 7px', borderRadius: 6 }}>PENDING · tech request</span>}
                </div>
                {DESC_ONLY.has(li.category) ? (
                  <div className="grid-cell" style={{ gridColumn: 'span 4', color: 'var(--mist)', fontSize: 13 }}>Description only — no price</div>
                ) : (<>
                <div className="grid-cell">
                  <input
                    type="number"
                    step="1"
                    value={li.quantity}
                    onChange={(e) => updateLineItem(li.id, 'quantity', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="grid-cell">
                  <input
                    type="number"
                    step="0.01"
                    value={li.unit_price}
                    onChange={(e) => updateLineItem(li.id, 'unit_price', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <div className="grid-cell">${(li.quantity * li.unit_price).toFixed(2)}</div>
                <div className="grid-cell">{li.taxable ? 'Yes' : 'No'}</div>
                </>)}
                <div className="grid-cell grid-actions">
                  {isPendingCustom(li) && isFieldAdmin && (
                    <button className="logout-button" style={{ borderColor: '#1F7A43', color: '#1F7A43' }} disabled={!(Number(li.unit_price) > 0)} title={Number(li.unit_price) > 0 ? 'Approve this custom item' : 'Set a price first'} onClick={() => approveCustom(li)}>Approve</button>
                  )}
                  <button className="logout-button" onClick={() => removeLineItem(li.id)}>Remove</button>
                </div>
              </>
            ))}
            {lineItems.length === 0 && (
              <div className="grid-cell" style={{ gridColumn: '1 / -1', color: 'var(--mist)' }}>No line items yet.</div>
            )}
          </div>

          {estimate && estimate.approval_status !== 'Approved' && estimate.approval_status !== 'Declined' && (
            <div className="auth-card" style={{ maxWidth: 560, marginBottom: 16, borderLeft: '4px solid #00B0F0' }}>
              <h3 style={{ marginTop: 0, fontSize: 15 }}>Guided estimate</h3>
              <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: -4 }}>Walk the customer through home type, system, size, brand families and efficiency levels with real prices — then the chosen system fills this estimate{lineItems.some((li) => li.category === 'INDOOR_UNIT') ? ' (replacing the current equipment)' : ''}.</p>
              <Link to={`/system-estimate-guided/${estimate.id}`} className="auth-button" style={{ display: 'inline-block', width: 'auto', padding: '8px 18px', textDecoration: 'none' }}>Start guided estimate</Link>
            </div>
          )}

          <div className="auth-card" style={{ maxWidth: 560, marginBottom: 24 }}>
            <h3 style={{ marginTop: 0, fontSize: 15 }}>Add/Edit System</h3>
            {lineItems.some((li) => li.category === 'INDOOR_UNIT') && (
              <p style={{ color: 'var(--mist)', fontSize: 12.5, marginTop: -4 }}>Picking a system here replaces the current equipment. To change only the lineset or thermostat, use the box below.</p>
            )}
            <div className="field">
              <label>System type</label>
              <select value={pickSystemType} onChange={(e) => { setPickSystemType(e.target.value); setPickSize(''); setPickSeer(''); setPickBrand(''); setSelectedEquipmentId('') }}>
                <option value="">Select…</option>
                {systemTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            {pickSystemType && (
              <div className="field">
                <label>Size (Tons)</label>
                <select value={pickSize} onChange={(e) => { setPickSize(e.target.value); setPickSeer(''); setPickBrand(''); setSelectedEquipmentId('') }}>
                  <option value="">Select…</option>
                  {sizeOptions.map((s) => <option key={s} value={s}>{s} Tons</option>)}
                </select>
              </div>
            )}
            {pickSystemType && pickSize && matchingEquipment.length > 1 && (
              <TierBuilder equipment={matchingEquipment} systemType={pickSystemType} size={pickSize} />
            )}
            {pickSystemType && pickSize && (seerOptions.length > 1 || brandOptions.length > 1) && (
              <div className="field" style={{ display: 'flex', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <label>SEER2</label>
                  <select value={pickSeer} onChange={(e) => { setPickSeer(e.target.value); setSelectedEquipmentId('') }}>
                    <option value="">All</option>
                    {seerOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label>Brand</label>
                  <select value={pickBrand} onChange={(e) => { setPickBrand(e.target.value); setSelectedEquipmentId('') }}>
                    <option value="">All</option>
                    {brandOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
              </div>
            )}
            {pickSystemType && pickSize && (
              <>
                <div className="field">
                  <label>Search (model #, brand)</label>
                  <input type="text" value={equipmentSearch} onChange={(e) => setEquipmentSearch(e.target.value)} placeholder="Narrow the list…" />
                </div>
                <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12 }}>
                  {filteredEquipment.map((eq) => (
                    <label
                      key={eq.id}
                      style={{
                        display: 'block',
                        padding: '10px 12px',
                        borderBottom: '1px solid var(--border)',
                        cursor: 'pointer',
                        background: selectedEquipmentId === eq.id ? 'var(--ink)' : 'transparent',
                        fontSize: 13,
                      }}
                    >
                      <input
                        type="radio"
                        name="equipmentPick"
                        checked={selectedEquipmentId === eq.id}
                        onChange={() => setSelectedEquipmentId(eq.id)}
                        style={{ marginRight: 8 }}
                      />
                      {eq.outdoor_brand} {eq.outdoor_model} / {eq.indoor_model}
                      {eq.furnace_model ? ' / ' + eq.furnace_model : ''}
                      {' — SEER2 '}{eq.seer2}{eq.energy_star ? ' — ENERGY STAR' : ''}
                      {' — '}<strong>${Number(eq.installation_price).toFixed(2)}</strong>
                    </label>
                  ))}
                  {filteredEquipment.length === 0 && (
                    <p style={{ padding: 12, color: 'var(--mist)', fontSize: 13, margin: 0 }}>No matching systems.</p>
                  )}
                </div>
              </>
            )}
            {selectedEquipment && (
              <p style={{ fontWeight: 600, color: 'var(--route-blue)' }}>${Number(selectedEquipment.installation_price).toFixed(2)}</p>
            )}
            <label style={{ display: 'block', marginBottom: 12, cursor: 'pointer', fontSize: 14 }}>
              <input type="checkbox" checked={systemTaxable} onChange={(e) => setSystemTaxable(e.target.checked)} style={{ marginRight: 6 }} />
              Taxable
            </label>
            {selectedEquipment && (
              <>
                <label style={{ display: 'block', marginBottom: includeLineset ? 6 : 12, cursor: 'pointer', fontSize: 14 }}>
                  <input type="checkbox" checked={includeLineset} onChange={(e) => setIncludeLineset(e.target.checked)} style={{ marginRight: 6 }} />
                  Include lineset (&ldquo;Also includes&rdquo;)
                </label>
                {includeLineset && (
                  <div className="field" style={{ maxWidth: 200, marginBottom: 12 }}>
                    <label>Lineset price</label>
                    <input type="number" step="0.01" value={linesetPrice} onChange={(e) => setLinesetPrice(e.target.value)} placeholder="0.00" />
                  </div>
                )}
              </>
            )}
            {selectedEquipment && (
              <>
                <label style={{ display: 'block', marginBottom: includeThermostat ? 6 : 12, cursor: 'pointer', fontSize: 14 }}>
                  <input type="checkbox" checked={includeThermostat} onChange={(e) => setIncludeThermostat(e.target.checked)} style={{ marginRight: 6 }} />
                  Include thermostat (its own priced line)
                </label>
                {includeThermostat && (
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                    <div className="field" style={{ flex: 2, marginBottom: 0 }}>
                      <label>Thermostat</label>
                      <input type="text" value={thermostatName} onChange={(e) => setThermostatName(e.target.value)} placeholder="e.g. Honeywell T6 Pro" />
                    </div>
                    <div className="field" style={{ flex: 1, marginBottom: 0 }}>
                      <label>Price</label>
                      <input type="number" step="0.01" value={thermostatPrice} onChange={(e) => setThermostatPrice(e.target.value)} placeholder="0.00" />
                    </div>
                  </div>
                )}
              </>
            )}
            <button className="auth-button" onClick={handleAddSystem} disabled={!selectedEquipment || addingSystem} style={{ width: 'auto', padding: '8px 20px' }}>
              {addingSystem ? 'Adding…' : 'Add to estimate'}
            </button>
          </div>

          {lineItems.some((li) => li.category === 'INDOOR_UNIT') && (
            <div className="auth-card" style={{ maxWidth: 560, marginBottom: 24 }}>
              <h3 style={{ marginTop: 0, fontSize: 15 }}>Lineset &amp; Thermostat</h3>
              <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>Add or change these without touching the equipment.</p>
              {!extraEdit ? (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="logout-button" onClick={startLinesetEdit}>{linesetLine ? 'Edit Lineset' : '+ Add Lineset'}</button>
                  <button className="logout-button" onClick={startThermostatEdit}>{thermostatLine ? 'Edit Thermostat' : '+ Add Thermostat'}</button>
                </div>
              ) : (
                <>
                  <div className="field">
                    <label>{extraEdit.kind === 'lineset' ? 'Lineset (shown under “Also includes:”)' : 'Thermostat'}</label>
                    {extraEdit.kind === 'lineset'
                      ? <textarea rows={3} value={extraEdit.text} onChange={(e) => setExtraEdit({ ...extraEdit, text: e.target.value })} />
                      : <input type="text" value={extraEdit.text} onChange={(e) => setExtraEdit({ ...extraEdit, text: e.target.value })} />}
                  </div>
                  <div className="field" style={{ maxWidth: 200 }}>
                    <label>Price</label>
                    <input type="number" step="0.01" value={extraEdit.price} onChange={(e) => setExtraEdit({ ...extraEdit, price: e.target.value })} placeholder="0.00" />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="auth-button" style={{ width: 'auto', padding: '8px 20px' }} disabled={savingExtra || !extraEdit.text.trim()} onClick={saveExtra}>{savingExtra ? 'Saving…' : extraEdit.id ? 'Save' : 'Add to estimate'}</button>
                    <button className="logout-button" onClick={() => setExtraEdit(null)}>Cancel</button>
                  </div>
                </>
              )}
            </div>
          )}

          {specialFeatures.length > 0 && (
            <div className="auth-card" style={{ maxWidth: 500, marginBottom: 24 }}>
              <h3 style={{ marginTop: 0, fontSize: 15 }}>Add Special Feature</h3>
              <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>Add-ons from your catalog — add as many as apply.</p>
              <div className="field">
                <label>Feature</label>
                <select value={pickFeatureId} onChange={(e) => setPickFeatureId(e.target.value)}>
                  <option value="">Select…</option>
                  {specialFeatures.map((f) => <option key={f.id} value={f.id}>{f.name} — ${Number(f.price || 0).toFixed(2)}</option>)}
                </select>
              </div>
              <button className="auth-button" onClick={handleAddFeature} disabled={!pickFeatureId || addingFeature} style={{ width: 'auto', padding: '8px 20px' }}>
                {addingFeature ? 'Adding…' : 'Add feature'}
              </button>
            </div>
          )}

          {laborPlans.length > 0 && (() => {
            const current = lineItems.find((li) => li.category === 'LABOR_PLAN')
            const currentPlan = current && laborPlans.find((p) => p.id === current.warranty_plan_id)
            return (
              <div className="auth-card" style={{ maxWidth: 500, marginBottom: 24 }}>
                <h3 style={{ marginTop: 0, fontSize: 15 }}>Labor Protection Plan</h3>
                <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>Optional. The customer sees it right after the factory warranty, so they can tell what's already covered and what the plan adds.</p>
                {current && (
                  <div style={{ background: '#EEF6F0', borderRadius: 8, padding: '8px 10px', marginBottom: 10, fontSize: 13.5 }}>
                    <strong>On this estimate:</strong> {currentPlan?.name || current.description.split('\n')[0]} — ${Number(current.unit_price || 0).toFixed(2)}
                    {currentPlan?.our_cost != null && <span style={{ color: 'var(--mist)' }}> (profit ${(Number(current.unit_price) - Number(currentPlan.our_cost)).toFixed(2)})</span>}
                    {' '}<button onClick={handleRemovePlan} style={{ background: 'none', border: 'none', color: '#215F9A', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}>Remove</button>
                  </div>
                )}
                <div className="field">
                  <label>{current ? 'Change plan' : 'Plan'}</label>
                  <select value={pickPlanId} onChange={(e) => setPickPlanId(e.target.value)}>
                    <option value="">Select…</option>
                    {laborPlans.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.administrator}) — ${Number(p.price || 0).toFixed(2)}</option>)}
                  </select>
                </div>
                <button className="auth-button" onClick={handleSetPlan} disabled={!pickPlanId || savingPlan} style={{ width: 'auto', padding: '8px 20px' }}>
                  {savingPlan ? 'Saving…' : current ? 'Change plan' : 'Add plan'}
                </button>
              </div>
            )
          })()}

          <div className="auth-card" style={{ maxWidth: 500, marginBottom: 24 }}>
            <h3 style={{ marginTop: 0, fontSize: 15 }}>Add Misc Item</h3>
            <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>Permits, extra materials, disposal fees, etc.</p>
            <form onSubmit={handleAddCustom}>
              <div className="field">
                <label>Description</label>
                <input type="text" value={customDesc} onChange={(e) => setCustomDesc(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label>Qty</label>
                  <input type="number" step="1" value={customQty} onChange={(e) => setCustomQty(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>Unit price</label>
                  <input type="number" step="0.01" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} required />
                </div>
              </div>
              <label style={{ display: 'block', marginBottom: 12, cursor: 'pointer', fontSize: 14 }}>
                <input type="checkbox" checked={customTaxable} onChange={(e) => setCustomTaxable(e.target.checked)} style={{ marginRight: 6 }} />
                Taxable
              </label>
              <button className="auth-button" type="submit" disabled={addingCustom} style={{ width: 'auto', padding: '8px 20px' }}>
                {addingCustom ? 'Adding…' : 'Add to estimate'}
              </button>
            </form>
          </div>

          <div className="auth-card" style={{ maxWidth: 400 }}>
            <div className="field">
              <label>Discount</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} style={{ flex: 1 }}>
                  <option value="dollar">$</option>
                  <option value="percent">%</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  onBlur={saveDiscount}
                  style={{ flex: 2 }}
                />
              </div>
            </div>
            <p style={{ margin: '8px 0' }}>Subtotal: ${subtotal.toFixed(2)}</p>
            <p style={{ margin: '8px 0' }}>Sales tax: ${salesTax.toFixed(2)}</p>
            <p style={{ margin: '8px 0' }}>Discount: -${discountValue.toFixed(2)}</p>
            <h3 style={{ margin: '12px 0 0' }}>Estimated Total: ${totalDue.toFixed(2)}</h3>
          </div>

          <div className="auth-card" style={{ maxWidth: 500, marginTop: 24 }}>
            <h3 style={{ marginTop: 0, fontSize: 15 }}>Customer link</h3>
            <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>
              This is what the customer sees, no login required.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                readOnly
                value={publicOrigin() + '/view-invoice/' + estimate.id}
                style={{ flex: 1, padding: '8px 10px', background: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--paper)' }}
                onFocus={(e) => e.target.select()}
              />
              <button
                type="button"
                className="logout-button"
                onClick={() => navigator.clipboard.writeText(publicOrigin() + '/view-invoice/' + estimate.id)}
              >
                Copy
              </button>
              <button
                type="button"
                className="logout-button"
                onClick={() => window.open('/view-invoice/' + estimate.id, '_blank')}
              >
                Open
              </button>
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button className="auth-button" style={{ width: 'auto', padding: '8px 20px', background: '#2E7FC4' }} onClick={() => window.open('/view-invoice/' + estimate.id, '_blank')}>
                Review / Preview
              </button>
              <button className="auth-button" style={{ width: 'auto', padding: '8px 20px' }} onClick={() => handleSend('email')} disabled={sendingEmail}>
                {sendingEmail ? 'Sending…' : estimate.sent_at ? 'Re-email to Customer' : 'Email to Customer'}
              </button>
              <button className="auth-button" style={{ width: 'auto', padding: '8px 20px', background: '#0E7C66' }} onClick={() => handleSend('sms')} disabled={sendingEmail}>
                Text to Customer
              </button>
              {estimate.sent_at && (
                <span style={{ fontSize: 13, color: 'var(--mist)' }}>
                  Last sent {new Date(estimate.sent_at).toLocaleString()}
                </span>
              )}
            </div>
            {sendError && <div className="auth-error" style={{ marginTop: 10 }}>{sendError}</div>}
          </div>
        </>
      )}
      {job && <PermitPanel estimateId={estimate?.id} jobId={job.id} orgId={job.org_id} propertyId={job.property_id} profile={profile} />}
    </div>
  )
}
