import { useState, useEffect } from 'react'
import PlaceFilterOrderModal from './PlaceFilterOrderModal'
import { useNavigate } from 'react-router-dom'
import { isSalesVisitType } from './SalesVisitPanel'
import { supabase } from './utils/supabase'
import { AuthorityOptions, AUTHORITY_SELECT } from './utils/authorityOptions'
import { confirmNotOut } from './TimeOffNotice'
import TripChargePicker from './TripChargePicker'
import CustomerSearchSelect from './CustomerSearchSelect'
import PropertySearchSelect from './PropertySearchSelect'
import RelationshipSelect from './RelationshipSelect'
import NewTaskModal from './NewTaskModal'
import TimePicker15 from './TimePicker15'
import { zonedToUtcIso } from './utils/tz'

// The +New ▾ "New Filter Order" item opens its own form.
export default function QuickAddModal(props) {
  if (props.mode === 'filterOrder') return <PlaceFilterOrderModal orgId={props.orgId} onClose={props.onClose} onCreated={props.onCreated} />
  // New System Sales Visit = the New Job form with the sales-visit type picked and a Building Authority box.
  if (props.mode === 'salesVisit') return <QuickAddModalInner {...props} mode="job" salesVisit />
  return <QuickAddModalInner {...props} />
}

function QuickAddModalInner({ mode, orgId, profile, onClose, onCreated, prefillCustomerId = '', projectId = null, field = false, salesVisit = false }) {
  const navigate = useNavigate()
  const [customerProperties, setCustomerProperties] = useState([])
  const [users, setUsers] = useState([])
  const [jobTypes, setJobTypes] = useState([])
  const [authorities, setAuthorities] = useState([])
  const [buildingAuthorityId, setBuildingAuthorityId] = useState('')
  const [jobProjects, setJobProjects] = useState([])
  const [pickedProjectId, setPickedProjectId] = useState('')
  const [allJobs, setAllJobs] = useState([])

  const [customerMode, setCustomerMode] = useState('existing')
  const [jobLookupMode, setJobLookupMode] = useState('customer')
  const [existingCustomerId, setExistingCustomerId] = useState(prefillCustomerId || '')
  const [existingCustomerBanned, setExistingCustomerBanned] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCompany, setNewCompany] = useState('')
  const [newFirstName, setNewFirstName] = useState('')
  const [newLastName, setNewLastName] = useState('')
  const [newSpouseName, setNewSpouseName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [newCustomerPhone2, setNewCustomerPhone2] = useState('')
  const [newCustomerEmail, setNewCustomerEmail] = useState('')
  const [newCustomerEmail2, setNewCustomerEmail2] = useState('')
  const [newAcquireDate, setNewAcquireDate] = useState('')
  const [newCustomerNotes, setNewCustomerNotes] = useState('')

  const [propertyMode, setPropertyMode] = useState('existing')
  const [existingPropertyId, setExistingPropertyId] = useState('')
  const [existingTenantIds, setExistingTenantIds] = useState([null, null])
  const [newBillToCustomerId, setNewBillToCustomerId] = useState('')
  const [newStreet, setNewStreet] = useState('')
  const [newUnit, setNewUnit] = useState('')
  const [newCity, setNewCity] = useState('')
  const [newCounty, setNewCounty] = useState('')
  const [newState, setNewState] = useState('FL')
  const [newZip, setNewZip] = useState('')
  const [newGateCode, setNewGateCode] = useState('')
  const [newTenantName, setNewTenantName] = useState('')
  const [newTenantPhone, setNewTenantPhone] = useState('')
  const [newTenant2Name, setNewTenant2Name] = useState('')
  const [newTenant2Phone, setNewTenant2Phone] = useState('')
  const [newTenantRelationship, setNewTenantRelationship] = useState('')
  const [newTenant2Relationship, setNewTenant2Relationship] = useState('')
  const [newPropertyNotes, setNewPropertyNotes] = useState('')

  const [jobDate, setJobDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [durationHours, setDurationHours] = useState('1')
  const [jobType, setJobType] = useState('')
  const [serviceComplaint, setServiceComplaint] = useState('')
  const [technicianId, setTechnicianId] = useState('')
  const [technician2Id, setTechnician2Id] = useState('')
  const [technician3Id, setTechnician3Id] = useState('')
  const [technician4Id, setTechnician4Id] = useState('')
  const [tripChargeId, setTripChargeId] = useState(null)
  const [authDiagnoseOnly, setAuthDiagnoseOnly] = useState(false)
  const [authLimitAmount, setAuthLimitAmount] = useState('')
  const [readNotesBefore, setReadNotesBefore] = useState(false)
  const [privateNotes, setPrivateNotes] = useState('')
  const [overrideBan, setOverrideBan] = useState(false)

  const [continueSearchText, setContinueSearchText] = useState('')
  const [selectedContinueJob, setSelectedContinueJob] = useState(null)
  const [contJobDate, setContJobDate] = useState('')
  const [contStartTime, setContStartTime] = useState('')
  const [contDuration, setContDuration] = useState('1')
  const [contJobType, setContJobType] = useState('')
  const [contComplaint, setContComplaint] = useState('')
  const [contTechnicianId, setContTechnicianId] = useState('')
  const [contTechnician2Id, setContTechnician2Id] = useState('')
  const [contTechnician3Id, setContTechnician3Id] = useState('')
  const [contTechnician4Id, setContTechnician4Id] = useState('')
  const [contTripChargeId, setContTripChargeId] = useState(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const canOverrideBan = profile.role === 'super_admin' || profile.role === 'org_admin'
  const selectedCustomerIsBanned = customerMode === 'existing' ? existingCustomerBanned : false

  useEffect(() => {
    if (mode === 'job') {
      supabase.from('users').select('id, full_name').eq('org_id', orgId).order('full_name').then(({ data }) => setUsers(data || []))
      supabase
        .from('job_types')
        .select('id, name, project_mode')
        .eq('org_id', orgId)
        .eq('is_active', true)
        .order('sort_order')
        .then(({ data }) => {
          setJobTypes(data || [])
          const sv = salesVisit ? (data || []).find((t) => isSalesVisitType(t.name)) : null
          if (sv) setJobType(sv.name)
          else if (data && data.length > 0) setJobType(data[0].name)
        })
      supabase.from('building_authorities').select(AUTHORITY_SELECT).eq('org_id', orgId).order('name')
        .then(({ data }) => setAuthorities((data || []).filter((a) => a.is_active !== false)))
      supabase.from('projects').select('id, name, project_number, property_id').eq('org_id', orgId).eq('status', 'active').order('created_at', { ascending: false }).then(({ data }) => setJobProjects(data || []))
    }
    if (mode === 'continueJob') {
      supabase.from('users').select('id, full_name').eq('org_id', orgId).order('full_name').then(({ data }) => setUsers(data || []))
      supabase
        .from('job_types')
        .select('id, name')
        .eq('org_id', orgId)
        .eq('is_active', true)
        .order('sort_order')
        .then(({ data }) => {
          setJobTypes(data || [])
          if (data && data.length > 0) setContJobType(data[0].name)
        })
      supabase
        .from('jobs')
        .select('id, job_number, segment, status, property_id, customer_id, trip_charge_price_id, properties(street_address, customers!properties_customer_id_fkey(display_name))')
        .eq('org_id', orgId)
        .then(({ data }) => setAllJobs(data || []))
    }
    if (mode === 'pickEstimateJob' || mode === 'pickInvoiceJob' || mode === 'pickSystemEstimateJob') {
      supabase
        .from('jobs')
        .select('id, job_number, segment, status, property_id, customer_id, trip_charge_price_id, properties(street_address, customers!properties_customer_id_fkey(display_name))')
        .eq('org_id', orgId)
        .then(({ data }) => setAllJobs(data || []))
    }
  }, [orgId, mode])

  useEffect(() => {
    if (mode === 'job' && customerMode === 'existing' && existingCustomerId) {
      supabase
        .from('properties')
        .select('id, street_address, unit')
        .eq('customer_id', existingCustomerId)
        .eq('is_active', true)
        .order('street_address')
        .then(({ data }) => {
          setCustomerProperties(data || [])
          setPropertyMode((data || []).length > 0 ? 'existing' : 'new')
          setExistingPropertyId('')
        })
    } else {
      setCustomerProperties([])
    }
  }, [existingCustomerId, customerMode, mode])

  // Dependent on the property, not just the customer: once a specific existing
  // property is picked, pull its current tenants so they auto-populate — editable,
  // not just read-only — rather than making the office re-type info that's already
  // on file.
  useEffect(() => {
    if (mode === 'job' && propertyMode === 'existing' && existingPropertyId) {
      supabase
        .from('property_tenants')
        .select('id, name, phone, relationship')
        .eq('property_id', existingPropertyId)
        .order('created_at')
        .then(({ data }) => {
          const tenants = data || []
          setExistingTenantIds([tenants[0]?.id || null, tenants[1]?.id || null])
          setNewTenantName(tenants[0]?.name || '')
          setNewTenantPhone(tenants[0]?.phone || '')
          setNewTenantRelationship(tenants[0]?.relationship || '')
          setNewTenant2Name(tenants[1]?.name || '')
          setNewTenant2Phone(tenants[1]?.phone || '')
          setNewTenant2Relationship(tenants[1]?.relationship || '')
        })
    } else if (propertyMode !== 'existing') {
      setExistingTenantIds([null, null])
    }
  }, [existingPropertyId, propertyMode, mode])

  function jobNumberDisplay(job) {
    return job.job_number + (job.segment > 1 ? ' · Seg ' + job.segment : '')
  }

  const continueMatches = allJobs.filter((j) => {
    if (!continueSearchText) return false
    const q = continueSearchText.toLowerCase()
    return (
      j.job_number?.toLowerCase().includes(q) ||
      j.properties?.street_address?.toLowerCase().includes(q) ||
      j.properties?.customers?.display_name?.toLowerCase().includes(q)
    )
  }).slice(0, 8)

  function pickContinueJob(job) {
    setSelectedContinueJob(job)
    setContinueSearchText('')
    setContJobDate('')
    setContStartTime('')
    setContDuration('1')
    setContComplaint('')
    setContTechnicianId('')
    setContTechnician2Id('')
    setContTechnician3Id('')
    setContTechnician4Id('')
    setContTripChargeId(job.trip_charge_price_id || null)
  }

  async function handleContinueSubmit(e) {
    e.preventDefault()
    setError('')
    if (!selectedContinueJob) {
      setError('Please pick a job.')
      return
    }
    if (contJobDate && !(await confirmNotOut(orgId, contJobDate, [contTechnicianId, contTechnician2Id, contTechnician3Id, contTechnician4Id]))) return
    setSaving(true)

    const maxSegment = allJobs
      .filter((j) => j.job_number === selectedContinueJob.job_number)
      .reduce((max, j) => Math.max(max, j.segment || 1), 1)

    const startTimestamp = contStartTime ? zonedToUtcIso(contJobDate, contStartTime) : null

    const { data: newSegmentJob, error: jobErr } = await supabase
      .from('jobs')
      .insert({
        org_id: orgId,
        project_id: projectId || null,
        job_number: selectedContinueJob.job_number,
        segment: maxSegment + 1,
        property_id: selectedContinueJob.property_id,
        customer_id: selectedContinueJob.customer_id,
        job_date: contJobDate || null,
        start_time: startTimestamp,
        duration_hours: contDuration ? parseFloat(contDuration) : null,
        job_type: contJobType,
        service_complaint: contComplaint.trim() || null,
        trip_charge_price_id: contTripChargeId || null,
        status: contJobDate ? 'scheduled' : 'unscheduled',
        // With no date, stage it into the Calendar's Needs Dispatch tray so it
        // can be scheduled later (the tray reads date_pending).
        date_pending: contJobDate ? false : true,
      })
      .select()
      .single()

    if (jobErr) {
      setError(jobErr.message)
      setSaving(false)
      return
    }

    const contTechIds = [...new Set([contTechnicianId, contTechnician2Id, contTechnician3Id, contTechnician4Id].filter(Boolean))]
    if (contTechIds.length) {
      await supabase.from('job_technicians').insert(
        contTechIds.map((uid, idx) => ({ org_id: orgId, job_id: newSegmentJob.id, user_id: uid, sort_order: idx + 1 }))
      )
    }

    setSaving(false)
    onCreated()
    onClose()
  }

  async function upsertTenant(propertyId, tenantId, name, phone, relationship) {
    if (tenantId) {
      if (name.trim()) {
        await supabase.from('property_tenants').update({ name: name.trim(), phone: phone.trim() || null, relationship: relationship || null }).eq('id', tenantId)
      }
    } else if (name.trim()) {
      await supabase.from('property_tenants').insert({
        org_id: orgId,
        property_id: propertyId,
        name: name.trim(),
        phone: phone.trim() || null,
        relationship: relationship || null,
      })
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (jobDate && !(await confirmNotOut(orgId, jobDate, [technicianId, technician2Id, technician3Id, technician4Id]))) return
    setSaving(true)

    try {
      let customerId = existingCustomerId
      let customerIsBanned = false
      const needsNewCustomer = mode === 'customer' || customerMode === 'new'

      if (needsNewCustomer) {
        if (!newCustomerName.trim()) throw new Error('Customer name is required.')
      } else {
        if (!existingCustomerId) throw new Error('Please select a customer.')
        customerIsBanned = existingCustomerBanned
      }

      if (mode === 'job' && customerIsBanned && (!canOverrideBan || !overrideBan)) {
        throw new Error(
          canOverrideBan
            ? 'This customer is flagged Do Not Service. Check the override box to proceed.'
            : 'This customer is flagged Do Not Service. An admin must schedule this job.'
        )
      }

      if (needsNewCustomer) {
        const { data: newCust, error: custErr } = await supabase
          .from('customers')
          .insert({
            org_id: orgId,
            display_name: newCustomerName.trim(),
            company: newCompany.trim() || null,
            first_name: newFirstName.trim() || null,
            last_name: newLastName.trim() || null,
            spouse_name: newSpouseName.trim() || null,
            primary_phone: newCustomerPhone.trim() || null,
            secondary_phone: newCustomerPhone2.trim() || null,
            email_1: newCustomerEmail.trim() || null,
            email_2: newCustomerEmail2.trim() || null,
            acquire_date: newAcquireDate || null,
            notes: newCustomerNotes.trim() || null,
          })
          .select()
          .single()
        if (custErr) throw custErr
        customerId = newCust.id
      }

      if (mode === 'customer') {
        onCreated()
        onClose()
        return
      }

      let propertyId = existingPropertyId
      const needsNewProperty = customerMode === 'new' || propertyMode === 'new' || mode === 'property'

      if (needsNewProperty) {
        if (!newStreet.trim()) throw new Error('Street address is required.')
        const { data: newProp, error: propErr } = await supabase
          .from('properties')
          .insert({
            org_id: orgId,
            customer_id: customerId,
            bill_to_customer_id: newBillToCustomerId || null,
            street_address: newStreet.trim(),
            unit: newUnit.trim() || null,
            city: newCity.trim() || null,
            county: newCounty.trim() || null,
            state: newState.trim() || null,
            zip: newZip.trim() || null,
            gate_code: newGateCode.trim() || null,
            notes: newPropertyNotes.trim() || null,
          })
          .select()
          .single()
        if (propErr) throw propErr
        propertyId = newProp.id

        if (newTenantName.trim()) {
          await supabase.from('property_tenants').insert({
            org_id: orgId,
            property_id: propertyId,
            name: newTenantName.trim(),
            phone: newTenantPhone.trim() || null,
            relationship: newTenantRelationship || null,
          })
        }
        if (newTenant2Name.trim()) {
          await supabase.from('property_tenants').insert({
            org_id: orgId,
            property_id: propertyId,
            name: newTenant2Name.trim(),
            phone: newTenant2Phone.trim() || null,
            relationship: newTenant2Relationship || null,
          })
        }
      } else {
        if (!existingPropertyId) throw new Error('Please select a property.')
        // Persist any tenant edits made against the existing property (or add
        // tenants that weren't on file before) rather than silently discarding them.
        await upsertTenant(propertyId, existingTenantIds[0], newTenantName, newTenantPhone, newTenantRelationship)
        await upsertTenant(propertyId, existingTenantIds[1], newTenant2Name, newTenant2Phone, newTenant2Relationship)
      }

      if (mode === 'property') {
        onCreated()
        onClose()
        return
      }

      if (!jobDate) throw new Error('Job date is required.')

      const startTimestamp = startTime ? zonedToUtcIso(jobDate, startTime) : null

      // Next free job number = highest existing + 1 (the database works it out). If someone
      // else grabs the same number in the same instant, take the next one and try again.
      let newJob = null, jobErr = null
      for (let attempt = 0; attempt < 3; attempt++) {
      const { data: jobNumber, error: numErr } = await supabase.rpc('next_job_number', { p_org: orgId })
      if (numErr) throw numErr
      ;({ data: newJob, error: jobErr } = await supabase
        .from('jobs')
        .insert({
          org_id: orgId,
          project_id: projectId || pickedProjectId || null,
          job_number: jobNumber,
          segment: 1,
          property_id: propertyId,
          customer_id: customerId,
          job_date: jobDate,
          start_time: startTimestamp,
          duration_hours: durationHours ? parseFloat(durationHours) : null,
          job_type: jobType,
          service_complaint: serviceComplaint.trim() || null,
          trip_charge_price_id: isSalesVisitType(jobType) ? null : (tripChargeId || null),
          ...(isSalesVisitType(jobType) && buildingAuthorityId ? { building_authority_id: buildingAuthorityId } : {}),
          auth_diagnose_only: authDiagnoseOnly,
          auth_limit_amount: authDiagnoseOnly ? null : (authLimitAmount ? parseFloat(authLimitAmount) : null),
          read_notes_before_job: readNotesBefore,
          internal_notes: privateNotes.trim() || null,
        })
        .select()
        .single())
      if (!jobErr || !String(jobErr.message || '').includes('jobs_number_segment_unique')) break
      }
      if (jobErr) throw jobErr

      const techIds = [technicianId, technician2Id, technician3Id, technician4Id].filter(Boolean)
      if (techIds.length > 0) {
        await supabase.from('job_technicians').insert(
          techIds.map((userId, idx) => ({
            org_id: orgId,
            job_id: newJob.id,
            user_id: userId,
            sort_order: idx + 1,
          }))
        )
      }

      onCreated(newJob)
      onClose()
      // A New System Sales Visit opens straight onto its sales visit card (the mockup layout).
      if (isSalesVisitType(jobType)) navigate(`/tech/${newJob.id}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (mode === 'task') {
    return <NewTaskModal orgId={orgId} profile={profile} onClose={onClose} onCreated={onCreated} />
  }

  if (mode === 'pickEstimateJob' || mode === 'pickInvoiceJob' || mode === 'pickSystemEstimateJob') {
    const target = mode === 'pickEstimateJob' ? 'estimate' : mode === 'pickSystemEstimateJob' ? 'system-estimate' : 'invoice'
    const label = mode === 'pickEstimateJob' ? 'New Estimate' : mode === 'pickSystemEstimateJob' ? 'New System Estimate' : 'New Invoice'
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
          <h3>{label} — Pick a Job</h3>
          <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 0 }}>
            Search for the job this {target} is for.
          </p>
          <input
            type="text"
            value={continueSearchText}
            onChange={(e) => setContinueSearchText(e.target.value)}
            placeholder="Search by Job #, address, or customer…"
            style={{ width: '100%', padding: '8px 10px', background: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--paper)', boxSizing: 'border-box', marginBottom: 8 }}
          />
          {continueMatches.map((j) => (
            <div
              key={j.id}
              onClick={() => { navigate(field ? `/tech/${target}/${j.id}` : `/${target}/${j.id}`); onClose() }}
              style={{ padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid var(--border)', fontSize: 14 }}
            >
              <strong>{jobNumberDisplay(j)}</strong> — {j.properties?.street_address} — <span className={`status-pill status-${j.status}`} style={{ marginLeft: 4 }}>{j.status}</span>
            </div>
          ))}
          {continueSearchText && continueMatches.length === 0 && (
            <p style={{ color: 'var(--mist)', fontSize: 13 }}>No matching jobs found.</p>
          )}
          <div style={{ marginTop: 16 }}>
            <button type="button" className="logout-button" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    )
  }

  if (mode === 'continueJob') {
    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
          <h3>Add Segment</h3>
          {!selectedContinueJob ? (
            <>
              <input
                type="text"
                value={continueSearchText}
                onChange={(e) => setContinueSearchText(e.target.value)}
                placeholder="Search by Job #, address, or customer…"
                style={{ width: '100%', padding: '8px 10px', background: 'var(--ink)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--paper)', boxSizing: 'border-box', marginBottom: 8 }}
              />
              {continueMatches.map((j) => (
                <div
                  key={j.id}
                  onClick={() => pickContinueJob(j)}
                  style={{ padding: '8px 10px', cursor: 'pointer', borderBottom: '1px solid var(--border)', fontSize: 14 }}
                >
                  <strong>{jobNumberDisplay(j)}</strong> — {j.properties?.street_address} — <span className={`status-pill status-${j.status}`} style={{ marginLeft: 4 }}>{j.status}</span>
                </div>
              ))}
              {continueSearchText && continueMatches.length === 0 && (
                <p style={{ color: 'var(--mist)', fontSize: 13 }}>No matching jobs found.</p>
              )}
              <div style={{ marginTop: 16 }}>
                <button type="button" className="logout-button" onClick={onClose}>Cancel</button>
              </div>
            </>
          ) : (
            <form onSubmit={handleContinueSubmit}>
              <p style={{ fontSize: 14, marginBottom: 4 }}>
                Continuing <strong>{selectedContinueJob.job_number}</strong> at {selectedContinueJob.properties?.street_address}
              </p>
              <button
                type="button"
                className="logout-button"
                style={{ marginBottom: 12 }}
                onClick={() => setSelectedContinueJob(null)}
              >
                Choose a different job
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="contDate">Date <span style={{ color: 'var(--mist)', fontWeight: 400 }}>(optional)</span></label>
                  <input id="contDate" type="date" value={contJobDate} onChange={(e) => setContJobDate(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="contStart">Start time</label>
                  <TimePicker15 id="contStart" value={contStartTime} onChange={setContStartTime} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="contDuration">Duration (hrs)</label>
                  <select id="contDuration" value={contDuration} onChange={(e) => setContDuration(e.target.value)}>
                    {Array.from({ length: 40 }, (_, i) => { const n = (i + 1) * 0.25; const v = String(n); return <option key={v} value={v}>{(Number.isInteger(n) ? n.toFixed(1) : v)} hr</option> })}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="contType">Type</label>
                <select id="contType" value={contJobType} onChange={(e) => setContJobType(e.target.value)}>
                  {jobTypes.map((t) => (
                    <option key={t.id} value={t.name}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="contComplaint">What's happening this visit</label>
                <input id="contComplaint" type="text" value={contComplaint} onChange={(e) => setContComplaint(e.target.value)} placeholder="e.g. Install ordered part" />
              </div>
              {[
                { label: 'Technician 1', value: contTechnicianId, set: setContTechnicianId },
                { label: 'Technician 2', value: contTechnician2Id, set: setContTechnician2Id },
                { label: 'Technician 3', value: contTechnician3Id, set: setContTechnician3Id },
                { label: 'Technician 4', value: contTechnician4Id, set: setContTechnician4Id },
              ].map((slot, idx) => {
                const chosen = [contTechnicianId, contTechnician2Id, contTechnician3Id, contTechnician4Id].filter(Boolean)
                const availableUsers = users.filter((u) => u.id === slot.value || !chosen.includes(u.id))
                return (
                  <div className="field" key={slot.label}>
                    <label htmlFor={`contTech${idx + 1}`}>{slot.label}</label>
                    <select id={`contTech${idx + 1}`} value={slot.value} onChange={(e) => slot.set(e.target.value)}>
                      <option value="">Unassigned</option>
                      {availableUsers.map((u) => (
                        <option key={u.id} value={u.id}>{u.full_name}</option>
                      ))}
                    </select>
                  </div>
                )
              })}
              <div className="field">
                <label>Trip charge for this visit</label>
                <TripChargePicker orgId={orgId} value={contTripChargeId} onChange={setContTripChargeId} />
              </div>

              {error && <div className="auth-error">{error}</div>}

              <div className="form-actions" style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <button className="auth-button" type="submit" disabled={saving} style={{ width: 'auto', padding: '10px 24px' }}>
                  {saving ? 'Creating…' : 'Add Segment'}
                </button>
                <button type="button" className="logout-button" onClick={onClose}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <h3>{mode === 'job' ? (isSalesVisitType(jobType) ? 'New System Sales Visit' : 'New Job') : mode === 'property' ? 'New Property' : 'New Customer'}</h3>

        <form onSubmit={handleSubmit}>
          {mode === 'job' && (
            <div className="field">
              <label>Look up by</label>
              <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={jobLookupMode === 'customer'} onChange={() => setJobLookupMode('customer')} /> Customer
                </label>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={jobLookupMode === 'address'} onChange={() => setJobLookupMode('address')} /> Address
                </label>
              </div>
            </div>
          )}

          {mode === 'job' && jobLookupMode === 'address' && (
            <div className="field">
              <label>Search by service address</label>
              <PropertySearchSelect
                orgId={orgId}
                onPick={(p) => {
                  setCustomerMode('existing')
                  setExistingCustomerId(p.customer_id)
                  setExistingCustomerBanned(p.customers?.is_banned || false)
                  setPropertyMode('existing')
                  setExistingPropertyId(p.id)
                }}
              />
              {existingCustomerId && existingPropertyId && (
                <p style={{ fontSize: 12, color: 'var(--mist)', margin: '6px 0 0' }}>
                  Customer &amp; property set from the address — just fill in the job details below.
                </p>
              )}
            </div>
          )}

          {(mode === 'property' || (mode === 'job' && jobLookupMode === 'customer')) && (
            <div className="field">
              <label>Customer</label>
              <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={customerMode === 'existing'} onChange={() => setCustomerMode('existing')} /> Existing
                </label>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={customerMode === 'new'} onChange={() => setCustomerMode('new')} /> New
                </label>
              </div>
            </div>
          )}

          {(mode === 'property' || (mode === 'job' && jobLookupMode === 'customer')) && customerMode === 'existing' && (
            <div className="field">
              <label>Select a customer</label>
              <CustomerSearchSelect
                orgId={orgId}
                value={existingCustomerId}
                onChange={(id, customer) => {
                  setExistingCustomerId(id)
                  setExistingCustomerBanned(customer?.is_banned || false)
                }}
              />
            </div>
          )}

          {(mode === 'customer' || ((mode === 'property' || mode === 'job') && customerMode === 'new')) && (
            <>
              <div className="field">
                <label htmlFor="newCustCompany">Company</label>
                <input id="newCustCompany" type="text" value={newCompany} onChange={(e) => setNewCompany(e.target.value)} placeholder="optional" />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newFirstName">First Name</label>
                  <input id="newFirstName" type="text" value={newFirstName} onChange={(e) => setNewFirstName(e.target.value)} placeholder="optional" />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newLastName">Last Name</label>
                  <input id="newLastName" type="text" value={newLastName} onChange={(e) => setNewLastName(e.target.value)} placeholder="optional" />
                </div>
              </div>
              <div className="field">
                <label htmlFor="newSpouseName">Spouse Name</label>
                <input id="newSpouseName" type="text" value={newSpouseName} onChange={(e) => setNewSpouseName(e.target.value)} placeholder="optional" />
              </div>
              <div className="field">
                <label htmlFor="newCustName">Display Name</label>
                <input id="newCustName" type="text" value={newCustomerName} onChange={(e) => setNewCustomerName(e.target.value)} placeholder="e.g. William Gaal" required />
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    className="logout-button"
                    style={{ fontSize: 12, padding: '2px 8px' }}
                    onClick={() => setNewCustomerName((newFirstName + ' ' + newLastName).trim())}
                    disabled={!newFirstName.trim() && !newLastName.trim()}
                  >
                    Use First + Last
                  </button>
                  <button
                    type="button"
                    className="logout-button"
                    style={{ fontSize: 12, padding: '2px 8px' }}
                    onClick={() => setNewCustomerName(newCompany.trim())}
                    disabled={!newCompany.trim()}
                  >
                    Use Company
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newCustPhone">Phone</label>
                  <input id="newCustPhone" type="tel" value={newCustomerPhone} onChange={(e) => setNewCustomerPhone(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newCustPhone2">Phone 2</label>
                  <input id="newCustPhone2" type="tel" value={newCustomerPhone2} onChange={(e) => setNewCustomerPhone2(e.target.value)} placeholder="optional" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newCustEmail">Email</label>
                  <input id="newCustEmail" type="email" value={newCustomerEmail} onChange={(e) => setNewCustomerEmail(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newCustEmail2">Email 2</label>
                  <input id="newCustEmail2" type="email" value={newCustomerEmail2} onChange={(e) => setNewCustomerEmail2(e.target.value)} placeholder="optional" />
                </div>
              </div>
              <div className="field">
                <label htmlFor="newAcquireDate">Acquire Date</label>
                <input id="newAcquireDate" type="date" value={newAcquireDate} onChange={(e) => setNewAcquireDate(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="newCustNotes">Notes</label>
                <input id="newCustNotes" type="text" value={newCustomerNotes} onChange={(e) => setNewCustomerNotes(e.target.value)} placeholder="optional" />
              </div>
            </>
          )}

          {mode === 'job' && customerMode === 'existing' && customerProperties.length > 0 && (
            <div className="field">
              <label>Property</label>
              <div style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={propertyMode === 'existing'} onChange={() => setPropertyMode('existing')} /> Existing
                </label>
                <label style={{ fontSize: 13, cursor: 'pointer' }}>
                  <input type="radio" checked={propertyMode === 'new'} onChange={() => setPropertyMode('new')} /> New
                </label>
              </div>
            </div>
          )}

          {mode === 'job' && customerMode === 'existing' && propertyMode === 'existing' && (
            <div className="field">
              <select value={existingPropertyId} onChange={(e) => setExistingPropertyId(e.target.value)} required>
                <option value="">Select a property…</option>
                {customerProperties.map((p) => (
                  <option key={p.id} value={p.id}>{p.street_address}{p.unit ? ` — ${p.unit}` : ''}</option>
                ))}
              </select>
            </div>
          )}

          {mode === 'job' && customerMode === 'existing' && propertyMode === 'existing' && existingPropertyId && (
            <>
              <p style={{ fontSize: 12, color: 'var(--mist)', margin: '4px 0' }}>
                Contacts on file at this property — edit if anything's changed, or fill in if blank
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1.4 }}>
                  <label htmlFor="existTenant1Name">Occupant 1</label>
                  <input id="existTenant1Name" type="text" value={newTenantName} onChange={(e) => setNewTenantName(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="existTenant1Phone">Phone</label>
                  <input id="existTenant1Phone" type="tel" value={newTenantPhone} onChange={(e) => setNewTenantPhone(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="existTenant1Rel">Relationship</label>
                  <RelationshipSelect id="existTenant1Rel" value={newTenantRelationship} onChange={setNewTenantRelationship} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1.4 }}>
                  <label htmlFor="existTenant2Name">Occupant 2</label>
                  <input id="existTenant2Name" type="text" value={newTenant2Name} onChange={(e) => setNewTenant2Name(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="existTenant2Phone">Phone</label>
                  <input id="existTenant2Phone" type="tel" value={newTenant2Phone} onChange={(e) => setNewTenant2Phone(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="existTenant2Rel">Relationship</label>
                  <RelationshipSelect id="existTenant2Rel" value={newTenant2Relationship} onChange={setNewTenant2Relationship} />
                </div>
              </div>
            </>
          )}

          {(mode === 'property' || (mode === 'job' && (customerMode === 'new' || propertyMode === 'new'))) && (
            <>
              <div className="field">
                <label htmlFor="newBillTo">Bill To Customer</label>
                <CustomerSearchSelect
                  orgId={orgId}
                  value={newBillToCustomerId}
                  onChange={(id) => setNewBillToCustomerId(id)}
                  placeholder="Same as Customer — type to override"
                />
                {newBillToCustomerId && (
                  <button
                    type="button"
                    className="logout-button"
                    style={{ fontSize: 11, padding: '2px 8px', marginTop: 4 }}
                    onClick={() => setNewBillToCustomerId('')}
                  >
                    Clear (use same as Customer)
                  </button>
                )}
              </div>
              <div className="field">
                <label htmlFor="newStreet">Street address</label>
                <input id="newStreet" type="text" value={newStreet} onChange={(e) => setNewStreet(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newUnit">Unit</label>
                  <input id="newUnit" type="text" value={newUnit} onChange={(e) => setNewUnit(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 2 }}>
                  <label htmlFor="newCity">City</label>
                  <input id="newCity" type="text" value={newCity} onChange={(e) => setNewCity(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newState">State</label>
                  <input id="newState" type="text" value={newState} onChange={(e) => setNewState(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newZip">Zip</label>
                  <input id="newZip" type="text" value={newZip} onChange={(e) => setNewZip(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="newCounty">County</label>
                <input id="newCounty" type="text" value={newCounty} onChange={(e) => setNewCounty(e.target.value)} placeholder="optional" />
              </div>
              <div className="field">
                <label htmlFor="newGateCode">Gate code</label>
                <input id="newGateCode" type="text" value={newGateCode} onChange={(e) => setNewGateCode(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1.4 }}>
                  <label htmlFor="newTenantName">Occupant 1 (optional)</label>
                  <input id="newTenantName" type="text" value={newTenantName} onChange={(e) => setNewTenantName(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newTenantPhone">Phone</label>
                  <input id="newTenantPhone" type="tel" value={newTenantPhone} onChange={(e) => setNewTenantPhone(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newTenantRel">Relationship</label>
                  <RelationshipSelect id="newTenantRel" value={newTenantRelationship} onChange={setNewTenantRelationship} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1.4 }}>
                  <label htmlFor="newTenant2Name">Occupant 2 (optional)</label>
                  <input id="newTenant2Name" type="text" value={newTenant2Name} onChange={(e) => setNewTenant2Name(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newTenant2Phone">Phone</label>
                  <input id="newTenant2Phone" type="tel" value={newTenant2Phone} onChange={(e) => setNewTenant2Phone(e.target.value)} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="newTenant2Rel">Relationship</label>
                  <RelationshipSelect id="newTenant2Rel" value={newTenant2Relationship} onChange={setNewTenant2Relationship} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="newPropNotes">Notes</label>
                <input id="newPropNotes" type="text" value={newPropertyNotes} onChange={(e) => setNewPropertyNotes(e.target.value)} placeholder="optional" />
              </div>
            </>
          )}
          {mode === 'job' && (
            <>
              <div style={{ display: 'flex', gap: 8 }}>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="jobDate">Date</label>
                  <input id="jobDate" type="date" value={jobDate} onChange={(e) => setJobDate(e.target.value)} required />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="startTime">Start time</label>
                  <TimePicker15 id="startTime" value={startTime} onChange={setStartTime} />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label htmlFor="duration">Duration (hrs)</label>
                  <select id="duration" value={durationHours} onChange={(e) => setDurationHours(e.target.value)}>
                    {Array.from({ length: 40 }, (_, i) => { const n = (i + 1) * 0.25; const v = String(n); return <option key={v} value={v}>{(Number.isInteger(n) ? n.toFixed(1) : v)} hr</option> })}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="jobType">Type</label>
                <select id="jobType" value={jobType} onChange={(e) => setJobType(e.target.value)}>
                  {jobTypes.map((t) => (
                    <option key={t.id} value={t.name}>{t.name}</option>
                  ))}
                </select>
              </div>
              {isSalesVisitType(jobType) && (
                <div className="field">
                  <label htmlFor="jobAuthority">Building authority</label>
                  <select id="jobAuthority" value={buildingAuthorityId} onChange={(e) => setBuildingAuthorityId(e.target.value)}>
                    <option value="">Choose now or on the job card…</option>
                    <AuthorityOptions authorities={authorities} />
                  </select>
                </div>
              )}
              {!projectId && (jobTypes.find((t) => t.name === jobType)?.project_mode || 'no') !== 'no' && (
                <div className="field">
                  <label htmlFor="jobProject">Project {(jobTypes.find((t) => t.name === jobType)?.project_mode) === 'segment' ? '(attach to its project)' : '(progress billing)'}</label>
                  <select id="jobProject" value={pickedProjectId} onChange={(e) => setPickedProjectId(e.target.value)}>
                    <option value="">— none —</option>
                    {jobProjects.filter((p) => !propertyId || !p.property_id || p.property_id === propertyId).map((p) => <option key={p.id} value={p.id}>{p.project_number} · {p.name}</option>)}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="complaint">Issue</label>
                <input id="complaint" type="text" value={serviceComplaint} onChange={(e) => setServiceComplaint(e.target.value)} placeholder="e.g. No cooling, or notes for a System Estimate visit" />
              </div>
              <div className="field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400, cursor: 'pointer' }}>
                  <input type="checkbox" checked={readNotesBefore} onChange={(e) => setReadNotesBefore(e.target.checked)} />
                  Flag: tech must read Private Notes before going to job
                </label>
                {readNotesBefore && (
                  <textarea value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} rows={3} placeholder="Private notes for the tech — shown on the job card, never to the customer" style={{ width: '100%', marginTop: 6 }} />
                )}
              </div>
              {[
                { label: 'Technician 1', value: technicianId, set: setTechnicianId },
                { label: 'Technician 2', value: technician2Id, set: setTechnician2Id },
                { label: 'Technician 3', value: technician3Id, set: setTechnician3Id },
                { label: 'Technician 4', value: technician4Id, set: setTechnician4Id },
              ].map((slot, idx) => {
                const chosen = [technicianId, technician2Id, technician3Id, technician4Id].filter(Boolean)
                const availableUsers = users.filter((u) => u.id === slot.value || !chosen.includes(u.id))
                return (
                  <div className="field" key={slot.label}>
                    <label htmlFor={`tech${idx + 1}`}>{slot.label}</label>
                    <select id={`tech${idx + 1}`} value={slot.value} onChange={(e) => slot.set(e.target.value)}>
                      <option value="">Unassigned</option>
                      {availableUsers.map((u) => (
                        <option key={u.id} value={u.id}>{u.full_name}</option>
                      ))}
                    </select>
                  </div>
                )
              })}
              {!isSalesVisitType(jobType) && (
              <div className="field">
                <label>Trip charge (sets Location/Access/Time for this job)</label>
                <TripChargePicker orgId={orgId} value={tripChargeId} onChange={setTripChargeId} />
              </div>
              )}

              <div className="field">
                <label>Work authorization limit</label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400, cursor: 'pointer', marginBottom: 6 }}>
                  <input
                    type="checkbox"
                    checked={authDiagnoseOnly}
                    onChange={(e) => { setAuthDiagnoseOnly(e.target.checked); if (e.target.checked) setAuthLimitAmount('') }}
                  />
                  Diagnose only — no repairs authorized until approved
                </label>
                {!authDiagnoseOnly && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={authLimitAmount}
                      onChange={(e) => setAuthLimitAmount(e.target.value)}
                      placeholder="Authorized dollar limit (leave blank if none)"
                      style={{ flex: 1 }}
                    />
                  </div>
                )}
                <p style={{ fontSize: 12, color: 'var(--mist)', marginTop: 4, marginBottom: 0 }}>
                  Shown to the tech on their phone. The office is warned if the invoice total exceeds this limit.
                </p>
              </div>

              {selectedCustomerIsBanned && (
                <div className="auth-error">
                  <strong>This customer is flagged Do Not Service.</strong>
                  {canOverrideBan ? (
                    <label style={{ display: 'block', marginTop: 8, cursor: 'pointer' }}>
                      <input type="checkbox" checked={overrideBan} onChange={(e) => setOverrideBan(e.target.checked)} style={{ marginRight: 6 }} />
                      I acknowledge this and want to schedule anyway
                    </label>
                  ) : (
                    <p style={{ margin: '8px 0 0' }}>Only an Admin at this company can schedule a job for this customer.</p>
                  )}
                </div>
              )}
            </>
          )}

          {error && <div className="auth-error">{error}</div>}

          <div className="form-actions" style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="auth-button" type="submit" disabled={saving} style={{ width: 'auto', padding: '10px 24px' }}>
              {saving ? 'Creating…' : 'Create'}
            </button>
            <button type="button" className="logout-button" onClick={onClose}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  )
}

