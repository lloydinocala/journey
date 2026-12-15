import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { AuthorityOptions, AUTHORITY_SELECT } from './utils/authorityOptions'
import TimePicker15 from './TimePicker15'
import TripChargePicker from './TripChargePicker'
import CustomerSearchSelect from './CustomerSearchSelect'
import { IconChevronLeft } from './MobileIcons'
import { zonedToUtcIso } from './utils/tz'
import { printServiceFlyer } from './utils/serviceFlyer'
import { publicOrigin } from './utils/publicOrigin'
import MicButton from './MicButton'
import { isSalesVisitType } from './SalesVisitPanel'

function todayISO() {
  const d = new Date()
  const tz = d.getTimezoneOffset() * 60000
  return new Date(d - tz).toISOString().slice(0, 10)
}

const MODES = {
  job: { title: 'New Job', submitLabel: 'Create Job', destination: (jobId) => `/tech/${jobId}`, allowNewCustomer: true },
  'service-estimate': { title: 'New Service Estimate', submitLabel: 'Create & Start Estimate', destination: (jobId) => `/tech/estimate/${jobId}`, allowNewCustomer: true },
  'sales-visit': { title: 'New System Sales Visit', submitLabel: 'Create Sales Visit', destination: (jobId) => `/tech/${jobId}`, allowNewCustomer: true },
  'system-estimate': { title: 'New System Estimate', submitLabel: 'Create & Start Estimate', destination: (jobId) => `/tech/system-estimate/${jobId}`, allowNewCustomer: true },
}

export default function TechNewJob({ profile, mode = 'job' }) {
  const navigate = useNavigate()
  const modeConfig = MODES[mode] || MODES.job
  // Field App +ADD / Call Console hand-off: { customer: {id, display_name, is_banned}, phone, jobTypeLike }
  const handoff = useLocation().state || {}

  const [jobTypes, setJobTypes] = useState([])
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmed, setConfirmed] = useState('')
  const [error, setError] = useState('')

  const [customerMode, setCustomerMode] = useState(handoff.customer?.id || !handoff.phone ? 'existing' : 'new')

  const [existingCustomerId, setExistingCustomerId] = useState(handoff.customer?.id || '')
  const [existingCustomerBanned, setExistingCustomerBanned] = useState(!!handoff.customer?.is_banned)
  const [customerProperties, setCustomerProperties] = useState([])
  const [propertyId, setPropertyId] = useState('')
  const [qrStatus, setQrStatus] = useState(null) // { token, printed_at, org_name, org_logo_url, org_phone, address }
  const [qrBusy, setQrBusy] = useState(false)
  const [existingTenantIds, setExistingTenantIds] = useState([null, null])
  const [tenant1Name, setTenant1Name] = useState('')
  const [tenant1Phone, setTenant1Phone] = useState('')
  const [tenant2Name, setTenant2Name] = useState('')
  const [tenant2Phone, setTenant2Phone] = useState('')

  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState(handoff.phone || '')
  const [newCustomerEmail, setNewCustomerEmail] = useState('')
  const [newStreet, setNewStreet] = useState('')
  const [newUnit, setNewUnit] = useState('')
  const [newCity, setNewCity] = useState('')
  const [newState, setNewState] = useState('FL')
  const [newZip, setNewZip] = useState('')

  const [jobDate, setJobDate] = useState(todayISO())
  const [startTime, setStartTime] = useState('')
  const [durationHours, setDurationHours] = useState('1')
  const [jobType, setJobType] = useState('')
  const [serviceComplaint, setServiceComplaint] = useState('')
  const [technicianId, setTechnicianId] = useState('')
  const [technician2Id, setTechnician2Id] = useState('')
  const [technician3Id, setTechnician3Id] = useState('')
  const [technician4Id, setTechnician4Id] = useState('')
  const [tripChargeId, setTripChargeId] = useState(null)
  const [authorities, setAuthorities] = useState([])
  const [buildingAuthorityId, setBuildingAuthorityId] = useState('')
  const salesVisit = mode === 'sales-visit' || isSalesVisitType(jobType)

  useEffect(() => {
    if (!profile?.org_id) return
    setLoading(true)
    Promise.all([
      supabase.from('job_types').select('id, name').eq('org_id', profile.org_id).eq('is_active', true).order('sort_order'),
      supabase.from('users').select('id, full_name').eq('org_id', profile.org_id).eq('is_active', true).order('full_name'),
      supabase.from('building_authorities').select(AUTHORITY_SELECT).eq('org_id', profile.org_id).order('name'),
    ]).then(([typesRes, usersRes, authRes]) => {
      setJobTypes(typesRes.data || [])
      setAuthorities((authRes.data || []).filter((a) => a.is_active !== false))
      setUsers(usersRes.data || [])
      // jobTypeLike: words that must all appear in the type name, e.g. "duct estimate" → DUCT ESTIMATES
      const words = String(handoff.jobTypeLike || (mode === 'sales-visit' ? 'sales visit' : '')).toLowerCase().split(/\s+/).filter(Boolean)
      const want = words.length ? (typesRes.data || []).find((t) => words.every((w) => t.name.toLowerCase().includes(w))) : null
      if (want) setJobType(want.name)
      else if (typesRes.data && typesRes.data.length > 0) setJobType(typesRes.data[0].name)
      setLoading(false)
    })
  }, [profile?.org_id])

  useEffect(() => {
    if (existingCustomerId) {
      supabase
        .from('properties')
        .select('id, street_address, unit, city')
        .eq('customer_id', existingCustomerId)
        .eq('is_active', true)
        .order('street_address')
        .then(({ data }) => {
          setCustomerProperties(data || [])
          // One property on file (the usual case, and always the case right after adding a
          // customer) — pick it, so the form never stalls on an unchosen property.
          setPropertyId(data && data.length === 1 ? data[0].id : '')
        })
    } else {
      setCustomerProperties([])
      setPropertyId('')
    }
  }, [existingCustomerId])

  useEffect(() => {
    if (propertyId) {
      supabase
        .from('property_tenants')
        .select('id, name, phone')
        .eq('property_id', propertyId)
        .order('created_at')
        .then(({ data }) => {
          const tenants = data || []
          setExistingTenantIds([tenants[0]?.id || null, tenants[1]?.id || null])
          setTenant1Name(tenants[0]?.name || '')
          setTenant1Phone(tenants[0]?.phone || '')
          setTenant2Name(tenants[1]?.name || '')
          setTenant2Phone(tenants[1]?.phone || '')
        })
    } else {
      setExistingTenantIds([null, null])
      setTenant1Name('')
      setTenant1Phone('')
      setTenant2Name('')
      setTenant2Phone('')
    }
  }, [propertyId])

  // Does this property already have a QR flyer handed out? Drives the "print one" link below.
  useEffect(() => {
    if (!propertyId) { setQrStatus(null); return }
    let cancelled = false
    supabase.rpc('service_qr_status', { p_property_id: propertyId }).then(({ data }) => {
      if (!cancelled) setQrStatus(data || null)
    })
    return () => { cancelled = true }
  }, [propertyId])

  async function printPropertyQrFlyer() {
    if (!propertyId || qrBusy) return
    setQrBusy(true)
    const { data, error } = await supabase.rpc('mark_service_qr_printed', { p_property_id: propertyId })
    setQrBusy(false)
    if (error) { alert(error.message); return }
    printServiceFlyer({
      qrUrl: `${publicOrigin()}/r/${data.token}`,
      orgName: data.org_name,
      orgLogoUrl: data.org_logo_url,
      orgPhone: data.org_phone,
      address: data.address,
    })
    setQrStatus((s) => ({ ...(s || {}), ...data }))
  }

  async function upsertTenant(propId, tenantId, name, phone) {
    if (tenantId) {
      if (name.trim()) {
        await supabase.from('property_tenants').update({ name: name.trim(), phone: phone.trim() || null }).eq('id', tenantId)
      }
    } else if (name.trim()) {
      await supabase.from('property_tenants').insert({
        org_id: profile.org_id,
        property_id: propId,
        name: name.trim(),
        phone: phone.trim() || null,
      })
    }
  }

  async function resolvePropertyAndCustomer() {
    if (customerMode === 'existing') {
      if (!existingCustomerId) {
        setError('Select a customer.')
        return null
      }
      if (existingCustomerBanned) {
        setError('This customer is flagged Do Not Service. Contact the office before scheduling.')
        return null
      }
      if (!propertyId) {
        setError('Select a property.')
        return null
      }
      await upsertTenant(propertyId, existingTenantIds[0], tenant1Name, tenant1Phone)
      await upsertTenant(propertyId, existingTenantIds[1], tenant2Name, tenant2Phone)
      return { propertyId, customerId: existingCustomerId }
    }

    if (!newCustomerName.trim() || !newStreet.trim()) {
      setError('Customer name and street address are required.')
      return null
    }
    const { data: newCustomer, error: custError } = await supabase
      .from('customers')
      .insert({
        org_id: profile.org_id,
        display_name: newCustomerName.trim(),
        primary_phone: newCustomerPhone.trim() || null,
        email_1: newCustomerEmail.trim() || null,
      })
      .select()
      .single()
    if (custError) {
      setError(custError.message)
      return null
    }

    const { data: newProperty, error: propError } = await supabase
      .from('properties')
      .insert({
        org_id: profile.org_id,
        customer_id: newCustomer.id,
        street_address: newStreet.trim(),
        unit: newUnit.trim() || null,
        city: newCity.trim() || null,
        state: newState.trim() || null,
        zip: newZip.trim() || null,
      })
      .select()
      .single()
    if (propError) {
      setError(propError.message)
      return null
    }

    return { propertyId: newProperty.id, customerId: newCustomer.id }
  }

  // Turn a save failure into something the tech can act on. A thrown/fetch error means
  // the write never reached the server (almost always a dropped connection); a returned
  // error carries the server's reason. Either way the form state is left untouched.
  function saveErrorText(err) {
    const m = (err && (err.message || err.error_description)) || ''
    if (!m || /fetch|network|failed to|timeout|connection|offline/i.test(m)) {
      return "Couldn't save — check your connection and try again. Nothing you entered has been lost."
    }
    return m + ' — nothing you entered has been lost, please try again.'
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (mode !== 'system-estimate' && !jobDate) {
      setError('Date is required.')
      return
    }

    setSaving(true)
    try {
      const resolved = await resolvePropertyAndCustomer()
      if (!resolved) {
        setSaving(false)
        return
      }

      // System-sale estimate: property-based, no job, no service call.
      if (mode === 'system-estimate') {
        const { count } = await supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('org_id', profile.org_id).eq('kind', 'estimate')
        const num = 'EST-' + String((count || 0) + 1).padStart(4, '0')
        const { data: created, error: estErr } = await supabase.from('invoices').insert({
          org_id: profile.org_id,
          invoice_number: num,
          kind: 'estimate',
          estimate_type: 'system',
          job_id: null,
          property_id: resolved.propertyId,
          bills_to_customer_id: resolved.customerId,
          invoice_date: new Date().toISOString().slice(0, 10),
          discount_type: 'dollar',
        }).select('id').single()
        if (estErr) { setError(saveErrorText(estErr)); setSaving(false); return }
        setSaving(false)
        navigate(`/tech/system-estimate-guided/${created.id}`)
        return
      }

      const startTimestamp = startTime ? zonedToUtcIso(jobDate, startTime) : null
      const techIds = [technicianId, technician2Id, technician3Id, technician4Id].filter(Boolean)

      // Create the job + assignments in one server-side call. Job numbering and
      // assignment happen inside create_tech_job (SECURITY DEFINER), so it stays
      // correct even when the caller can only see their own jobs under RLS.
      const { data: newJobId, error: insertError } = await supabase.rpc('create_tech_job', {
        p_property_id: resolved.propertyId,
        p_customer_id: resolved.customerId,
        p_job_date: jobDate,
        p_start_time: startTimestamp,
        p_duration_hours: durationHours ? parseFloat(durationHours) : null,
        p_job_type: jobType,
        p_service_complaint: serviceComplaint.trim() || null,
        p_trip_charge_price_id: tripChargeId || null,
        p_tech_ids: techIds,
      })

      if (insertError) {
        setError(saveErrorText(insertError))
        setSaving(false)
        return
      }

      if (salesVisit && buildingAuthorityId) await supabase.from('jobs').update({ building_authority_id: buildingAuthorityId }).eq('id', newJobId)
      setSaving(false)
      // Show a clear confirmation in the middle of the screen, then open the new job.
      setConfirmed(salesVisit ? 'Sales visit created' : mode === 'job' ? 'Job creation confirmed' : 'Estimate creation confirmed')
      setTimeout(() => navigate(modeConfig.destination(newJobId)), 1400)
    } catch (err) {
      // A dropped connection (or any unexpected throw) lands here: the write did not
      // reach the server, so nothing was created. The form's fields are all still set.
      setError(saveErrorText(err))
      setSaving(false)
    }
  }

  return (
    <div className="mobile-shell">
      {confirmed && (
        <div role="status" aria-live="assertive" style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.45)', padding: 24 }}>
          <div style={{ background: '#fff', borderRadius: 16, padding: '26px 28px', maxWidth: 320, width: '100%', textAlign: 'center', boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#E7F6EC', color: '#1E7B3A', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 30, fontWeight: 800 }}>✓</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#1E7B3A' }}>{confirmed}</div>
          </div>
        </div>
      )}
      <div className="mobile-header job-detail-header">
        <button className="mobile-back" onClick={() => navigate(-1)}><IconChevronLeft /></button>
        <div className="job-detail-header-text">
          <div className="job-detail-title">{mode === 'job' && salesVisit ? MODES['sales-visit'].title : modeConfig.title}</div>
        </div>
      </div>

      <div className="mobile-body">
        {loading ? (
          <p style={{ color: 'var(--mist)' }}>Loading…</p>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {mode === 'job' && jobTypes.some((t) => isSalesVisitType(t.name)) && (
              <div className="mode-toggle-row">
                <button type="button" className={!salesVisit ? 'active' : ''} onClick={() => { if (salesVisit) { const t = jobTypes.find((x) => !isSalesVisitType(x.name)); if (t) setJobType(t.name) } }}>
                  Service Job
                </button>
                <button type="button" className={salesVisit ? 'active' : ''} onClick={() => { const t = jobTypes.find((x) => isSalesVisitType(x.name)); if (t) setJobType(t.name) }}>
                  New System Sales Visit
                </button>
              </div>
            )}
            {modeConfig.allowNewCustomer && (
              <div className="mode-toggle-row">
                <button type="button" className={customerMode === 'existing' ? 'active' : ''} onClick={() => setCustomerMode('existing')}>
                  Existing Customer
                </button>
                <button type="button" className={customerMode === 'new' ? 'active' : ''} onClick={() => setCustomerMode('new')}>
                  New Customer
                </button>
              </div>
            )}

            {customerMode === 'existing' ? (
              <>
                <div className="section-card">
                  <div className="section-card-header"><span>Customer</span></div>
                  <div className="section-card-body">
                    <div className="mobile-field">
                      <label>Customer</label>
                      <CustomerSearchSelect
                        orgId={profile.org_id}
                        value={existingCustomerId}
                        onChange={(id, customer) => {
                          setExistingCustomerId(id)
                          setExistingCustomerBanned(customer?.is_banned || false)
                        }}
                      />
                    </div>
                  </div>
                </div>

                {existingCustomerId && (
                  <div className="section-card">
                    <div className="section-card-header"><span>Property</span></div>
                    <div className="section-card-body">
                      <div className="mobile-field">
                        <label>Property</label>
                        <select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} required>
                          <option value="">
                            {customerProperties.length === 0 ? 'No properties on file for this customer' : 'Select…'}
                          </option>
                          {customerProperties.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.street_address}{p.unit ? ` #${p.unit}` : ''}{p.city ? `, ${p.city}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {propertyId && (
                        <>
                          <p style={{ fontSize: 11.5, color: 'var(--mist)', margin: '10px 0 6px' }}>
                            Tenants on file — edit if anything's changed
                          </p>
                          <div className="mobile-field-row">
                            <div className="mobile-field"><label>Tenant 1</label><input type="text" value={tenant1Name} onChange={(e) => setTenant1Name(e.target.value)} /></div>
                            <div className="mobile-field"><label>Phone</label><input type="tel" value={tenant1Phone} onChange={(e) => setTenant1Phone(e.target.value)} /></div>
                          </div>
                          <div className="mobile-field-row">
                            <div className="mobile-field"><label>Tenant 2</label><input type="text" value={tenant2Name} onChange={(e) => setTenant2Name(e.target.value)} /></div>
                            <div className="mobile-field"><label>Phone</label><input type="tel" value={tenant2Phone} onChange={(e) => setTenant2Phone(e.target.value)} /></div>
                          </div>

                          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line, #E2E6ED)' }}>
                            {qrStatus?.printed_at ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 12.5, color: '#15803D', fontWeight: 700 }}>✓ This property has a QR code</span>
                                <button type="button" disabled={qrBusy} onClick={printPropertyQrFlyer}
                                  style={{ fontSize: 12.5, padding: '5px 12px', borderRadius: 8, border: '1px solid var(--border, #D5DAE1)', background: '#fff', color: '#0f172a', cursor: 'pointer' }}>
                                  {qrBusy ? 'Preparing…' : 'Reprint flyer'}
                                </button>
                              </div>
                            ) : (
                              <>
                                <p style={{ fontSize: 11.5, color: 'var(--mist)', margin: '0 0 6px' }}>No QR code handed out for this property yet.</p>
                                <button type="button" disabled={qrBusy} onClick={printPropertyQrFlyer}
                                  style={{ fontSize: 13, fontWeight: 700, padding: '9px 14px', borderRadius: 8, border: 'none', background: '#176E7A', color: '#fff', cursor: 'pointer', width: '100%' }}>
                                  {qrBusy ? 'Preparing…' : 'Print QR flyer to hand to the tech'}
                                </button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {existingCustomerBanned && (
                  <p style={{ color: '#C0392B', fontSize: 12.5, margin: '0 0 12px' }}>
                    This customer is flagged Do Not Service. Contact the office before scheduling.
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="section-card">
                  <div className="section-card-header"><span>New Customer</span></div>
                  <div className="section-card-body">
                    <div className="mobile-field">
                      <label>Customer Name</label>
                      <input type="text" value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)} placeholder="e.g. Jane Smith" required={customerMode === 'new'} />
                    </div>
                    <div className="mobile-field-row">
                      <div className="mobile-field"><label>Phone</label><input type="tel" value={newCustomerPhone} onChange={(e) => setNewCustomerPhone(e.target.value)} /></div>
                      <div className="mobile-field"><label>Email</label><input type="email" value={newCustomerEmail} onChange={(e) => setNewCustomerEmail(e.target.value)} /></div>
                    </div>
                  </div>
                </div>

                <div className="section-card">
                  <div className="section-card-header"><span>New Property</span></div>
                  <div className="section-card-body">
                    <div className="mobile-field">
                      <label>Street Address</label>
                      <input type="text" value={newStreet} onChange={(e) => setNewStreet(e.target.value)} required={customerMode === 'new'} />
                    </div>
                    <div className="mobile-field-row">
                      <div className="mobile-field"><label>Unit</label><input type="text" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} /></div>
                      <div className="mobile-field"><label>City</label><input type="text" value={newCity} onChange={(e) => setNewCity(e.target.value)} /></div>
                    </div>
                    <div className="mobile-field-row">
                      <div className="mobile-field"><label>State</label><input type="text" value={newState} onChange={(e) => setNewState(e.target.value)} /></div>
                      <div className="mobile-field"><label>Zip</label><input type="text" value={newZip} onChange={(e) => setNewZip(e.target.value)} /></div>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="section-card">
              <div className="section-card-header"><span>Schedule</span></div>
              <div className="section-card-body">
                <div className="mobile-field-row">
                  <div className="mobile-field"><label>Date</label><input type="date" value={jobDate} onChange={(e) => setJobDate(e.target.value)} required /></div>
                  <div className="mobile-field"><label>Start Time</label><TimePicker15 value={startTime} onChange={setStartTime} /></div>
                </div>
                <div className="mobile-field-row">
                  <div className="mobile-field"><label>Duration (hrs)</label><select value={durationHours} onChange={(e) => setDurationHours(e.target.value)}>
                    {Array.from({ length: 40 }, (_, i) => { const n = (i + 1) * 0.25; const v = String(n); return <option key={v} value={v}>{(Number.isInteger(n) ? n.toFixed(1) : v)} hr</option> })}
                  </select></div>
                  <div className="mobile-field">
                    <label>Job Type</label>
                    <select value={jobType} onChange={(e) => setJobType(e.target.value)}>
                      {jobTypes.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
                    </select>
                  </div>
                </div>
                {salesVisit && (
                  <div className="mobile-field">
                    <label>Building Authority</label>
                    <select value={buildingAuthorityId} onChange={(e) => setBuildingAuthorityId(e.target.value)}>
                      <option value="">Choose now or on the job card…</option>
                      <AuthorityOptions authorities={authorities} />
                    </select>
                  </div>
                )}
                <div className="mobile-field">
                  <label>{salesVisit ? 'Notes' : 'Issue / Notes'}</label>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="text" value={serviceComplaint} onChange={(e) => setServiceComplaint(e.target.value)}  placeholder={salesVisit ? 'e.g. Customer wants options for a new heat pump' : 'e.g. No cooling'} style={{ flex: 1, minWidth: 0 }} />
                    <MicButton className="msg-mic" value={serviceComplaint} onChange={setServiceComplaint} />
                  </div>
                </div>
                {[
                  { label: salesVisit ? 'Salesperson' : 'Technician 1', value: technicianId, set: setTechnicianId },
                  { label: 'Technician 2', value: technician2Id, set: setTechnician2Id },
                  { label: 'Technician 3', value: technician3Id, set: setTechnician3Id },
                  { label: 'Technician 4', value: technician4Id, set: setTechnician4Id },
                ].reduce((rows, slot, idx) => {
                  if (idx % 2 === 0) rows.push([slot])
                  else rows[rows.length - 1].push(slot)
                  return rows
                }, []).map((pair, rowIdx) => {
                  const chosen = [technicianId, technician2Id, technician3Id, technician4Id].filter(Boolean)
                  return (
                    <div className="mobile-field-row" key={rowIdx}>
                      {pair.map((slot) => {
                        const availableUsers = users.filter((u) => u.id === slot.value || !chosen.includes(u.id))
                        return (
                          <div className="mobile-field" key={slot.label}>
                            <label>{slot.label}</label>
                            <select value={slot.value} onChange={(e) => slot.set(e.target.value)}>
                              <option value="">Unassigned</option>
                              {availableUsers.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                            </select>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>

            {!salesVisit && (
            <div className="section-card">
              <div className="section-card-header"><span>Trip Charge</span></div>
              <div className="section-card-body">
                <TripChargePicker orgId={profile.org_id} value={tripChargeId} onChange={setTripChargeId} />
              </div>
            </div>
            )}

            {error && (
              <div role="alert" style={{ color: '#8A1C10', background: '#FDECEA', border: '1px solid #F5C6C0', borderRadius: 8, padding: '10px 12px', fontSize: 13.5, fontWeight: 600, marginBottom: 12 }}>
                {error}
              </div>
            )}

            <button className="action-btn primary" style={{ width: '100%', padding: '13px 0', fontSize: 14 }} type="submit" disabled={saving || !!confirmed}>
              {saving ? 'Creating…' : (mode === 'job' && salesVisit ? MODES['sales-visit'].submitLabel : modeConfig.submitLabel)}
            </button>
            {/* Room below the button so Android's on-screen Home/Back bar never covers it */}
            <div aria-hidden="true" style={{ height: 'calc(96px + var(--safe-area-inset-bottom, 0px))' }} />
          </form>
        )}
      </div>
    </div>
  )
}
