import { useEffect, useState, useRef, useCallback } from 'react'
import QuincyDock from './QuincyDock'
import { PermitAuthorityPanel, SalesEstimateActions, isSalesVisitType } from './SalesVisitPanel'
import FieldSuggestionCard from './FieldSuggestionCard'
import { useParams, useNavigate, Link } from 'react-router-dom'
import FilterOrderModal from './FilterOrderModal'
import NextVisitTask from './NextVisitTask'
import { isFieldAdmin } from './MobileNav'
import { supabase } from './utils/supabase'
import SignaturePad from './SignaturePad'
import RelationshipSelect from './RelationshipSelect'
import { formatTimeInZone, formatDateTimeInZone } from './utils/tz'
import SerialBuilt from './SerialBuilt'
import {
  IconChevronLeft, IconPhone, IconMessage, IconPin, IconNavigation, IconCamera,
  IconReceipt, IconShield, IconFile, IconCalculator, IconLock, IconList,
} from './MobileIcons'

// Customer-portal QR (static — encodes https://portal.journey-hvac.app). Inlined
// as an SVG data URI so it always renders, stays crisp at any size, and needs no
// runtime library or network fetch.
const PORTAL_QR_URI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAWgAAAFoCAYAAAB65WHVAAAAAklEQVR4AewaftIAAAlJSURBVO3BgY0jCQ4EwSxC/rtcvybwADWams+I9B8kSecMkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJw2SpJMGSdJJgyTppEGSdNIgSTrpw0OSoP+mLd+WhLe15QlJ2GrLE5LwK9qylQT9N235tkGSdNIgSTppkCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk66cMBbfmrkvCEJHxbW96WhK226H1t+auS8KZBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOunDj0nC29rytrZ8WxK22rKVhK22PCEJW23ZasubkvBLkvC2tvyKQZJ00iBJOmmQJJ00SJJOGiRJJw2SpJMGSdJJgyTppEGSdNIgSTrpg/60JGy1ZSsJW23ZSsJWW7baspWErbZsJWGrLdIgSTppkCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknfRBPykJG23ZSsJWW7aS8Fcl4QlJ2GiL/q5BknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOunDj2mLoC2/oi1PSMIvactWEjaSsNWWt7VFe4Mk6aRBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00ocDkqD/JgkbbXlbErba8oS2bCVhqy1bSdhqy0YS3pYEPWOQJJ00SJJOGiRJJw2SpJMGSdJJgyTppEGSdNIgSTppkCSdNEiSTkr/QfqPkvCEtjwhCVtt2UrCVlu2kvBtbdFvGSRJJw2SpJMGSdJJgyTppEGSdNIgSTppkCSdNEiSThokSScNkqSTPjwkCVtt2UrCVlu2krDVlq0kbLXl25Kw1ZYntOVtbdlKwtvaspGEX5KErbY8IQlbbXnTIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOin9B5GEJ7TlCUn4trZsJWGrLVtJ2GrLVhJ+SVs2kvC2tjwhCVtteUISttrybYMk6aRBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00oeHJGGrLVtJeFtbtpKw1ZZva8tWErba8oS2bCXhl7TlTW3ZSsITkrDVlq0k/EWDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJw2SpJMGSdJJgyTppEGSdNKHH9OWJyThCW35i5Kw1ZatJDyhLVtJ+H/Xlie05Qlt2UrCVlveNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk4aJEknpf/wgCT8krZsJeEJbdFeEp7Qlq0kbLVlKwl/UVu2krDVlq0kPKEt3zZIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJ334MW3ZSsJWErba8oQkbLVlIwlPaMtWErbaImjLRhLe1pZf0patJLxpkCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk768JC2bCXhbW15QhJ+RVu2krDVlq0kbLXlbW3ZSsJWW97Ulr8qCb9ikCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk768Ie1ZSsJW23ZastWEr6tLU9oy1YSttryhCRstWUrCW9qy1YSnpCErbb8kra8aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJO+nBAW7aSsNWWJyThCW35tiRstWUrCVtteVtbtpLwhLa8qS1bSRAkYast3zZIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJ304IAlbbXlCW7aSsNWWX5GEJyThCW3ZSsJflIS3teVtSdhqy1YS3jRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJ6X/8IAkbLVlKwlbbXlCEp7Qljcl4W1t2UrCX9WWb0vCVlu2krDVlrcl4Qlt+bZBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOin9h5cl4W1t2UrCVlu2krDVlo0kvK0tW0l4Qlu2kqC9tmwl4Qlt2UrCVlveNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk5K/+EBSdhqy1YS3taWrSS8qS1bSdhqy1YSttqylYS/qi0bSfir2vL/bpAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJO+vCQtjyhLb+kLU9IwkYS9N+05S9qy9uS8IQkvK0t3zZIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJ314SBL037Rlqy1/URK22vKEJDyhLVtJeFMSttryhCRstWUrCb9ikCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk76cEBb/qokvCkJW23ZSsIT2vKEJGy1ZSsJT2jLRhKe0Ja/qi1bSXjTIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ304cck4W1teVsS3tSWrSS8rS3/75LwS9ryhCRsteVNgyTppEGSdNIgSTppkCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSB/2ktmwkYSsJT2jLVhK22vKEJPxFbXlCEt6WhK22/IpBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOumDflISNtryVyVhqy1PaMtWEr6tLX9VErba8oQkbLXl2wZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJw2SpJMGSdJJgyTppA8/pi2CtnxbEt7WlickYastW0l4UxJ+SVveloSttrxpkCSdNEiSThokSScNkqSTBknSSYMk6aRBknTSIEk6aZAknTRIkk76cEAS9N8kYaMtW215WxKe0Ja3tWUrCd/Wlrcl4QlteUISttrybYMk6aRBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ0UvoPkqRzBknSSYMk6aRBknTSIEk6aZAknTRIkk4aJEknDZKkkwZJ0kmDJOmkQZJ00iBJOmmQJJ00SJJOGiRJJw2SpJMGSdJJgyTppEGSdNIgSTrpf2CVaMjP0qt6AAAAAElFTkSuQmCC";

const INCOMPLETE_REASONS = [
  'Estimate provided — customer approved follow-up work',
  'Awaiting parts or materials',
  'Needs estimate — information still pending',
  'Weather or site conditions prevented completion',
  'No one home / unable to access property',
  'Customer-authorized part not on truck',
  'Emergency or scheduling interruption',
  'Other',
]

const RELATIONSHIP_OPTIONS = [
  { value: 'Owner', label: 'Owner' },
  { value: 'Tenant', label: 'Tenant' },
  { value: 'Occupant', label: 'Occupant' },
  { value: 'Property Manager', label: 'Property Manager' },
  { value: 'Other', label: 'Other' },
]
const RELATIONSHIP_LABEL = Object.fromEntries(RELATIONSHIP_OPTIONS.map((o) => [o.value, o.label]))

// Air-filter mounting locations. "Other" is a catch-all for anything outside these — stored as-is, no sub-detail.
const FILTER_LOCATIONS = ['Ceiling', 'Wall', 'Through the door', 'In the unit', 'Other']

const SIG_STAGES = [
  { key: 'work_approved_to_begin', label: 'Before Work Begins' },
  { key: 'work_finished', label: 'When Work Completes' },
]

const SIG_NO_REASONS = [
  'Customer not present',
  'Verbal approval — in person',
  'Phone verbal approval',
  'Text or email approval',
  'Customer refused to sign',
  'Other',
]

function formatPhone(raw) {
  if (!raw) return raw
  const d = ('' + raw).replace(/\D/g, '')
  if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6)
  if (d.length === 11 && d[0] === '1') return d.slice(1, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7)
  return raw
}
function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) }
function addressString(p) {
  if (!p?.street_address) return null
  return `${p.street_address}${p.unit ? ' #' + p.unit : ''}, ${p.city || ''} ${p.state || ''} ${p.zip || ''}`
}
function deviceMapsUrl(p) {
  const a = addressString(p); if (!a) return null
  const q = encodeURIComponent(a)
  return isIOS() ? `https://maps.apple.com/?q=${q}` : `geo:0,0?q=${q}`
}
function googleMapsUrl(p) {
  const a = addressString(p); if (!a) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`
}
function streetViewUrl(p) {
  const a = addressString(p); const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  if (!a || !key) return null
  return `https://maps.googleapis.com/maps/api/streetview?size=640x300&location=${encodeURIComponent(a)}&fov=80&pitch=0&key=${key}`
}
function fmtDateTime(t) {
  if (!t) return { date: '', time: '' }
  return {
    date: formatDateTimeInZone(t, undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
    time: formatTimeInZone(t),
  }
}
function dataUrlToBlob(dataUrl) {
  const [meta, b64] = dataUrl.split(','); const mime = meta.match(/:(.*?);/)[1]
  const bin = atob(b64); const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type: mime })
}
// Trip charge and the auto-added Equipment-on-File note are not "real" billable
// line items — a service or custom item must be added before viewing/sending.
const NON_ITEM_CATEGORIES = ['TRIP CHARGES', 'EQUIPMENT ON FILE']
function isRealLineItem(li) { return !NON_ITEM_CATEGORIES.includes(li.category) }
function isSystemFilled(eq) {
  if (!eq) return false
  if (eq.info_unavailable_reason) return true  // a recorded reason counts as documented
  const hasSerial = !!(eq.outdoor_serial || eq.indoor_serial || eq.furnace_serial)
  const hasModel = !!(eq.outdoor_model || eq.indoor_model || eq.furnace_model)
  return hasSerial && hasModel
}
// Per-job-type matrix: what the spine's middle gate is, and which spine tasks show.
// Keyed on the job_type NAME (the repair-style default covers Repair / Labor Warranty /
// Punchlist / Retrofit / Duct Repair / Other). Filter deliveries ride as tasks/segments,
// so they need no variant here.
function jobTypeConfig(jobType) {
  const t = (jobType || '').trim().toLowerCase()
  if (t === 'maintenance' || t.includes('maint')) return { middle: 'checklist', showServiceEstimate: true }
  if (t === 'system estimate') return { middle: 'none', showServiceEstimate: false }
  return { middle: 'diagnosis', showServiceEstimate: true }
}
function haversineMeters(a, b) {
  const R = 6371000, toRad = (x) => (x * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

// Load the Google Maps JS SDK once. The website-restricted key is authorized for
// the JS Geocoder (unlike the REST geocode endpoint), so this works in-browser.
let gmapsPromise = null
function loadGoogleMaps(key) {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.google?.maps) return Promise.resolve(window.google.maps)
  if (gmapsPromise) return gmapsPromise
  gmapsPromise = new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}`
    s.async = true; s.defer = true
    s.onload = () => resolve(window.google?.maps || null)
    s.onerror = () => resolve(null)
    document.head.appendChild(s)
  })
  return gmapsPromise
}
async function geocodeAddress(address, key) {
  // 1) Server-side geocode (edge function: Census -> OpenStreetMap). No browser CORS.
  try {
    const { data } = await supabase.functions.invoke('geocode-address', { body: { address } })
    if (data && data.lat != null && data.lng != null) return { lat: data.lat, lng: data.lng }
  } catch { /* fall through to Google */ }
  // 2) Fallback: Google Maps JS Geocoder (only if the website key is authorized for it).
  try {
    const maps = await loadGoogleMaps(key)
    if (maps?.Geocoder) {
      return await new Promise((resolve) => {
        new maps.Geocoder().geocode({ address }, (results, status) => {
          if (status === 'OK' && results && results[0]) {
            const loc = results[0].geometry.location
            resolve({ lat: loc.lat(), lng: loc.lng() })
          } else resolve(null)
        })
      })
    }
  } catch { /* ignore */ }
  return null
}

function ApprovalSignatureImage({ path }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!path) return
    supabase.storage.from('signatures').createSignedUrl(path, 3600).then(({ data }) => { if (data) setUrl(data.signedUrl) })
  }, [path])
  if (!url) return null
  return <img src={url} alt="Signature" style={{ maxWidth: 180, border: '1px solid var(--jc-line)', borderRadius: 6, marginTop: 6, background: '#fff' }} />
}

export default function TechJobCard({ profile }) {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const ocrInputRef = useRef(null)
  const geoWatchRef = useRef(null)
  const photoPhaseRef = useRef('pre') // which capture point the next photo belongs to: 'pre' | 'post'

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uid, setUid] = useState(null)
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('jc-theme') === 'dark' } catch { return false } })
  function toggleDark() { setDark((v) => { const nv = !v; try { localStorage.setItem('jc-theme', nv ? 'dark' : 'light') } catch { /* ignore */ } return nv }) }
  const [arrivalState, setArrivalState] = useState('armed') // 'armed' | 'off'
  const [arrivalDist, setArrivalDist] = useState(null)
  const [geoAcc, setGeoAcc] = useState(null)
  const [geoNote, setGeoNote] = useState('')
  const geoCleanupRef = useRef(null)

  const [photos, setPhotos] = useState([])
  const [photoUrls, setPhotoUrls] = useState({})
  const [uploading, setUploading] = useState(false)

  const [invoice, setInvoice] = useState(null)
  const [invoiceItems, setInvoiceItems] = useState(0)
  const [serviceEstimate, setServiceEstimate] = useState(null)
  const [serviceEstItems, setServiceEstItems] = useState(0)
  const [ductEst, setDuctEst] = useState(null) // duct cleaning: the estimate the job is built on
  const [pmInstances, setPmInstances] = useState([])

  const [approvals, setApprovals] = useState([])
  const [signingStage, setSigningStage] = useState(null)
  const [approverName, setApproverName] = useState('')
  const [sigData, setSigData] = useState(null)
  const [sigError, setSigError] = useState('')
  const [noSig, setNoSig] = useState(false)
  const [sigReason, setSigReason] = useState('')
  const [scanNotice, setScanNotice] = useState('')
  const [confirmDelPhoto, setConfirmDelPhoto] = useState(null)
  const attachScanRef = useRef(null)

  const [banners, setBanners] = useState([])
  const [plan, setPlan] = useState(null)

  const [tenants, setTenants] = useState([])
  const [equipment, setEquipment] = useState([])
  const [expectedSystems, setExpectedSystems] = useState('')

  const [notes, setNotes] = useState('')
  const [notesSaved, setNotesSaved] = useState(true)

  // Diagnosis (forced-chain keystone) — voice-to-text and manual text are co-equal inputs.
  const [diagnosisNote, setDiagnosisNote] = useState('')
  const [linkedChecklist, setLinkedChecklist] = useState(null)
  const [checklistRunStatus, setChecklistRunStatus] = useState(null)
  const [jtCfgDb, setJtCfgDb] = useState(null)
  useEffect(() => {
    if (!job?.job_type || !job?.org_id) { setLinkedChecklist(null); setChecklistRunStatus(null); setJtCfgDb(null); return }
    let live = true
    ;(async () => {
      const { data: jt } = await supabase.from('job_types').select('checklist_id, middle_gate, show_service_estimate, invoice_behavior, checklists(id, name)').eq('org_id', job.org_id).eq('name', job.job_type).maybeSingle()
      if (!live) return
      const cl = jt?.checklists || null
      setLinkedChecklist(cl)
      setJtCfgDb(jt ? { middle: jt.middle_gate, showServiceEstimate: jt.show_service_estimate, invoiceBehavior: jt.invoice_behavior } : null)
      if (cl) {
        const { data: r } = await supabase.from('checklist_runs').select('status').eq('job_id', job.id).maybeSingle()
        if (live) setChecklistRunStatus(r?.status || null)
      } else setChecklistRunStatus(null)
    })()
    return () => { live = false }
  }, [job?.job_type, job?.org_id, job?.id])
  const [diagnosisSaved, setDiagnosisSaved] = useState(true)
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)
  // Pre-repair photo "why not" reason (when a starting-condition photo can't be taken).
  const [savingPrePhotoReason, setSavingPrePhotoReason] = useState(false)

  const [history, setHistory] = useState([])
  const [histOpen, setHistOpen] = useState({})
  const [histData, setHistData] = useState({})

  // Collapsible section state — info sections + maintenance open by default; tasks collapsed.
  const [openMap, setOpenMap] = useState({ customer: true, schedule: true, maintenance: true, job_details: true, invoice: true, viewsend: true, duct_build: true, duct_est_send: true })
  const isOpen = (k) => !!openMap[k]
  const toggle = (k) => setOpenMap((m) => ({ ...m, [k]: !m[k] }))
  const setOpen = (k, v) => setOpenMap((m) => ({ ...m, [k]: v }))
  // Collapsible section groups: one of groups 1-3 open at a time (accordion); Other Estimates is independent.
  const [openGroup, setOpenGroup] = useState('start')
  const [otherOpen, setOtherOpen] = useState(false)
  const [salesEst, setSalesEst] = useState(null) // New System Sales Visit: the visit's estimate
  const groupPrevDone = useRef({})

  // Customer edit
  const [showCustEdit, setShowCustEdit] = useState(false)
  const [custForm, setCustForm] = useState({ name: '', relationship: '', street: '', unit: '', city: '', state: '', zip: '', email: '', phone: '' })
  const [savingCust, setSavingCust] = useState(false)

  // Equipment form
  const blankEquip = { system_label: '', outdoor_brand: '', outdoor_model: '', outdoor_serial: '', indoor_brand: '', indoor_model: '', indoor_serial: '', furnace_brand: '', furnace_model: '', furnace_serial: '', install_date: '', notes: '', info_unavailable_reason: '' }
  const [equipForm, setEquipForm] = useState(blankEquip)
  const equipFormRef = useRef(null)
  const [showEquipForm, setShowEquipForm] = useState(false)
  const [equipEditingId, setEquipEditingId] = useState(null)
  const [savingEquip, setSavingEquip] = useState(false)
  const [scanMsg, setScanMsg] = useState('')
  const [scanTarget, setScanTarget] = useState(null)
  const [scanBusy, setScanBusy] = useState(false)

  // Air filters (per-property; captured once, reused on every visit; feeds retail ordering)
  const blankFilter = { width: '', height: '', thickness: '', merv: '', location: '', quantity: '1' }
  const [filters, setFilters] = useState([])
  const [filterModal, setFilterModal] = useState(false)
  const [filterForm, setFilterForm] = useState(blankFilter)
  const [showFilterForm, setShowFilterForm] = useState(false)
  const [filterEditingId, setFilterEditingId] = useState(null)
  const [savingFilter, setSavingFilter] = useState(false)

  // Maintenance
  const [sendingPlans, setSendingPlans] = useState(false)
  const [plansMsg, setPlansMsg] = useState('')


  // Stop / incomplete
  const [showStopModal, setShowStopModal] = useState(false)
  // Customer asked for a call from the tech: On My Way / Start waits until the call is logged.
  const [callGate, setCallGate] = useState(null) // the status the tech was trying to move to
  const [callSaving, setCallSaving] = useState(false)
  const [incompleteReason, setIncompleteReason] = useState('')
  const [incompleteNote, setIncompleteNote] = useState('')
  const [savingStop, setSavingStop] = useState(false)
  const [stopError, setStopError] = useState('')

  // No-charge visit (callback / warranty / courtesy — closes at $0)
  const [noChargeReason, setNoChargeReason] = useState('')
  const [savingNoCharge, setSavingNoCharge] = useState(false)
  const [noChargeErr, setNoChargeErr] = useState('')

  const [lockHint, setLockHint] = useState(false)
  const [googleMsg, setGoogleMsg] = useState('')

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUid(data?.user?.id || null)) }, [])

  useEffect(() => {
    loadJob(); loadPhotos(); loadInvoice(); loadServiceEstimate(); loadDuctEstimate(); loadApprovals(); loadBanners(); loadPmInstances()
  }, [jobId])

  useEffect(() => {
    if (job?.property_id) { loadEquipment(job.property_id); loadFilters(job.property_id); loadTenants(job.property_id); loadPlan(job.property_id); loadHistory(job.property_id) }
    if (job?.properties?.expected_system_count != null) setExpectedSystems(String(job.properties.expected_system_count))
  }, [job?.property_id])

  // ---- loaders ----
  async function loadJob() {
    setLoading(true)
    const { data } = await supabase.from('jobs').select(`
      id, org_id, property_id, customer_id, job_number, segment, status, start_time, duration_hours, job_type, service_line, building_authority_id,
      service_complaint, internal_notes, auth_diagnose_only, auth_limit_amount, service_estimate_not_needed, plan_options_sent_at, plan_options_declined_at, read_notes_before_job, no_charge, no_charge_reason,
      call_customer_first, customer_called_at, customer_call_result,
      tech_email_edited_at, tech_phone_edited_at, diagnosis_note, diagnosis_recorded_at, pre_photo_skip_reason, arrival_at, paused_at, paused_seconds,
      properties ( street_address, unit, city, state, zip, gate_code, expected_system_count ),
      customers ( display_name, spouse_name, primary_phone, secondary_phone, email_1 ),
      trip_charge:trip_charge_price_id ( location, access, hours, price, services ( name ) )
    `).eq('id', jobId).single()
    setJob(data); setNotes(data?.internal_notes || ''); setDiagnosisNote(data?.diagnosis_note || ''); setLoading(false)
  }
  async function loadPhotos() {
    const { data } = await supabase.from('attachments').select('id, file_path, file_name, taken_at, phase, share_on_doc').eq('job_id', jobId).eq('category', 'photo').order('taken_at', { ascending: false })
    const rows = data || []; setPhotos(rows)
    const entries = await Promise.all(rows.map(async (a) => {
      const { data: s } = await supabase.storage.from('job-photos').createSignedUrl(a.file_path, 3600)
      return [a.id, s?.signedUrl || null]
    }))
    setPhotoUrls(Object.fromEntries(entries))
  }
  // Include/exclude a photo on the customer estimate (pre) or invoice (post). Photos are
  // shared by default; this lets the tech drop an extra shot that isn't for the customer.
  async function togglePhotoShare(p) {
    const next = p.share_on_doc === false
    setPhotos((rows) => rows.map((r) => (r.id === p.id ? { ...r, share_on_doc: next } : r)))
    const { error } = await supabase.from('attachments').update({ share_on_doc: next }).eq('id', p.id)
    if (error) setPhotos((rows) => rows.map((r) => (r.id === p.id ? { ...r, share_on_doc: !next } : r)))
  }
  // Delete a photo (e.g. one picked by mistake). Two taps: the first arms it, the second deletes
  // the record and the file. The photo disappears at once; if the server refuses, it comes back.
  async function deletePhoto(p) {
    if (confirmDelPhoto !== p.id) {
      setConfirmDelPhoto(p.id)
      setTimeout(() => setConfirmDelPhoto((c) => (c === p.id ? null : c)), 4000)
      return
    }
    setConfirmDelPhoto(null)
    const before = photos
    setPhotos((rows) => rows.filter((r) => r.id !== p.id))
    const { error } = await supabase.from('attachments').delete().eq('id', p.id)
    if (error) { setPhotos(before); return }
    await supabase.storage.from('job-photos').remove([p.file_path])
  }
  async function loadInvoice() {
    const { data } = await supabase.from('invoices').select('id, invoice_number, job_total, amount_due, paid_at, sent_at, org_id').eq('job_id', jobId).eq('kind', 'invoice').maybeSingle()
    setInvoice(data || null)
    if (data) {
      // Trip charge / equipment note don't count — a real service or custom item must be added.
      const { data: li } = await supabase.from('invoice_line_items').select('category').eq('invoice_id', data.id)
      setInvoiceItems((li || []).filter(isRealLineItem).length)
    } else setInvoiceItems(0)
  }
  async function loadPmInstances() {
    const { data } = await supabase.from('pm_checklist_instances').select('id, template_name, status, equipment_id').eq('job_id', jobId).order('created_at')
    setPmInstances(data || [])
  }
  // Duct cleaning: the estimate this job is built on (approved first, else the newest), with a
  // one-line summary of what was promised, e.g. "7 Ceiling Vents, 2 Returns, Clean Blower".
  async function loadDuctEstimate() {
    const { data: ests } = await supabase.from('invoices').select('id, invoice_number, approval_status, sent_at, created_at')
      .eq('job_id', jobId).eq('kind', 'estimate').is('deleted_at', null).neq('estimate_type', 'system').order('created_at', { ascending: false })
    const est = (ests || []).find((e) => e.approval_status === 'Approved') || (ests || [])[0]
    if (!est) { setDuctEst(null); return }
    const { data: li } = await supabase.from('invoice_line_items').select('description, quantity').eq('invoice_id', est.id).order('sort_order')
    const parts = (li || []).map((l) => { const q = Number(l.quantity) || 0; return q > 1 ? `${q} ${l.description}` : l.description })
    setDuctEst({ ...est, lineCount: (li || []).length, summary: parts.join(', ') })
  }
  async function loadServiceEstimate() {
    const { data } = await supabase.from('invoices').select('id, sent_at').eq('job_id', jobId).eq('kind', 'estimate').eq('estimate_type', 'service').maybeSingle()
    setServiceEstimate(data || null)
    if (data) {
      const { data: li } = await supabase.from('invoice_line_items').select('category').eq('invoice_id', data.id)
      setServiceEstItems((li || []).filter(isRealLineItem).length)
    } else setServiceEstItems(0)
  }
  async function loadApprovals() {
    const { data } = await supabase.from('job_approvals').select('*').eq('job_id', jobId).order('created_at')
    setApprovals(data || [])
  }
  async function loadBanners() {
    const { data } = await supabase.from('job_banners').select('id, kind, body').eq('job_id', jobId).order('sort_order')
    setBanners(data || [])
  }
  async function loadPlan(propertyId) {
    const { data } = await supabase.from('maintenance_agreements')
      .select('id, status, is_archived, maintenance_agreement_tiers ( name )')
      .eq('property_id', propertyId).eq('status', 'active').eq('is_archived', false).maybeSingle()
    setPlan(data || null)
  }
  async function loadTenants(propertyId) {
    const { data } = await supabase.from('property_tenants').select('id, name, phone, relationship').eq('property_id', propertyId).order('created_at')
    setTenants(data || [])
  }
  async function loadEquipment(propertyId) {
    const { data } = await supabase.from('property_equipment').select('*').eq('property_id', propertyId).eq('status', 'active').order('created_at')
    setEquipment(data || [])
  }
  async function loadHistory(propertyId) {
    const { data } = await supabase.from('jobs').select('id, job_number, segment, start_time, job_type, status').eq('property_id', propertyId).neq('id', jobId).order('start_time', { ascending: false }).limit(6)
    setHistory(data || [])
  }
  // Tap a past visit to see what was actually billed (helps explain prior work to customers).
  async function toggleHistory(h) {
    const id = h.id
    setHistOpen((o) => ({ ...o, [id]: !o[id] }))
    if (histData[id]) return
    setHistData((d) => ({ ...d, [id]: { loading: true } }))
    const { data: inv } = await supabase.from('invoices').select('id, invoice_number, job_total, amount_due').eq('job_id', id).eq('kind', 'invoice').maybeSingle()
    let items = []
    if (inv) {
      const { data } = await supabase.from('invoice_line_items').select('description, quantity, unit_price').eq('invoice_id', inv.id).order('sort_order')
      items = data || []
    }
    setHistData((d) => ({ ...d, [id]: { loading: false, invoice: inv || null, items } }))
  }

  // ---- derived / completion ----
  const occupant = tenants[0] || null
  const occupantName = occupant?.name || job?.customers?.display_name || 'Occupant'
  const occupantRel = occupant?.relationship || null
  const phoneList = Array.from(new Set([
    ...(tenants.map((t) => t.phone).filter(Boolean)),
    job?.customers?.primary_phone, job?.customers?.secondary_phone,
  ].filter(Boolean)))
  const phoneEntries = (() => {
    const seen = new Set()
    const out = []
    tenants.forEach((t) => {
      if (t.phone && !seen.has(t.phone)) {
        seen.add(t.phone)
        out.push({ phone: t.phone, label: (t.name || 'Occupant') + (t.relationship ? ` – ${RELATIONSHIP_LABEL[t.relationship] || t.relationship}` : '') })
      }
    })
    ;[job?.customers?.primary_phone, job?.customers?.secondary_phone].filter(Boolean).forEach((p) => {
      if (!seen.has(p)) { seen.add(p); out.push({ phone: p, label: job?.customers?.display_name || 'Customer' }) }
    })
    return out
  })()

  const expected = expectedSystems === '' ? equipment.length : parseInt(expectedSystems, 10) || 0
  const slotCount = Math.max(expected, equipment.length)
  const filledCount = equipment.filter(isSystemFilled).length
  const systemsFilled = slotCount > 0 && filledCount >= slotCount

  // The two money-moment capture points. Legacy photos (phase null) read as pre-repair.
  const prePhotos = photos.filter((p) => p.phase !== 'post')
  const postPhotos = photos.filter((p) => p.phase === 'post')
  // A starting-condition photo — OR a logged reason one couldn't be taken — satisfies pre-work photos.
  const preRepairSatisfied = prePhotos.length > 0 || !!job?.pre_photo_skip_reason
  const isDuct = job?.service_line === 'duct_cleaning'
  const isDuctVisit = isDuct && /estimate/i.test(job?.job_type || '')
  const ductStd = isDuct && !isDuctVisit
  // Duct cleaning jobs: pre-work photos and air filters are taken on the estimate visit, so here they
  // are shown but optional — they never hold up the card, the estimate or the invoice.
  const preWorkPhotosDone = ductStd || preRepairSatisfied
  // "Equipment accounted for" = every system captured/documented. Pre-work photos are now
  // their own section in the start-of-work group, not folded into Equipment.
  const equipDone = systemsFilled
  // Air filters: blue once any is recorded. Required before the invoice can be built (feeds the
  // retail filter program + ensures every home's filters are on file).
  const filtersDone = ductStd || filters.length > 0

  // Diagnosis is blue the moment a real note exists (voice or typed) — no minimum length.
  const diagnosisDone = !!(job?.diagnosis_note && job.diagnosis_note.trim())

  // No-charge visits (callbacks, warranty, courtesy): nothing is billed, so the
  // billing spine (invoice built, invoice sent, services estimate, plan offer) is
  // satisfied by the explicit no-charge decision and the job can close at $0.
  const noCharge = !!job?.no_charge
  const invoiceDone = noCharge || (!!invoice && invoiceItems > 0)
  const viewSendDone = noCharge || !!invoice?.sent_at
  // HARD GATE: verification (post-work) photos must exist before any invoice building or payment.
  // "We don't bill for work we haven't done — and haven't verified by photo."
  const verifyDone = postPhotos.length > 0
  // Before-work signature is optional; the after-work (work_finished) signature
  // or reason is what's required.
  const sigDone = approvals.some((a) => a.stage === 'work_finished')
  const planExists = !!plan
  const planSent = !!job?.plan_options_sent_at
  // Customer said "not interested" on THIS visit — satisfies the gate without
  // forcing another agreement email. Per-visit only; the next visit prompts again.
  const planDeclined = !!job?.plan_options_declined_at
  const maintDone = noCharge || planExists || planSent || planDeclined
  const serviceEstDone = noCharge || !!job?.service_estimate_not_needed || serviceEstItems > 0

  // Install jobs: the system was already sold and quoted, so the tech doesn't build a
  // services estimate on the visit — hide the whole "Create Services Estimate" group
  // (and drop its gates) when the job type is Install.
  // Also covers Retrofit, and any job type set to bill "From Systems estimate".
  const jobTypeLc = (job?.job_type || '').trim().toLowerCase()
  // Duct cleaning jobs (not the duct estimate visits) run the same card as a Retrofit —
  // Start Here (equipment; pre-work photos and air filters optional — they're done on the estimate visit) and Collect Payment — plus the
  // Create Services Estimate group, offered but NOT required. Their estimate and invoice open
  // the Duct Cleaning Pricebook editor (DuctOr route switch); the Services Pricebook never applies.
  const estOptional = ductStd
  const isInstallJob = jobTypeLc.includes('install') || jobTypeLc.includes('retrofit') || jtCfgDb?.invoiceBehavior === 'from_systems_estimate'
  const isSalesVisit = isSalesVisitType(job?.job_type)
  const showEstimateGroup = !isInstallJob && !isSalesVisit

  // The invoice can't be built until the process steps are complete: verification photos
  // (proof of work), the home's air filters captured, and maintenance-agreement options offered
  // (a plan already on record also satisfies it). Each cascades — no invoice, no send, no payment.
  // On Install jobs the maintenance offer isn't gated, since the estimate group is hidden.
  const invoiceBlockers = []
  if (!verifyDone) invoiceBlockers.push('upload verification photos (Verify, below)')
  if (!filtersDone) invoiceBlockers.push("record the home's air filters (Air Filters, under Start Here)")
  if (showEstimateGroup && !estOptional && !maintDone) invoiceBlockers.push('offer maintenance agreement options — send them, or mark the customer not interested (in Maintenance Agreements)')
  const canBuildInvoice = invoiceBlockers.length === 0
  // ---- per-job-type matrix: which spine tasks show + what the middle gate is ----
  // Routing config comes from the job type's DB row (Settings → Job types);
  // fall back to the legacy name rules if the type has no DB config yet.
  const jtCfg = ductStd ? { middle: 'none', showServiceEstimate: true } : (jtCfgDb && jtCfgDb.middle) ? jtCfgDb : jobTypeConfig(job?.job_type)
  const showLinkedChecklist = !!linkedChecklist && !ductStd
  const showDiagnosis = jtCfg.middle === 'diagnosis' && !showLinkedChecklist   // repair-style
  const showChecklist = jtCfg.middle === 'checklist' && !showLinkedChecklist   // maintenance (legacy)
  const showServiceEstimate = showEstimateGroup && jtCfg.showServiceEstimate
  // Maintenance uses the customer's plan-tier checklist, or Basic when no plan is on record.
  const maintChecklistName = plan?.maintenance_agreement_tiers?.name || 'Basic'
  // The middle gate that must be blue before the Service Estimate unlocks. Checklist
  // completion isn't wired until the checklist engine ships, so on Maintenance the estimate
  // unlocks after Equipment for now (flagged); it becomes the checklist gate later.
  const checklistComplete = pmInstances.length > 0 && pmInstances.every((i) => i.status === 'completed')
  const middleGateDone = showDiagnosis ? diagnosisDone : showLinkedChecklist ? (checklistRunStatus === 'completed') : (showChecklist ? (pmInstances.length === 0 || checklistComplete) : true)

  // START-OF-WORK GROUP: Equipment on File · Diagnosis · Pre-Work Photos are freely orderable —
  // the tech may begin with any one, and that first tap auto-starts the job clock. Only the
  // downstream Service Estimate is gated: no quote without a diagnosis on record.
  const diagnosisLocked = false
  const checklistLocked = !equipDone
  const serviceEstimateLocked = !(equipDone && middleGateDone && preWorkPhotosDone)
  const lockReason = {
    diagnosis: '',
    checklist: 'Account for the equipment first, then run the maintenance checklist.',
    service_estimate: showDiagnosis
      ? 'Finish Start Here first — account for the equipment, record the diagnosis, and take (or log) the pre-work photos.'
      : 'Finish Start Here first — account for the equipment and take (or log) the pre-work photos.',
  }

  const invoiceTotal = invoice ? (invoice.amount_due ?? invoice.job_total ?? 0) : 0
  const repairLimit = job?.auth_limit_amount != null ? Number(job.auth_limit_amount) : null
  const exceedsLimit = repairLimit != null && invoiceTotal > repairLimit

  // Required tasks that drive the status pill. Warning banners do NOT count.
  const requiredDone = equipDone && preWorkPhotosDone && middleGateDone && (showServiceEstimate && !estOptional ? serviceEstDone : true) && invoiceDone && viewSendDone && verifyDone && (showEstimateGroup && !estOptional ? maintDone : true)
  // Duct cleaning jobs: done when the invoice (built from the estimate) has been sent or paid.
  // Duct estimate visits: done when the estimate has lines and has been sent, approved or declined.
  const ductEstDone = !!ductEst && ductEst.lineCount > 0 && (!!ductEst.sent_at || ['Approved', 'Declined'].includes(ductEst.approval_status))
  const ductDone = isDuctVisit ? ductEstDone : (invoiceDone && (viewSendDone || !!invoice?.paid_at))
  // A sales visit is complete when its Start Here tasks are done, the authority is picked, and the customer has decided.
  const salesDecided = salesEst?.approval_status === 'Approved' || salesEst?.approval_status === 'Declined'
  const allClear = isSalesVisit ? (equipDone && preWorkPhotosDone && !!job?.building_authority_id && salesDecided)
    : noCharge || (isDuctVisit ? ductDone : (requiredDone && !exceedsLimit))
  // What's still red, named the way the Job Card Playbook names it — used by Quincy's coach at Stop My Time.
  const redItems = noCharge ? [] : isDuctVisit ? (
    ductEstDone ? [] : ['Duct cleaning estimate (build, view, sign & send)']
  ) : [
    !equipDone && 'Equipment on File (Section 3)',
    !preWorkPhotosDone && 'Pre-Work Photos (Section 3)',
    !middleGateDone && (showDiagnosis ? 'Diagnosis (Section 3)' : 'Maintenance checklist (Section 3)'),
    showServiceEstimate && !estOptional && !serviceEstDone && 'Services Estimate (Section 4)',
    showEstimateGroup && !estOptional && !maintDone && 'Maintenance plan offer (Section 5)',
    !verifyDone && 'Verification photos (Section 6)',
    !invoiceDone && 'Invoice Builder (Section 7)',
    !viewSendDone && 'View & Send Invoice (Section 7)',
    exceedsLimit && 'Invoice is over the authorized repair limit (Section 0 banners)',
  ].filter(Boolean)
  const status = job?.status

  // Group completion (all subsections blue) → auto-close the group; next opens manually.
  const startGroupDone = equipDone && middleGateDone && preWorkPhotosDone
  const estimateGroupDone = serviceEstDone && maintDone
  const paymentGroupDone = verifyDone && invoiceDone && viewSendDone
  useEffect(() => {
    const gs = { start: startGroupDone, estimate: estimateGroupDone, payment: paymentGroupDone }
    for (const g of Object.keys(gs)) {
      if (gs[g] && !groupPrevDone.current[g] && openGroup === g) setOpenGroup(null)
      groupPrevDone.current[g] = gs[g]
    }
  }, [startGroupDone, estimateGroupDone, paymentGroupDone, openGroup])

  // ---- GPS auto-start (best effort) + arrival diagnostics ----
  const autoStartArmed = status === 'on_my_way'
  useEffect(() => {
    if (!autoStartArmed || !job) return
    let cancelled = false
    const dbg = { armed_at: new Date().toISOString(), addr: null, geocoded: false, dest: null, fixes: 0, closest_m: null, best_acc_m: null, last_d: null, last_acc: null, last_fix_at: null, foregrounds: 0, fired: false, fired_at: null, note: '' }
    let lastWrite = 0
    const writeDbg = (force) => {
      const now = Date.now()
      if (!force && now - lastWrite < 8000) return
      lastWrite = now
      supabase.from('jobs').update({ geo_debug: dbg }).eq('id', jobId).then(() => {}, () => {})
    }
    async function arm() {
      setArrivalState('armed'); setArrivalDist(null); setGeoAcc(null); setGeoNote('')
      const addr = addressString(job.properties); const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
      dbg.addr = addr
      if (!addr || !('geolocation' in navigator)) { setArrivalState('off'); dbg.note = !addr ? 'no address on file' : 'no geolocation API'; writeDbg(true); return }
      const dest = await geocodeAddress(addr, key)
      if (cancelled) return
      if (!dest) { setArrivalState('off'); dbg.note = 'address could not be geocoded'; writeDbg(true); return }
      dbg.geocoded = true; dbg.dest = dest; writeDbg(true)
      const RING = 150 // meters; plus a slack for each fix's own accuracy
      const onFix = (pos, canFire, source) => {
        if (cancelled) return
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        const d = haversineMeters(here, dest)
        const acc = pos.coords.accuracy || 0
        setArrivalDist(Math.round(d)); setGeoAcc(Math.round(acc)); setGeoNote('')
        dbg.fixes += 1; dbg.last_d = Math.round(d); dbg.last_acc = Math.round(acc); dbg.last_fix_at = new Date().toISOString()
        if (dbg.closest_m == null || d < dbg.closest_m) dbg.closest_m = Math.round(d)
        if (dbg.best_acc_m == null || acc < dbg.best_acc_m) dbg.best_acc_m = Math.round(acc)
        // Only auto-start on a trustworthy fix within the ring (guards against a
        // wildly coarse network fix reading as "arrived"). Manual Start is always there.
        if (canFire && acc <= 500 && d <= RING + Math.min(acc, 250)) {
          dbg.fired = true; dbg.fired_at = new Date().toISOString(); dbg.note = `fired from ${source} at ${Math.round(d)}m (±${Math.round(acc)}m)`
          writeDbg(true); updateStatus('in_progress'); clearGeoWatch()
        } else { writeDbg(false) }
      }
      const onErr = (err) => {
        if (err && err.code === 1) { setArrivalState('off'); dbg.note = 'location permission denied'; writeDbg(true); return } // denied
        setGeoNote(err && err.code === 2 ? 'waiting for GPS signal' : 'still locating') // 2=unavailable, 3=timeout — keep trying
        dbg.note = err && err.code === 2 ? 'position unavailable' : 'gps timeout'; writeDbg(false)
      }
      const opts = { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
      const checkNow = (source) => navigator.geolocation.getCurrentPosition((pos) => onFix(pos, true, source), onErr, opts)
      const startWatch = () => { clearGeoWatch(); geoWatchRef.current = navigator.geolocation.watchPosition((pos) => onFix(pos, true, 'watch'), onErr, opts) }
      // Quick coarse fix for an instant distance readout, then a high-accuracy
      // check that can fire, plus the continuous watch.
      navigator.geolocation.getCurrentPosition((pos) => onFix(pos, false, 'coarse'), () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 })
      checkNow('initial')
      startWatch()
      // iOS suspends the page (and stops the GPS watch) while the app is
      // backgrounded during the drive, and does NOT resume it on its own. Re-check
      // and restart the watch the instant the tech returns to the app — which is
      // exactly when they pull up at the destination.
      const onVisible = () => {
        if (cancelled || document.visibilityState !== 'visible') return
        dbg.foregrounds += 1; writeDbg(true)
        checkNow('foreground'); startWatch()
      }
      document.addEventListener('visibilitychange', onVisible)
      window.addEventListener('focus', onVisible)
      window.addEventListener('pageshow', onVisible)
      geoCleanupRef.current = () => {
        document.removeEventListener('visibilitychange', onVisible)
        window.removeEventListener('focus', onVisible)
        window.removeEventListener('pageshow', onVisible)
      }
    }
    arm()
    return () => { cancelled = true; clearGeoWatch(); if (geoCleanupRef.current) { geoCleanupRef.current(); geoCleanupRef.current = null } }
  }, [autoStartArmed, job?.id])
  function clearGeoWatch() { if (geoWatchRef.current != null) { navigator.geolocation.clearWatch(geoWatchRef.current); geoWatchRef.current = null } }

  // ---- nav lock: cannot leave once timing started until Stop My Time ----
  const timingLocked = status === 'in_progress'
  useEffect(() => {
    if (!timingLocked) return
    window.history.pushState(null, '', window.location.href)
    const onPop = () => { window.history.pushState(null, '', window.location.href); flashLock() }
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('popstate', onPop)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('beforeunload', onBeforeUnload) }
  }, [timingLocked])
  // Auto-start the job clock the first time the tech opens a start-of-work section
  // (Equipment, Diagnosis, or Pre-Work Photos). GPS-based start is unreliable, so the
  // first real work action starts the clock. Fires once — once in_progress the guard below is false.
  useEffect(() => {
    const anyWorkOpen = isOpen('equipment') || isOpen('diagnosis') || isOpen('prework_photos')
    if (anyWorkOpen && (status === 'scheduled' || status === 'on_my_way')) updateStatus('in_progress')
  }, [openMap, status])
  function flashLock() { setLockHint(true); setTimeout(() => setLockHint(false), 2600) }
  function handleBack() { if (timingLocked) { flashLock(); return } navigate('/tech') }

  // ---- status transitions ----
  const callPending = !!(job?.call_customer_first && !job?.customer_called_at)
  async function updateStatus(newStatus) {
    if (!job) return
    if (callPending && (newStatus === 'on_my_way' || (newStatus === 'in_progress' && status === 'scheduled'))) { setCallGate(newStatus); return }
    return updateStatusRaw(newStatus)
  }
  async function updateStatusRaw(newStatus) {
    if (!job) return
    setSaving(true)
    const patch = { status: newStatus }
    const now = new Date().toISOString()
    if (newStatus === 'on_my_way') patch.on_my_way_at = now
    if (newStatus === 'in_progress') patch.arrival_at = now
    const { error } = await supabase.from('jobs').update(patch).eq('id', jobId)
    if (!error) {
      setJob((p) => ({ ...p, ...patch }))
      if (newStatus === 'on_my_way') {
        const sendNotify = (coords) => {
          const body = { jobId }
          if (coords) { body.techLat = coords.latitude; body.techLng = coords.longitude }
          supabase.functions.invoke('send-on-my-way-notification', { body }).catch(() => {})
          if (coords && profile?.elementsEntitled) {
            supabase.from('elements_vehicle_gps').insert({ org_id: profile.org_id, user_id: profile.id, job_id: jobId, lat: coords.latitude, lng: coords.longitude, event: 'on_my_way' }).then(() => {}, () => {})
          }
        }
        if ('geolocation' in navigator) navigator.geolocation.getCurrentPosition((pos) => sendNotify(pos.coords), () => sendNotify(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 })
        else sendNotify(null)
      }
    }
    setSaving(false)
  }

  // Number to call: the "Call back at" number the caller gave, else the customer's phone.
  const callBackRaw = (String(job?.service_complaint || '').match(/^Call back at: (.*)$/m) || [])[1] || job?.customers?.primary_phone || ''
  const callBackDigits = String(callBackRaw).replace(/\D/g, '').slice(-10)
  const callBackShown = callBackDigits.length === 10 ? `(${callBackDigits.slice(0, 3)}) ${callBackDigits.slice(3, 6)}-${callBackDigits.slice(6)}` : ''
  async function logCustomerCall(result) {
    if (!job) return
    setCallSaving(true)
    const patch = { customer_called_at: new Date().toISOString(), customer_called_by: uid || null, customer_call_result: result }
    const { error } = await supabase.from('jobs').update(patch).eq('id', jobId)
    setCallSaving(false)
    if (error) return
    const next = callGate
    setJob((p) => ({ ...p, ...patch }))
    setCallGate(null)
    // Carry on with what the tech was doing (On My Way / Start My Time) — unless they're not going.
    if (next && result !== 'not_needed') updateStatusRaw(next)
  }

  async function pauseJob() {
    // Stop the clock without ending the job or creating a new segment. Status stays in_progress.
    if (!started || job?.paused_at) return
    const now = new Date().toISOString()
    const { error } = await supabase.from('jobs').update({ paused_at: now }).eq('id', jobId)
    if (!error) setJob((p) => ({ ...p, paused_at: now }))
  }
  async function resumeJob() {
    // Restart the clock — fold the just-ended pause interval into the running total.
    if (!job?.paused_at) return
    const add = Math.max(0, Math.floor((Date.now() - new Date(job.paused_at).getTime()) / 1000))
    const newSecs = (job.paused_seconds || 0) + add
    const { error } = await supabase.from('jobs').update({ paused_at: null, paused_seconds: newSecs }).eq('id', jobId)
    if (!error) setJob((p) => ({ ...p, paused_at: null, paused_seconds: newSecs }))
  }
  function onStopMyTime() {
    // Ends the job. If everything is clear -> Complete. Otherwise -> Incomplete (reason required).
    if (allClear) { finishJob('completed', null); return }
    setIncompleteReason(''); setIncompleteNote(''); setStopError(''); setShowStopModal(true)
  }
  async function finishJob(finalStatus, reason) {
    setSavingStop(true)
    const patch = { status: finalStatus, completed_at: new Date().toISOString() }
    if (job?.paused_at) {
      // Stopped while paused — close the open pause so worked time stays accurate.
      patch.paused_seconds = (job.paused_seconds || 0) + Math.max(0, Math.floor((Date.now() - new Date(job.paused_at).getTime()) / 1000))
      patch.paused_at = null
    }
    const { error } = await supabase.from('jobs').update(patch).eq('id', jobId)
    if (error) { setStopError(error.message); setSavingStop(false); return }
    if (finalStatus === 'incomplete' && reason) {
      const { data: existing } = await supabase.from('job_incomplete_records').select('id').eq('job_id', jobId).limit(1)
      // The reason routes it: parts/estimates → Jobs Management; no access, weather or
      // scheduling interruptions → Dispatch to reschedule (set by the database).
      const reason_note = incompleteNote.trim() || null
      if (existing && existing.length) await supabase.from('job_incomplete_records').update({ reason, reason_note }).eq('id', existing[0].id)
      else await supabase.from('job_incomplete_records').insert({ org_id: job.org_id, job_id: jobId, reason, reason_note })
    }
    setJob((p) => ({ ...p, status: finalStatus, paused_at: null }))
    setSavingStop(false); setShowStopModal(false)
  }

  async function markNoCharge() {
    const reason = noChargeReason.trim()
    if (!reason) return
    setSavingNoCharge(true); setNoChargeErr('')
    const { error } = await supabase.from('jobs').update({ no_charge: true, no_charge_reason: reason }).eq('id', jobId)
    if (error) { setNoChargeErr(error.message); setSavingNoCharge(false); return }
    setJob((p) => ({ ...p, no_charge: true, no_charge_reason: reason }))
    setSavingNoCharge(false)
  }
  async function clearNoCharge() {
    setSavingNoCharge(true); setNoChargeErr('')
    const { error } = await supabase.from('jobs').update({ no_charge: false, no_charge_reason: null }).eq('id', jobId)
    if (error) { setNoChargeErr(error.message); setSavingNoCharge(false); return }
    setJob((p) => ({ ...p, no_charge: false, no_charge_reason: null }))
    setNoChargeReason('')
    setSavingNoCharge(false)
  }

  // ---- section actions ----
  async function uploadPhotoFiles(files) {
    if (!files.length || !job) return
    setUploading(true)
    for (const file of files) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
      const path = `${job.org_id}/${jobId}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from('job-photos').upload(path, file, { contentType: file.type || 'image/jpeg' })
      if (!error) await supabase.from('attachments').insert({ org_id: job.org_id, job_id: jobId, uploaded_by: uid, file_path: path, file_name: file.name, mime_type: file.type || 'image/jpeg', file_size_bytes: file.size, category: 'photo', phase: photoPhaseRef.current })
    }
    // Capturing a starting-condition photo clears any earlier "couldn't photograph" reason.
    if (photoPhaseRef.current === 'pre' && job.pre_photo_skip_reason) {
      await supabase.from('jobs').update({ pre_photo_skip_reason: null }).eq('id', jobId)
      setJob((p) => ({ ...p, pre_photo_skip_reason: null }))
    }
    setUploading(false)
    await loadPhotos()
  }
  function capturePhoto(phase, mode) {
    photoPhaseRef.current = phase
    setOpen(phase === 'pre' ? 'prework_photos' : 'completion_photos', true)
    ;(mode === 'upload' ? fileInputRef : cameraInputRef).current?.click()
  }
  async function handlePhotoSelect(e) {
    const files = Array.from(e.target.files || []); e.target.value = ''
    await uploadPhotoFiles(files)
  }
  async function savePrePhotoSkipReason(reason) {
    setSavingPrePhotoReason(true)
    await supabase.from('jobs').update({ pre_photo_skip_reason: reason || null }).eq('id', jobId)
    setJob((p) => ({ ...p, pre_photo_skip_reason: reason || null }))
    setSavingPrePhotoReason(false)
  }
  // ---- diagnosis (voice-to-text + manual, co-equal) ----
  async function saveDiagnosis() {
    const note = diagnosisNote.trim()
    const patch = { diagnosis_note: note || null, diagnosis_recorded_at: note ? new Date().toISOString() : null }
    const { error } = await supabase.from('jobs').update(patch).eq('id', jobId)
    if (!error) { setJob((p) => ({ ...p, ...patch })); setDiagnosisSaved(true) }
  }
  function toggleDictation() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    if (listening) { recognitionRef.current?.stop(); return }
    const rec = new SR()
    rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = true
    let base = diagnosisNote ? diagnosisNote + ' ' : ''
    rec.onresult = (e) => {
      let finalTxt = '', interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) finalTxt += t; else interim += t
      }
      if (finalTxt) base += finalTxt
      setDiagnosisNote((base + interim).replace(/\s+/g, ' ').trimStart())
      setDiagnosisSaved(false)
    }
    rec.onend = () => { setListening(false); saveDiagnosis() }
    rec.onerror = () => setListening(false)
    recognitionRef.current = rec
    setListening(true)
    rec.start()
  }
  function clearDiagnosis() {
    if (listening) recognitionRef.current?.stop()
    setListening(false)
    setDiagnosisNote('')
    setDiagnosisSaved(false)
  }
  // SCAN uses the AI-scan capture; the image is saved to attachments now, AI read-out follows.
  async function handleAttachScan(e) {
    const files = Array.from(e.target.files || []); e.target.value = ''
    await uploadPhotoFiles(files)
    if (files.length) { setOpen('attachments', true); setScanNotice('AI Scan is coming soon — the image was saved to Attachments for now.') }
  }

  async function submitSignature(stage) {
    if (noSig) {
      if (!sigReason) { setSigError('Pick a reason a signature could not be captured.'); return }
      setSigError('')
      await supabase.from('job_approvals').insert({ job_id: jobId, org_id: job.org_id, stage, approved_by: approverName.trim() || sigReason, approved_at: new Date().toISOString(), amount: invoiceTotal, signature_url: null, reason: sigReason })
    } else {
      if (!approverName.trim()) { setSigError('Enter the name of the person signing.'); return }
      if (!sigData) { setSigError('Capture a signature, or check “No signature available”.'); return }
      setSigError('')
      const blob = dataUrlToBlob(sigData)
      const path = `${job.org_id}/${jobId}/${stage}-${Date.now()}.png`
      const { error: upErr } = await supabase.storage.from('signatures').upload(path, blob, { contentType: 'image/png' })
      if (upErr) { setSigError(upErr.message); return }
      await supabase.from('job_approvals').insert({ job_id: jobId, org_id: job.org_id, stage, approved_by: approverName.trim(), approved_at: new Date().toISOString(), amount: invoiceTotal, signature_url: path })
    }
    setSigningStage(null); setApproverName(''); setSigData(null); setNoSig(false); setSigReason('')
    await loadApprovals()
  }

  async function saveExpectedSystems(val) {
    if (!job?.property_id) return
    const n = val === '' ? null : parseInt(val, 10)
    if (val !== '' && (isNaN(n) || n < 0)) return
    await supabase.from('properties').update({ expected_system_count: n }).eq('id', job.property_id)
    setJob((p) => p ? { ...p, properties: { ...p.properties, expected_system_count: n } } : p)
  }
  function startEquipEdit(eq) {
    setEquipEditingId(eq.id)
    setEquipForm({ system_label: eq.system_label || '', outdoor_brand: eq.outdoor_brand || '', outdoor_model: eq.outdoor_model || '', outdoor_serial: eq.outdoor_serial || '', indoor_brand: eq.indoor_brand || '', indoor_model: eq.indoor_model || '', indoor_serial: eq.indoor_serial || '', furnace_brand: eq.furnace_brand || '', furnace_model: eq.furnace_model || '', furnace_serial: eq.furnace_serial || '', install_date: eq.install_date || '', notes: eq.notes || '', info_unavailable_reason: eq.info_unavailable_reason || '' })
    setScanMsg(''); setShowEquipForm(true); setOpen('equipment', true)
    setTimeout(() => equipFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
  }
  async function saveEquipment() {
    if (!job?.property_id) return
    setSavingEquip(true)
    const payload = {
      system_label: equipForm.system_label.trim() || null,
      outdoor_brand: equipForm.outdoor_brand.trim() || null, outdoor_model: equipForm.outdoor_model.trim() || null, outdoor_serial: equipForm.outdoor_serial.trim() || null,
      indoor_brand: equipForm.indoor_brand.trim() || null, indoor_model: equipForm.indoor_model.trim() || null, indoor_serial: equipForm.indoor_serial.trim() || null,
      furnace_brand: equipForm.furnace_brand.trim() || null, furnace_model: equipForm.furnace_model.trim() || null, furnace_serial: equipForm.furnace_serial.trim() || null,
      install_date: equipForm.install_date || null, notes: equipForm.notes.trim() || null,
      info_unavailable_reason: equipForm.info_unavailable_reason || null,
    }
    if (equipEditingId) await supabase.from('property_equipment').update(payload).eq('id', equipEditingId)
    else await supabase.from('property_equipment').insert({ ...payload, org_id: job.org_id, property_id: job.property_id, status: 'active' })
    setSavingEquip(false); setEquipEditingId(null); setEquipForm(blankEquip); setShowEquipForm(false); setScanMsg('')
    await loadEquipment(job.property_id)
  }
  async function deleteEquipment(id) { if (!window.confirm('Remove this equipment record?')) return; await supabase.from('property_equipment').delete().eq('id', id); loadEquipment(job.property_id) }
  async function loadFilters(propertyId) {
    const { data } = await supabase.from('property_filters').select('*').eq('property_id', propertyId).order('created_at')
    setFilters(data || [])
  }
  function startFilterAdd() { setFilterEditingId(null); setFilterForm(blankFilter); setShowFilterForm(true); setOpen('filters', true) }
  function startFilterEdit(f) {
    setFilterEditingId(f.id)
    setFilterForm({ width: f.width ?? '', height: f.height ?? '', thickness: f.thickness ?? '', merv: f.merv ?? '', location: f.location || '', quantity: f.quantity != null ? String(f.quantity) : '1' })
    setShowFilterForm(true); setOpen('filters', true)
  }
  async function saveFilter() {
    if (!job?.property_id) return
    setSavingFilter(true)
    const numOrNull = (v) => (v === '' || v == null ? null : Number(v))
    const payload = {
      width: numOrNull(filterForm.width), height: numOrNull(filterForm.height), thickness: numOrNull(filterForm.thickness),
      merv: filterForm.merv === '' ? null : parseInt(filterForm.merv, 10),
      location: filterForm.location || null,
      quantity: filterForm.quantity === '' ? 1 : parseInt(filterForm.quantity, 10) || 1,
    }
    if (filterEditingId) await supabase.from('property_filters').update(payload).eq('id', filterEditingId)
    else await supabase.from('property_filters').insert({ ...payload, org_id: job.org_id, property_id: job.property_id })
    setSavingFilter(false); setFilterEditingId(null); setFilterForm(blankFilter); setShowFilterForm(false)
    await loadFilters(job.property_id)
  }
  async function deleteFilter(id) { if (!window.confirm('Remove this filter record?')) return; await supabase.from('property_filters').delete().eq('id', id); loadFilters(job.property_id) }
  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result).split(',')[1])
      r.onerror = reject
      r.readAsDataURL(file)
    })
  }
  // Phone label photos are large (often 3-8 MB) and sometimes HEIC — both of which
  // fail the vision API. Draw to a canvas to cap the long edge and re-encode as a
  // clean, small JPEG. This is what makes the serial/model legible to the reader and
  // keeps the payload well under the API's per-image size limit.
  function downscaleForScan(file, maxEdge = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        try {
          const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w; canvas.height = h
          canvas.getContext('2d').drawImage(img, 0, 0, w, h)
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(url)
            if (!blob) { reject(new Error('encode failed')); return }
            const r = new FileReader()
            r.onload = () => resolve({ blob, base64: String(r.result).split(',')[1] })
            r.onerror = reject
            r.readAsDataURL(blob)
          }, 'image/jpeg', quality)
        } catch (err) { URL.revokeObjectURL(url); reject(err) }
      }
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')) }
      img.src = url
    })
  }
  // Keep the scanned label image on file (best-effort) so the data plate is documented,
  // not just the values read from it. Failure here never blocks the scan result.
  async function saveNameplatePhoto(blob, unit) {
    try {
      if (!job || !blob) return
      const label = unit.charAt(0).toUpperCase() + unit.slice(1)
      const path = `${job.org_id}/${jobId}/${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage.from('job-photos').upload(path, blob, { contentType: 'image/jpeg' })
      if (!error) {
        await supabase.from('attachments').insert({ org_id: job.org_id, job_id: jobId, uploaded_by: uid, file_path: path, file_name: `${label} nameplate.jpg`, mime_type: 'image/jpeg', file_size_bytes: blob.size, category: 'photo', phase: 'pre' })
        loadPhotos()
      }
    } catch { /* documentation is best-effort */ }
  }
  function startUnitScan(unit) { setScanTarget(unit); setScanMsg(''); setShowEquipForm(true); setOpen('equipment', true); ocrInputRef.current?.click() }
  async function onNameplateFile(e) {
    const file = e.target.files?.[0]; e.target.value = ''
    const unit = scanTarget || 'outdoor'
    if (!file) return
    setScanBusy(true); setScanMsg(`Reading ${unit} label…`)
    try {
      let imageBase64, mediaType = 'image/jpeg', photoBlob = null
      try {
        const shrunk = await downscaleForScan(file)
        imageBase64 = shrunk.base64; photoBlob = shrunk.blob
      } catch {
        // Fall back to the raw file if the canvas path is unavailable.
        imageBase64 = await fileToBase64(file); mediaType = file.type || 'image/jpeg'
      }
      const { data, error } = await supabase.functions.invoke('scan-nameplate', { body: { imageBase64, mediaType } })
      // Record the label photo regardless of how the read turned out.
      if (photoBlob) saveNameplatePhoto(photoBlob, unit)
      if (error || data?.error) { setScanMsg(data?.error || 'Scan failed — please enter the details manually.'); setScanBusy(false); return }
      setEquipForm((f) => ({
        ...f,
        [`${unit}_brand`]: data.brand || f[`${unit}_brand`],
        [`${unit}_model`]: data.model || f[`${unit}_model`],
        [`${unit}_serial`]: data.serial || f[`${unit}_serial`],
      }))
      const got = [data.brand, data.model, data.serial].filter(Boolean).length
      setScanMsg(got ? `Filled ${unit} from the label — please verify before saving.` : 'Could not read that label clearly — try a straight, well-lit close-up, or enter it manually.')
    } catch {
      setScanMsg('Scan failed — please enter the details manually.')
    }
    setScanBusy(false)
  }

  async function handleSendPlans() {
    setSendingPlans(true); setPlansMsg('')
    const { data, error } = await supabase.functions.invoke('send-agreement-options-email', { body: { propertyId: job.property_id } })
    setSendingPlans(false)
    if (error || data?.error) { setPlansMsg('Could not send — try again or send from the office.'); return }
    await supabase.from('jobs').update({ plan_options_sent_at: new Date().toISOString() }).eq('id', jobId)
    setJob((p) => ({ ...p, plan_options_sent_at: new Date().toISOString() }))
    setPlansMsg(data?.queued_offline ? 'No signal. It will send automatically when you have signal.' : data?.sentTo ? `Sent to ${data.sentTo}` : 'Plan options sent.')
    setOpen('maintenance', false)
  }

  // Customer isn't interested — record it for THIS visit so the tech can move on to
  // the invoice without emailing them an agreement they've already refused. Does not
  // opt the property out; the next visit will offer again.
  async function handleDeclinePlans() {
    setPlansMsg('')
    const now = new Date().toISOString()
    const { error } = await supabase.from('jobs').update({ plan_options_declined_at: now }).eq('id', jobId)
    if (error) { setPlansMsg('Could not save — try again.'); return }
    setJob((p) => ({ ...p, plan_options_declined_at: now }))
    setPlansMsg('Marked not interested for this visit.')
  }
  async function handleUndoDecline() {
    setPlansMsg('')
    const { error } = await supabase.from('jobs').update({ plan_options_declined_at: null }).eq('id', jobId)
    if (error) { setPlansMsg('Could not update — try again.'); return }
    setJob((p) => ({ ...p, plan_options_declined_at: null }))
    setPlansMsg('')
  }

  function openCustEdit() {
    const a = job.properties || {}
    setCustForm({ name: occupant?.name || '', relationship: occupant?.relationship || '', street: a.street_address || '', unit: a.unit || '', city: a.city || '', state: a.state || '', zip: a.zip || '', email: job.customers?.email_1 || '', phone: occupant?.phone || '' })
    setShowCustEdit(true); setOpen('customer', true)
  }
  async function saveCustEdit() {
    setSavingCust(true)
    // occupant name + status (first tenant) + primary tenant phone
    const emailLocked = !!job.tech_email_edited_at
    const phoneLocked = !!job.tech_phone_edited_at
    const newPhone = custForm.phone.trim() || null
    const tp = { name: custForm.name.trim() || null, relationship: custForm.relationship || null }
    if (!phoneLocked) tp.phone = newPhone
    if (occupant) { await supabase.from('property_tenants').update(tp).eq('id', occupant.id) }
    else if (tp.name || tp.relationship || tp.phone) await supabase.from('property_tenants').insert({ ...tp, org_id: job.org_id, property_id: job.property_id })
    // email (customer) — one-time tech correction
    const jobPatch = {}
    if (!emailLocked) {
      const newEmail = custForm.email.trim() || null
      if (newEmail !== (job.customers?.email_1 || null)) {
        await supabase.from('customers').update({ email_1: newEmail }).eq('id', job.customer_id)
        jobPatch.tech_email_edited_at = new Date().toISOString()
        setJob((p) => ({ ...p, customers: { ...p.customers, email_1: newEmail } }))
      }
    }
    if (!phoneLocked && newPhone !== (occupant?.phone || null)) {
      jobPatch.tech_phone_edited_at = new Date().toISOString()
    }
    // address (properties)
    await supabase.from('properties').update({ street_address: custForm.street.trim() || null, unit: custForm.unit.trim() || null, city: custForm.city.trim() || null, state: custForm.state.trim() || null, zip: custForm.zip.trim() || null }).eq('id', job.property_id)
    setJob((p) => ({ ...p, ...jobPatch, properties: { ...p.properties, street_address: custForm.street.trim() || null, unit: custForm.unit.trim() || null, city: custForm.city.trim() || null, state: custForm.state.trim() || null, zip: custForm.zip.trim() || null } }))
    if (Object.keys(jobPatch).length) await supabase.from('jobs').update(jobPatch).eq('id', jobId)
    setSavingCust(false); setShowCustEdit(false)
    await loadTenants(job.property_id)
  }

  async function saveNotes() { const { error } = await supabase.from('jobs').update({ internal_notes: notes }).eq('id', jobId); if (!error) setNotesSaved(true) }

  async function markServiceEstimateNotNeeded(v) {
    await supabase.from('jobs').update({ service_estimate_not_needed: v }).eq('id', jobId)
    setJob((p) => ({ ...p, service_estimate_not_needed: v }))
    if (v) setOpen('service_estimate', false)
  }

  async function sendGoogleReview() {
    // The review link is per-organization (each subscriber has their own Google
    // page), set in Settings and stored on the org record.
    const { data: orgRow } = await supabase.from('organizations').select('google_review_url').eq('id', job.org_id).maybeSingle()
    const link = orgRow?.google_review_url
    if (!link) { setGoogleMsg('No Google review link is set yet — add one in Settings.'); setTimeout(() => setGoogleMsg(''), 3200); return }
    // Sent for real through Twilio; send-job-text also logs it to the Text Archive.
    setGoogleMsg('Sending…')
    const { data, error } = await supabase.functions.invoke('send-job-text', { body: { jobId, body: `Thanks for choosing us! Please leave a review: ${link}`, kind: 'review' } })
    let errMsg = data?.error || null
    if (error && !errMsg) {
      try { errMsg = (await error.context?.json())?.error } catch (e) { /* ignore */ }
      errMsg = errMsg || error.message
    }
    setGoogleMsg(errMsg ? `Review link not sent: ${errMsg}` : data?.queued_offline ? 'No signal. It will send automatically when you have signal.' : `Review link texted to ${data?.toName || 'the customer'}.`)
    setTimeout(() => setGoogleMsg(''), errMsg ? 6000 : 3000)
  }

  if (loading || !job) {
    return (
      <div className="mobile-shell job-card-v2">
        <div className="jc-header"><button className="jc-back" onClick={() => navigate('/tech')}><IconChevronLeft /></button></div>
        <div className="jc-body"><p className="jc-muted-note">Loading…</p></div>
      </div>
    )
  }

  const { date, time } = fmtDateTime(job.start_time)
  const mapImg = streetViewUrl(job.properties)
  const dmaps = deviceMapsUrl(job.properties)
  const gmaps = googleMapsUrl(job.properties)
  const warningBanner = banners.find((b) => b.kind === 'warning')
  const messageBanner = banners.find((b) => b.kind === 'message')

  // Button flow states
  const started = status === 'in_progress'
  const isPaused = !!job?.paused_at
  const enRoute = status === 'on_my_way'
  const ended = status === 'completed' || status === 'incomplete'
  const omwClass = enRoute || started || ended ? 'blue' : 'red'
  const startClass = started || ended ? 'blue' : enRoute ? 'red' : 'idle'
  const stopClass = ended ? 'blue' : started ? 'red' : 'idle'

  function GroupHead({ g, label, done, independent, locked }) {
    const isOpenG = independent ? otherOpen : openGroup === g
    const toggleG = () => { if (locked) return; independent ? setOtherOpen((v) => !v) : setOpenGroup(isOpenG ? null : g) }
    return (
      <div className={`jc-group-head ${done ? 'blue' : 'red'}${isOpenG ? ' open' : ''}${locked ? ' locked' : ''}`} role="button" tabIndex={0} onClick={toggleG}>
        <span className="jc-group-label">{label}{locked && <span className="jc-group-lock"> — finish Start Here first</span>}</span>
        <span className={`jc-th-chevron ${isOpenG ? 'open' : ''}`}>{locked ? '🔒' : '›'}</span>
      </div>
    )
  }

  function TaskHead({ k, title, icon, done, actions, forceColor, locked }) {
    const color = forceColor || (done ? 'blue' : 'red')
    return (
      <div className={`jc-task-head ${color}${locked ? ' locked' : ''}`} role="button" tabIndex={0}
        style={locked ? { opacity: 0.5, filter: 'grayscale(1)', cursor: 'default' } : undefined}
        onClick={() => { if (!locked) toggle(k) }}>
        {icon}
        <span className="jc-th-title">{title}</span>
        <span className="jc-th-actions" onClick={(e) => e.stopPropagation()}>
          {!locked && actions}
          <span className={`jc-th-chevron ${isOpen(k) ? 'open' : ''}`} onClick={() => { if (!locked) toggle(k) }}>{locked ? '🔒' : '›'}</span>
        </span>
      </div>
    )
  }
  // Small greyed reason line shown right under a locked task head.
  function LockNote({ text }) {
    return <div className="jc-task" style={{ margin: '-4px 0 8px', padding: '6px 12px', fontSize: 14, color: 'var(--jc-muted)', display: 'flex', alignItems: 'center', gap: 6 }}><span>🔒</span><span>{text}</span></div>
  }

  // Duct cleaning jobs: one "Collect Payment" group (invoice from the estimate → view, send, collect).
  // Duct estimate visits: the same layout with "Build Estimate" in its place.
  const ductPaymentGroup = isDuctVisit ? (
    <div className={`jc-group ${ductDone ? 'blue' : 'red'}`}>
      <GroupHead g="dpay" label={isDuctVisit ? 'Build Estimate' : 'Collect Payment'} done={ductDone} />
      {openGroup === 'dpay' && (<div className="jc-group-body">
        {isDuctVisit ? (<>
          <div className="jc-task">
            <TaskHead k="duct_build" title="Estimate Builder" icon={<IconFile />} done={!!ductEst && ductEst.lineCount > 0} />
            {isOpen('duct_build') && (
              <div className="jc-task-body">
                <Link to={`/tech/estimate/${jobId}`} className="jc-action-link"><IconFile /><span>{ductEst?.lineCount ? `Open Estimate ${ductEst.invoice_number}` : 'Build the Estimate'}</span><span className="jc-chev">›</span></Link>
                {ductEst?.lineCount > 0 && <p className="jc-done-line">{ductEst.lineCount} line item{ductEst.lineCount === 1 ? '' : 's'} on the estimate.</p>}
              </div>
            )}
          </div>
          <div className="jc-task">
            <TaskHead k="duct_est_send" title="View, Sign & Send Estimate" icon={<IconFile />} done={ductEstDone} />
            {isOpen('duct_est_send') && (
              <div className="jc-task-body">
                {ductEst?.lineCount > 0
                  ? <button className="jc-btn wide" onClick={() => navigate(`/tech/invoice-view/${ductEst.id}`)}>View, Sign &amp; Send Estimate</button>
                  : <p className="jc-muted-note">Build the estimate first.</p>}
                {ductEst?.approval_status && ductEst.approval_status !== 'Pending' && <p className="jc-done-line">Estimate {String(ductEst.approval_status).toLowerCase()}.</p>}
              </div>
            )}
          </div>
        </>) : (<>
          <div className="jc-task">
            <TaskHead k="invoice" title="Invoice" icon={<IconReceipt />} done={invoiceDone} />
            {isOpen('invoice') && (
              <div className="jc-task-body">
                <p className="jc-muted-note" style={{ marginBottom: 8 }}>The invoice starts from the estimate{ductEst?.invoice_number ? ` (${ductEst.invoice_number})` : ''}. You can add or remove pricebook lines; prices can't be changed here.</p>
                <Link to={`/tech/invoice/${jobId}`} className="jc-action-link"><IconReceipt /><span>{invoice ? `Open Invoice ${invoice.invoice_number}` : 'Start the Invoice from the Estimate'}</span><span className="jc-chev">›</span></Link>
                {invoiceDone && <p className="jc-done-line">{invoiceItems} line item{invoiceItems === 1 ? '' : 's'} · ${Number(invoiceTotal).toFixed(2)}</p>}
              </div>
            )}
          </div>
          <div className="jc-task">
            <TaskHead k="viewsend" title="View, Send & Collect" icon={<IconReceipt />} done={viewSendDone || !!invoice?.paid_at} />
            {isOpen('viewsend') && (
              <div className="jc-task-body">
                {!invoice ? <p className="jc-muted-note">Start the invoice first.</p> : (
                  <>
                    <div className="jc-kv"><span>Total Due</span><strong>${Number(invoiceTotal).toFixed(2)}</strong></div>
                    <div className="jc-kv"><span>Status</span><strong>{invoice.paid_at ? 'Paid' : 'Unpaid'}{invoice.sent_at ? ' · Sent' : ''}</strong></div>
                    {invoiceItems > 0
                      ? <button className="jc-btn wide" style={{ marginTop: 10 }} onClick={() => navigate(`/tech/invoice-view/${invoice.id}`)}>View, Send &amp; Collect Payment</button>
                      : <p className="jc-plan-none" style={{ padding: '10px 0 2px' }}>Add at least one line to the invoice first.</p>}
                  </>
                )}
              </div>
            )}
          </div>
        </>)}
      </div>)}
    </div>
  ) : null

  // Technicians can't go back into a finished job (supervisors and admins can).
  if (job && job.status === 'completed' && !isFieldAdmin(profile) && profile?.role !== 'super_admin') {
    return (
      <div className="mobile-shell job-card-v2">
        <div className="jc-header is-complete">
          <button className="jc-back" onClick={() => navigate('/tech')}><IconChevronLeft /></button>
          <div className="jc-header-text">
            <div className="jc-title">{job.job_number}{job.segment > 1 ? `-${job.segment}` : ''} — {job.customers?.display_name}</div>
            <div className="jc-sub">Complete</div>
          </div>
        </div>
        <div className="jc-body">
          <p style={{ fontSize: 17, fontWeight: 700, margin: '18px 4px 8px' }}>This job is complete and can&apos;t be reopened.</p>
          <p className="jc-muted-note">If something needs to change, ask your supervisor.</p>
          <button className="jc-btn wide" style={{ marginTop: 14 }} onClick={() => navigate('/tech')}>Back to My Jobs</button>
        </div>
      </div>
    )
  }

  return (
    <div className={`mobile-shell job-card-v2${dark ? ' jc-dark' : ''}`}>
      <div className={`jc-header${allClear ? ' is-complete' : ''}`}>
        <button className="jc-back" onClick={handleBack}><IconChevronLeft /></button>
        <div className="jc-header-text">
          <div className="jc-title">{isSalesVisit && salesEst?.invoice_number ? salesEst.invoice_number : `${job.job_number}${job.segment > 1 ? `-${job.segment}` : ''}`} — {job.customers?.display_name}</div>
          <div className="jc-sub">{date}, {time}{job.duration_hours ? ` · ${job.duration_hours}h` : ''}</div>
          <div className="jc-signed-in">Signed in as {profile?.full_name}</div>
        </div>
        <span className={`jc-status ${allClear ? 'done' : ''}`}>{allClear ? 'Complete' : 'Incomplete'}</span>
        <button className="jc-theme-toggle" title="How do I fill this out? (Job card coach)" style={{ marginRight: 6 }}
          onClick={() => navigate('/tech/apollo', { state: { ask: `Train me on the job card from start to finish.${job?.job_type ? ` (I'm on a ${job.job_type} job.)` : ''}` } })}>?</button>
        <button className="jc-theme-toggle" title="Light / Dark" onClick={toggleDark}>{dark ? '☀' : '☾'}</button>
      </div>

      <div className="jc-body">
        {/* Property image with dispatched banner overlays */}
        <a className="jc-property" href={dmaps || undefined} target="_blank" rel="noreferrer" style={{ pointerEvents: dmaps ? 'auto' : 'none' }}>
          {mapImg ? <img src={mapImg} alt="Property" className="jc-property-img" /> : <div className="jc-property-fallback"><IconPin /> Property photo</div>}
          {(warningBanner || messageBanner || job?.auth_diagnose_only || repairLimit != null || job?.read_notes_before_job || callPending) && (
            <div className="jc-img-banners">
              {callPending && <div className="jc-img-banner warning">📞 Customer asked for a call from you — call before heading out</div>}
              {job?.read_notes_before_job && <div className="jc-img-banner warning">Read Private Notes before going to job</div>}
              {job?.auth_diagnose_only && <div className="jc-img-banner estimate-only">Create Estimate Only</div>}
              {repairLimit != null && <div className="jc-img-banner repair-limit">Repairs Limited to ${repairLimit.toLocaleString()}</div>}
              {warningBanner && <div className="jc-img-banner warning">{warningBanner.body}</div>}
              {messageBanner && <div className="jc-img-banner message">{messageBanner.body}</div>}
            </div>
          )}
        </a>

        {/* Flow buttons */}
        <div className="jc-actions">
          <button className={`jc-flow-btn ${omwClass}`} disabled={status !== 'scheduled' || saving} onClick={() => updateStatus('on_my_way')}>On My Way</button>
          <button className={`jc-flow-btn ${startClass}`} disabled={started || status !== 'on_my_way' || saving} onClick={() => updateStatus('in_progress')}>{started ? (job.arrival_at ? `Started ${formatTimeInZone(job.arrival_at)}` : 'Time Started') : 'Start My Time'}</button>
          <button className={`jc-flow-btn ${stopClass}`} disabled={!started || savingStop} onClick={onStopMyTime}>Stop My Time</button>
        </div>
        {started && !ended && (
          <div className="jc-actions" style={{ marginTop: 8 }}>
            {isPaused
              ? <button className="jc-flow-btn red" disabled={saving} onClick={resumeJob}>▶ Resume My Time</button>
              : <button className="jc-flow-btn idle" disabled={saving} onClick={pauseJob}>⏸ Pause My Time</button>}
          </div>
        )}
        {isPaused && (
          <div className="jc-arrival off">
            <span className="jc-arrival-dot" />
            Paused{job.paused_at ? ` at ${formatTimeInZone(job.paused_at)}` : ''} — your time is stopped. Tap Resume when you're back to finish this same job.
          </div>
        )}
        {enRoute && (
          <div className={`jc-arrival ${arrivalState}`}>
            <span className="jc-arrival-dot" />
            {arrivalState === 'off'
              ? 'On the way — tap Start My Time when you arrive (auto-start unavailable for this address)'
              : `On the way — auto-starts within 150 m${arrivalDist != null ? ` · ${arrivalDist} m away${geoAcc != null ? ` (±${geoAcc} m)` : ''}` : geoNote ? ` · ${geoNote}` : ' · locating…'}`}
          </div>
        )}

        <div className="jc-sections">
        {/* Customer (optional / blue, Edit only) */}
        <div className="jc-task">
          <TaskHead k="customer" title="Customer" icon={<IconPin />} done forceColor="blue"
            actions={<button className="jc-th-action" onClick={() => (showCustEdit ? setShowCustEdit(false) : openCustEdit())}>{showCustEdit ? 'Close' : 'Edit'}</button>} />
          {isOpen('customer') && (
            <div className="jc-task-body">
              {!showCustEdit ? (
                <>
                  <div className="jc-tenant-name">{job?.customers?.display_name || occupantName}</div>
                  {job.properties?.street_address && (
                    <div className="jc-address">
                      <div className="jc-address-text">{job.properties.street_address}{job.properties.unit ? ` #${job.properties.unit}` : ''}, {job.properties.city}, {job.properties.state} {job.properties.zip}</div>
                      <div className="jc-map-icons">
                        {dmaps && (
                          <a href={dmaps} target="_blank" rel="noreferrer" title="Your device's default map app (Apple Maps, Waze, etc.)" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                            <IconPin />
                            <span style={{ fontSize: 10, lineHeight: 1, color: '#64748B' }}>Device</span>
                          </a>
                        )}
                        {gmaps && (
                          <a className="alt" href={gmaps} target="_blank" rel="noreferrer" title="Google Maps (app default)" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                            <IconNavigation />
                            <span style={{ fontSize: 10, lineHeight: 1, color: '#64748B' }}>Google</span>
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {job.properties?.gate_code && (
                    <div className="jc-gate" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0', padding: '9px 13px', background: '#EEF3FB', border: '1px solid #1B3A6B', borderRadius: 8 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#1B3A6B', textTransform: 'uppercase', letterSpacing: 0.6 }}>Gate Code</span>
                      <span style={{ fontSize: 17, fontWeight: 800, color: '#132A4C', letterSpacing: 1.5 }}>{job.properties.gate_code}</span>
                    </div>
                  )}
                  {phoneEntries.map((e) => (
                    <div key={e.phone} className="jc-phone">
                      <span>{e.label}</span>
                      <div className="jc-phone-icons">
                        <a className="call" href={`tel:${e.phone}`} title="Call" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconPhone /></a>
                        <button className="text" title="Messages" onClick={() => navigate(`/tech/messages/${jobId}`)}><IconMessage /></button>
                      </div>
                    </div>
                  ))}
                  <button className="jc-btn ghost wide" style={{ marginTop: 12 }} onClick={() => navigate(`/tech/messages/${jobId}`)}>
                    <IconMessage /> Open Messages
                  </button>
                </>
              ) : (
                <>
                  <div className="jc-field"><label>Occupant name</label><input value={custForm.name} onChange={(e) => setCustForm({ ...custForm, name: e.target.value })} /></div>
                  <div className="jc-field"><label>Occupant status</label>
                    <RelationshipSelect value={custForm.relationship} onChange={(v) => setCustForm({ ...custForm, relationship: v })} />
                  </div>
                  <div className="jc-field"><label>Street address</label><input value={custForm.street} onChange={(e) => setCustForm({ ...custForm, street: e.target.value })} /></div>
                  <div className="jc-field-row">
                    <div className="jc-field"><label>Unit</label><input value={custForm.unit} onChange={(e) => setCustForm({ ...custForm, unit: e.target.value })} /></div>
                    <div className="jc-field"><label>City</label><input value={custForm.city} onChange={(e) => setCustForm({ ...custForm, city: e.target.value })} /></div>
                  </div>
                  <div className="jc-field-row">
                    <div className="jc-field"><label>State</label><input value={custForm.state} onChange={(e) => setCustForm({ ...custForm, state: e.target.value })} /></div>
                    <div className="jc-field"><label>ZIP</label><input value={custForm.zip} onChange={(e) => setCustForm({ ...custForm, zip: e.target.value })} /></div>
                  </div>
                  <div className="jc-field"><label>Email address</label>
                    {job.tech_email_edited_at
                      ? <input value={job.customers?.email_1 || ''} readOnly disabled style={{ opacity: 0.7 }} />
                      : <input type="email" value={custForm.email} onChange={(e) => setCustForm({ ...custForm, email: e.target.value })} placeholder="name@example.com" />}
                    {job.tech_email_edited_at && <p className="jc-muted-note" style={{ margin: '4px 0 0' }}>Corrected — locked.</p>}
                  </div>
                  <div className="jc-field"><label>Primary phone</label>
                    {job.tech_phone_edited_at
                      ? <input value={formatPhone(occupant?.phone) || ''} readOnly disabled style={{ opacity: 0.7 }} />
                      : <input type="tel" value={custForm.phone} onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })} placeholder="555-123-4567" />}
                    {job.tech_phone_edited_at && <p className="jc-muted-note" style={{ margin: '4px 0 0' }}>Corrected — locked.</p>}
                  </div>
                  <p className="jc-muted-note" style={{ marginBottom: 10 }}>Email &amp; phone can be corrected once here; the fix syncs to the office and then locks.</p>
                  <button className="jc-btn wide" disabled={savingCust} onClick={saveCustEdit}>{savingCust ? 'Saving…' : 'Save'}</button>
                </>
              )}
            </div>
          )}
        </div>

        {/* Schedule (blue) */}
        <div className="jc-task">
          <TaskHead k="schedule" title="Schedule" icon={<IconList />} done forceColor="blue" />
          {isOpen('schedule') && (
            <div className="jc-task-body">
              <div className="jc-kv"><span>Date &amp; Time</span><strong>{date}, {time}</strong></div>
              {job.duration_hours && <div className="jc-kv"><span>Planned Duration</span><strong>{job.duration_hours} hr</strong></div>}
              {!isDuct && job.service_complaint && <div className="jc-kv"><span>Issue</span><strong>{job.service_complaint}</strong></div>}
              {job.trip_charge ? (
                <div className="jc-kv"><span>Trip Charge</span><strong>{job.trip_charge.services?.name}</strong></div>
              ) : isDuct ? <div className="jc-kv"><span>Trip Charge</span><strong>No Trip Charge</strong></div> : null}
            </div>
          )}
        </div>

        {/* Duct cleaning: Job Details — the job type and what the estimate promised, with the estimate itself one tap away */}
        {isDuct && (
          <div className="jc-task jc-duct-details">
            <TaskHead k="job_details" title="Job Details" icon={<IconList />} done forceColor="blue" />
            {isOpen('job_details') && (
              <div className="jc-task-body">
                <div style={{ textAlign: 'right', fontSize: 15, color: 'var(--jc-ink, #0B3041)' }}>{isDuctVisit ? 'Duct Cleaning Estimate' : 'Duct Cleaning'}</div>
                <div style={{ fontSize: 15, margin: '6px 0 10px', lineHeight: 1.4 }}>
                  {ductEst?.summary || (isDuctVisit ? 'No estimate lines yet — build the estimate with the customer.' : 'No estimate found for this job.')}
                </div>
                {ductEst?.id && (
                  <button className="jc-btn wide" onClick={() => navigate(`/tech/invoice-view/${ductEst.id}`)}>View Job Estimate</button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Hidden photo inputs (shared by pre- and post-repair capture) */}
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" multiple style={{ display: 'none' }} onChange={handlePhotoSelect} />
        <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handlePhotoSelect} />

        {isSalesVisit && <PermitAuthorityPanel job={job} onJobChange={(patch) => setJob((p) => ({ ...p, ...patch }))} />}

        {/* ========== WORKFLOW SPINE — forced order: Equipment -> Diagnosis -> Service Estimate ========== */}

        <div className={isDuctVisit ? 'jc-duct-tasks' : `jc-group ${startGroupDone ? 'blue' : 'red'}`}>
        {!isDuctVisit && <GroupHead g="start" label="Start Here" done={startGroupDone} />}
        {(isDuctVisit || openGroup === 'start') && (<div className={isDuctVisit ? '' : 'jc-group-body'}>
        {/* Equipment on File — nameplates / systems on record (start-of-work group) */}
        <div className="jc-task">
          <TaskHead k="equipment" title="Equipment on File" icon={<IconShield />} done={equipDone}
            actions={<>
              <button className="jc-th-action" onClick={() => { setEquipEditingId(null); setEquipForm(blankEquip); startUnitScan('outdoor') }}>+Scan</button>
              <button className="jc-th-action" onClick={() => { setOpen('equipment', true); setShowEquipForm(true); setEquipEditingId(null); setEquipForm(blankEquip); setScanMsg('') }}>+Manual</button>
            </>} />
          <input ref={ocrInputRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={onNameplateFile} />
          {isOpen('equipment') && (
            <div className="jc-task-body">
              <div className="jc-field"><label>Number of systems</label><div className="jc-field-row"><input type="number" min="0" value={expectedSystems} onChange={(e) => setExpectedSystems(e.target.value)} onBlur={(e) => saveExpectedSystems(e.target.value)} placeholder={String(equipment.length || 0)} /></div></div>
              {Array.from({ length: slotCount }).map((_, i) => {
                const eq = equipment[i]; const filled = isSystemFilled(eq)
                if (!eq) return (
                  <div key={`e-${i}`} className="jc-system missing">
                    <div className="jc-system-top"><span className="jc-system-label">System {i + 1}</span><span className="jc-system-badge missing">Not on file</span></div>
                    <div className="jc-system-detail">Add this system&apos;s nameplate (Scan or Manual).</div>
                  </div>
                )
                return (
                  <div key={eq.id} className={`jc-system ${filled ? 'filled' : 'missing'}`}>
                    <div className="jc-system-top"><span className="jc-system-label">{eq.system_label || `System ${i + 1}`}</span><span className={`jc-system-badge ${filled ? 'filled' : 'missing'}`}>{filled ? 'Filled' : 'Incomplete'}</span></div>
                    <div className="jc-system-detail">
                      <div><strong>Outdoor:</strong> {[eq.outdoor_brand, eq.outdoor_model].filter(Boolean).join(' ') || '—'}{eq.outdoor_serial ? ` (SN: ${eq.outdoor_serial})` : ''}</div>
                      <div><strong>Indoor:</strong> {[eq.indoor_brand, eq.indoor_model].filter(Boolean).join(' ') || '—'}{eq.indoor_serial ? ` (SN: ${eq.indoor_serial})` : ''}</div>
                      <div><strong>Furnace:</strong> {[eq.furnace_brand, eq.furnace_model].filter(Boolean).join(' ') || '—'}{eq.furnace_serial ? ` (SN: ${eq.furnace_serial})` : ''}</div>
                      {eq.info_unavailable_reason && <div style={{ color: 'var(--jc-red)', fontWeight: 700, marginTop: 4 }}>Data not available: {eq.info_unavailable_reason}</div>}
                    </div>
                    <div className="jc-system-actions"><button className="jc-btn-sm" onClick={() => startEquipEdit(eq)}>Edit</button><button className="jc-btn-sm" style={{ color: 'var(--jc-red)', borderColor: 'rgba(200,60,50,0.4)', marginLeft: 'auto' }} onClick={() => deleteEquipment(eq.id)}>Remove</button></div>
                  </div>
                )
              })}
              {showEquipForm && (
                <div ref={equipFormRef} style={{ marginTop: 12 }}>
                  {scanMsg && <p className="jc-muted-note" style={{ color: scanBusy ? 'var(--jc-muted)' : 'var(--jc-blue)', marginBottom: 10, fontWeight: 700 }}>{scanBusy ? '📷 ' : ''}{scanMsg}</p>}
                  <div className="jc-field"><label>System label</label><input value={equipForm.system_label} onChange={(e) => setEquipForm({ ...equipForm, system_label: e.target.value })} placeholder="e.g. Upstairs" /></div>
                  <div className="jc-field"><label>Install date</label><input type="date" value={equipForm.install_date} onChange={(e) => setEquipForm({ ...equipForm, install_date: e.target.value })} /></div>
                  <div className="jc-unit-head"><span>Outdoor</span><button className="jc-scan-btn" disabled={scanBusy} onClick={() => startUnitScan('outdoor')}><IconCamera /> Scan label</button></div>
                  <div className="jc-field-row"><div className="jc-field"><label>Brand</label><input value={equipForm.outdoor_brand} onChange={(e) => setEquipForm({ ...equipForm, outdoor_brand: e.target.value })} /></div><div className="jc-field"><label>Model</label><input value={equipForm.outdoor_model} onChange={(e) => setEquipForm({ ...equipForm, outdoor_model: e.target.value })} /></div></div>
                  <div className="jc-field"><label>Serial</label><input value={equipForm.outdoor_serial} onChange={(e) => setEquipForm({ ...equipForm, outdoor_serial: e.target.value })} /><SerialBuilt brand={equipForm.outdoor_brand} serial={equipForm.outdoor_serial} /></div>
                  <div className="jc-unit-head"><span>Indoor</span><button className="jc-scan-btn" disabled={scanBusy} onClick={() => startUnitScan('indoor')}><IconCamera /> Scan label</button></div>
                  <div className="jc-field-row"><div className="jc-field"><label>Brand</label><input value={equipForm.indoor_brand} onChange={(e) => setEquipForm({ ...equipForm, indoor_brand: e.target.value })} /></div><div className="jc-field"><label>Model</label><input value={equipForm.indoor_model} onChange={(e) => setEquipForm({ ...equipForm, indoor_model: e.target.value })} /></div></div>
                  <div className="jc-field"><label>Serial</label><input value={equipForm.indoor_serial} onChange={(e) => setEquipForm({ ...equipForm, indoor_serial: e.target.value })} /><SerialBuilt brand={equipForm.indoor_brand} serial={equipForm.indoor_serial} /></div>
                  <div className="jc-unit-head"><span>Furnace</span><button className="jc-scan-btn" disabled={scanBusy} onClick={() => startUnitScan('furnace')}><IconCamera /> Scan label</button></div>
                  <div className="jc-field-row"><div className="jc-field"><label>Brand</label><input value={equipForm.furnace_brand} onChange={(e) => setEquipForm({ ...equipForm, furnace_brand: e.target.value })} /></div><div className="jc-field"><label>Model</label><input value={equipForm.furnace_model} onChange={(e) => setEquipForm({ ...equipForm, furnace_model: e.target.value })} /></div></div>
                  <div className="jc-field"><label>Serial</label><input value={equipForm.furnace_serial} onChange={(e) => setEquipForm({ ...equipForm, furnace_serial: e.target.value })} /><SerialBuilt brand={equipForm.furnace_brand} serial={equipForm.furnace_serial} /></div>
                  <div className="jc-field"><label>If details are unavailable, why?</label>
                    <select value={equipForm.info_unavailable_reason} onChange={(e) => setEquipForm({ ...equipForm, info_unavailable_reason: e.target.value })}>
                      <option value="">— Details captured above —</option>
                      <option value="Unable to read label">Unable to read label</option>
                      <option value="Data plate missing">Data plate missing</option>
                    </select>
                  </div>
                  <button className="jc-btn wide" disabled={savingEquip} onClick={saveEquipment}>{savingEquip ? 'Saving…' : equipEditingId ? 'Save Changes' : 'Add System'}</button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Diagnosis (Repair-style) — locked until Equipment is done; unlocks the Service Estimate */}
        {!isDuctVisit && showLinkedChecklist && (
          <div className="jc-task">
            <div className="jc-task-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontWeight: 700 }}>Checklist — {linkedChecklist.name}</span>
              {checklistRunStatus === 'completed' && <span className="jc-done-line">✓ Completed</span>}
            </div>
            <div className="jc-task-body">
              <p className="jc-muted-note" style={{ marginBottom: 8 }}>Work this system&apos;s checklist in place of a diagnosis. Items you mark as a problem that are flagged for the estimate will build the estimate.</p>
              <button className="action-btn" style={{ padding: '10px 22px' }} onClick={() => navigate(`/tech/checklist/${job.id}`)}>
                {checklistRunStatus === 'completed' ? 'Review checklist' : checklistRunStatus === 'in_progress' ? 'Continue checklist' : 'Run checklist'}
              </button>
            </div>
          </div>
        )}

        {!isDuctVisit && showDiagnosis && <>
        {diagnosisLocked && <LockNote text={lockReason.diagnosis} />}
        <div className="jc-task">
          <TaskHead k="diagnosis" title="Diagnosis" icon={<IconFile />} done={diagnosisDone} locked={diagnosisLocked} />
          {!diagnosisLocked && isOpen('diagnosis') && (
            <div className="jc-task-body">
              <p className="jc-muted-note" style={{ marginBottom: 8 }}>What&apos;s wrong and why — dictate it or type it. Tap the text to edit, or Clear to start over. Recording this unlocks the Service Estimate.</p>
              <textarea className="jc-notes" placeholder="Describe the diagnosis…" value={diagnosisNote} onChange={(e) => { setDiagnosisNote(e.target.value); setDiagnosisSaved(false) }} onBlur={saveDiagnosis} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                {(window.SpeechRecognition || window.webkitSpeechRecognition) && (
                  <button className={`jc-btn${listening ? ' red' : ''}`} onClick={toggleDictation}>{listening ? '● Stop dictation' : '🎤 Dictate'}</button>
                )}
                <button className="jc-btn ghost" onClick={clearDiagnosis} disabled={!diagnosisNote}>Clear</button>
                <button className="jc-btn ghost" onClick={() => { if (listening) recognitionRef.current?.stop(); else saveDiagnosis() }} disabled={!listening && diagnosisSaved}>Save</button>
                {!diagnosisSaved && <span className="jc-muted-note">Unsaved — saves when you tap away</span>}
                {diagnosisSaved && diagnosisDone && <span className="jc-done-line">Recorded.</span>}
              </div>
            </div>
          )}
        </div>

        </>}

        {/* Checklist (Maintenance) — replaces Diagnosis; uses the plan-tier checklist, or Basic */}
        {!isDuctVisit && showChecklist && <>
        {checklistLocked && <LockNote text={lockReason.checklist} />}
        <div className="jc-task">
          <TaskHead k="checklist" title={`Checklist — ${maintChecklistName}`} icon={<IconList />} done={checklistComplete} locked={checklistLocked} />
          {!checklistLocked && isOpen('checklist') && (
            <div className="jc-task-body">
              {pmInstances.length === 0 ? (
                <p className="jc-muted-note">No checklist generated yet — that happens when the property has no equipment on file, or no form is assigned for its system type and plan tier. This step won't block completion.</p>
              ) : (
                <div>
                  {pmInstances.map((inst) => (
                    <div key={inst.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid #F1F4F8' }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{inst.template_name}</div>
                        <div style={{ fontSize: 12, color: inst.status === 'completed' ? '#16A34A' : 'var(--mist)' }}>{inst.status === 'completed' ? '✓ Completed' : 'Not started'}</div>
                      </div>
                      <button className="action-btn" style={{ padding: '7px 16px', whiteSpace: 'nowrap' }} onClick={() => navigate(`/tech/pm-checklist/${inst.id}`)}>
                        {inst.status === 'completed' ? 'Review' : 'Run'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        </>}

        {!isDuctVisit && <>
        {/* Pre-Work Photos — third of the start-of-work group; starting-condition photos or a logged reason */}
        <div className="jc-task">
          <TaskHead k="prework_photos" title={ductStd ? 'Pre-Work Photos (optional)' : 'Pre-Work Photos'} icon={<IconCamera />} done={preRepairSatisfied}
            actions={<>
              <button className="jc-th-action" onClick={() => capturePhoto('pre', 'camera')}>Take</button>
              <button className="jc-th-action" onClick={() => capturePhoto('pre', 'upload')}>Upload</button>
            </>} />
          {isOpen('prework_photos') && (
            <div className="jc-task-body">
              <p className="jc-muted-note" style={{ marginBottom: 8 }}>Starting-condition photos before you begin — or log why one can&apos;t be taken.</p>
              <div className="jc-photo-grid">
                {prePhotos.map((p) => (
                  <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                    <a href={photoUrls[p.id] || '#'} target="_blank" rel="noreferrer" className="jc-photo" style={{ opacity: p.share_on_doc === false ? 0.4 : 1 }}>{photoUrls[p.id] ? <img src={photoUrls[p.id]} alt={p.file_name} /> : <IconCamera />}</a>
                    <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: p.share_on_doc === false ? '#8A93A6' : 'var(--jc-blue, #2F5DE3)' }}>
                      <input type="checkbox" checked={p.share_on_doc !== false} onChange={() => togglePhotoShare(p)} />
                      On estimate
                    </label>
                    <button type="button" onClick={() => deletePhoto(p)} style={{ fontSize: 11, border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontWeight: confirmDelPhoto === p.id ? 700 : 400, color: confirmDelPhoto === p.id ? '#B00020' : '#8A93A6' }}>{confirmDelPhoto === p.id ? 'Tap again to delete' : 'Delete'}</button>
                  </div>
                ))}
                <div className="jc-photo-add" onClick={() => capturePhoto('pre', 'camera')}>+</div>
              </div>
              {prePhotos.length === 0 && (
                <div className="jc-field" style={{ marginTop: 8 }}>
                  <label>Can&apos;t take a photo? Pick a reason — it&apos;s logged as documented</label>
                  <select value={job.pre_photo_skip_reason || ''} onChange={(e) => savePrePhotoSkipReason(e.target.value)} disabled={savingPrePhotoReason}>
                    <option value="">— I&apos;ll take a photo —</option>
                    <option value="No safe access to the unit">No safe access to the unit</option>
                    <option value="Unit or nameplate not reachable">Unit or nameplate not reachable</option>
                    <option value="Too dark or tight to photograph">Too dark or tight to photograph</option>
                    <option value="Customer declined">Customer declined</option>
                    <option value="Other">Other</option>
                  </select>
                  {job.pre_photo_skip_reason && <p className="jc-muted-note" style={{ color: 'var(--jc-blue)', marginTop: 4 }}>Documented: {job.pre_photo_skip_reason}</p>}
                </div>
              )}
            </div>
          )}
        </div>
        </>}

        {/* Air Filters — the home's filter sizes / MERV / locations. Feeds the customer filter-ordering option. */}
        <div className="jc-task">
          <TaskHead k="filters" title={ductStd ? 'Air Filters (optional)' : 'Air Filters'} icon={<IconList />} done={filters.length > 0}
            actions={<button className="jc-th-action" onClick={() => { setOpen('filters', true); startFilterAdd() }}>+Add</button>} />
          {isOpen('filters') && (
            <div className="jc-task-body">
              <p className="jc-muted-note" style={{ marginBottom: 8 }}>Record each filter this home uses — size, MERV, and where it lives. Captured once for the home and reused on every visit.</p>
              {filters.map((f) => (
                <div key={f.id} className="jc-system filled">
                  <div className="jc-system-top">
                    <span className="jc-system-label">{[f.width, f.height, f.thickness].filter((n) => n != null).join(' × ') || 'Size not set'}{f.quantity > 1 ? ` · Qty ${f.quantity}` : ''}</span>
                    <span className="jc-system-badge filled">{f.location || 'No location'}</span>
                  </div>
                  <div className="jc-system-detail">{f.merv != null ? `MERV ${f.merv}` : 'MERV not set'}</div>
                  <div className="jc-system-actions"><button className="jc-btn-sm" onClick={() => startFilterEdit(f)}>Edit</button><button className="jc-btn-sm" style={{ color: 'var(--jc-red)' }} onClick={() => deleteFilter(f.id)}>Remove</button></div>
                </div>
              ))}
              {filters.length === 0 && !showFilterForm && <p className="jc-plan-none">No filters recorded for this home yet.</p>}
              {filters.length > 0 && <button className="jc-btn wide" style={{ marginTop: 10 }} onClick={() => setFilterModal(true)}>Order filters for the customer →</button>}
              {showFilterForm && (
                <div style={{ marginTop: 12 }}>
                  <div className="jc-field-row">
                    <div className="jc-field"><label>Width (in)</label><input type="number" inputMode="decimal" value={filterForm.width} onChange={(e) => setFilterForm({ ...filterForm, width: e.target.value })} placeholder="16" /></div>
                    <div className="jc-field"><label>Height (in)</label><input type="number" inputMode="decimal" value={filterForm.height} onChange={(e) => setFilterForm({ ...filterForm, height: e.target.value })} placeholder="25" /></div>
                    <div className="jc-field"><label>Thickness (in)</label><input type="number" inputMode="decimal" value={filterForm.thickness} onChange={(e) => setFilterForm({ ...filterForm, thickness: e.target.value })} placeholder="1" /></div>
                  </div>
                  <div className="jc-field-row">
                    <div className="jc-field"><label>MERV</label><input type="number" inputMode="numeric" value={filterForm.merv} onChange={(e) => setFilterForm({ ...filterForm, merv: e.target.value })} placeholder="8" /></div>
                    <div className="jc-field"><label>Quantity</label><input type="number" inputMode="numeric" min="1" value={filterForm.quantity} onChange={(e) => setFilterForm({ ...filterForm, quantity: e.target.value })} /></div>
                  </div>
                  <div className="jc-field"><label>Location</label>
                    <select value={filterForm.location} onChange={(e) => setFilterForm({ ...filterForm, location: e.target.value })}>
                      <option value="">Select…</option>
                      {FILTER_LOCATIONS.map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="jc-btn wide" disabled={savingFilter} onClick={saveFilter}>{savingFilter ? 'Saving…' : filterEditingId ? 'Save Changes' : 'Add Filter'}</button>
                    <button className="jc-btn ghost" onClick={() => { setShowFilterForm(false); setFilterEditingId(null); setFilterForm(blankFilter) }}>Cancel</button>
                  </div>
                </div>
              )}
              {!showFilterForm && <button className="jc-btn wide" style={{ marginTop: 10 }} onClick={startFilterAdd}>+ Add a filter</button>}
            </div>
          )}
        </div>

        </div>)}
        </div>
        {isSalesVisit && <SalesEstimateActions job={job} profile={profile} onEstimate={setSalesEst} />}
        {showEstimateGroup && !isDuctVisit && (<div className={`jc-group ${estimateGroupDone || estOptional ? 'blue' : 'red'}`}>
        <GroupHead g="estimate" label={estOptional ? 'Create Services Estimate (optional)' : 'Create Services Estimate'} done={estimateGroupDone || estOptional} locked={!startGroupDone} />
        {openGroup === 'estimate' && (<div className="jc-group-body">

        {/* Service Estimate — locked until the middle gate (diagnosis/checklist) is done */}
        {showServiceEstimate && <>
        {serviceEstimateLocked && <LockNote text={lockReason.service_estimate} />}
        <div className="jc-task">
          <TaskHead k="service_estimate" title="Services Estimate" icon={<IconFile />} done={serviceEstDone} locked={serviceEstimateLocked}
            actions={<button className="jc-th-action" onClick={() => { setOpen('service_estimate', true); if (equipDone || job.service_estimate_not_needed) navigate(`/tech/estimate/${jobId}`) }}>+Add</button>} />
          {!serviceEstimateLocked && isOpen('service_estimate') && (
            <div className="jc-task-body">
              <label className="jc-not-needed">
                <input type="checkbox" checked={!!job.service_estimate_not_needed} onChange={(e) => markServiceEstimateNotNeeded(e.target.checked)} />
                Not Needed for this job
              </label>
              {!job.service_estimate_not_needed && (
                <Link to={`/tech/estimate/${jobId}`} className="jc-action-link"><IconFile /><span>Build Service Estimate</span><span className="jc-chev">›</span></Link>
              )}
              {serviceEstimate && (
                serviceEstItems > 0 ? (
                  <button className="jc-btn red wide" style={{ marginTop: 4 }} onClick={() => navigate(`/tech/invoice-view/${serviceEstimate.id}`)}>View, Sign &amp; Send Service Estimate</button>
                ) : (
                  <p className="jc-plan-none" style={{ padding: '10px 0 2px' }}>Add at least one line item to the estimate before viewing or sending.</p>
                )
              )}
            </div>
          )}
        </div>

        </>}

        {/* ========== FREE ORDER — work these with the customer in any order ========== */}

        {/* Maintenance Agreements */}
        <div className="jc-task">
          <TaskHead k="maintenance" title="Maintenance Agreements" icon={<IconShield />} done={maintDone}
            actions={!planExists ? <button className="jc-th-action" onClick={() => { setOpen('maintenance', true); handleSendPlans() }}>{planSent ? '+Send Again' : '+Send Options'}</button> : null} />
          {isOpen('maintenance') && (
            <div className="jc-task-body">
              {planExists ? (
                <div className="jc-plan-yes">{(plan.maintenance_agreement_tiers?.name || 'PLAN').toUpperCase()} PLAN ON RECORD</div>
              ) : planSent ? (
                <div className="jc-plan-yes">PLAN OPTIONS SENT</div>
              ) : planDeclined ? (
                <div className="jc-plan-yes">CUSTOMER NOT INTERESTED — THIS VISIT</div>
              ) : (
                <div className="jc-plan-none">CUSTOMER HAS NO PLAN ON RECORD</div>
              )}
              {!planExists && !planDeclined && (
                <>
                  <button className="jc-btn wide" disabled={sendingPlans} onClick={handleSendPlans}>{sendingPlans ? 'Sending…' : planSent ? 'Send Options Again' : 'Send Plan Options'}</button>
                  <button className="jc-btn wide ghost" style={{ marginTop: 8 }} onClick={handleDeclinePlans}>Customer Not Interested — Skip</button>
                  <p className="jc-muted-note" style={{ marginTop: 8 }}>Skipping lets you finish the invoice without emailing options. It applies to this visit only — you won&apos;t re-send to a customer who already said no, and the next visit will offer again.</p>
                </>
              )}
              {!planExists && planDeclined && (
                <button className="jc-btn wide ghost" onClick={handleUndoDecline}>Undo — offer options after all</button>
              )}
              {plansMsg && <p className="jc-muted-note" style={{ marginTop: 8, color: 'var(--jc-blue)' }}>{plansMsg}</p>}
            </div>
          )}
        </div>
        {/* IAQ and Checklists mount here in later builds (free-order tasks). */}

        {/* ========== WORK & BILLING — after the estimate is approved ========== */}

        </div>)}
        </div>)}
        {!isDuctVisit && !isSalesVisit && (<div className={`jc-group ${paymentGroupDone ? 'blue' : 'red'}`}>
        <GroupHead g="payment" label="Collect Payment" done={paymentGroupDone} />
        {openGroup === 'payment' && (<div className="jc-group-body">
        {/* No charge — callbacks / warranty / courtesy visits close at $0 with no invoice or payment */}
        <div className="jc-task">
          <TaskHead k="nocharge" title="No Charge for This Visit" icon={<IconReceipt />} done={noCharge} />
          {isOpen('nocharge') && (
            <div className="jc-task-body">
              {noCharge ? (
                <>
                  <p className="jc-done-line">No charge — nothing due.{job?.no_charge_reason ? ` (${job.no_charge_reason})` : ''}</p>
                  <button className="jc-btn wide ghost" style={{ marginTop: 8 }} disabled={savingNoCharge} onClick={clearNoCharge}>Undo — this visit has a charge</button>
                </>
              ) : (
                <>
                  <p className="jc-muted-note" style={{ marginBottom: 8 }}>For a callback, warranty, or courtesy visit where nothing is billed. Closes the job at $0 — no invoice or payment needed, and the billing steps below are skipped.</p>
                  <input value={noChargeReason} onChange={(e) => setNoChargeReason(e.target.value)} placeholder="Reason (e.g. Callback — corrected drain, no new work)" style={{ width: '100%', padding: 11, fontSize: 15, borderRadius: 10, border: '1px solid var(--jc-line)', marginBottom: 10 }} />
                  <button className="jc-btn wide" disabled={savingNoCharge || !noChargeReason.trim()} onClick={markNoCharge}>{savingNoCharge ? 'Saving…' : 'Mark No Charge — $0, nothing to send'}</button>
                </>
              )}
              {noChargeErr && <p className="jc-muted-note" style={{ color: 'var(--jc-red)', marginTop: 8 }}>{noChargeErr}</p>}
            </div>
          )}
        </div>

        {/* Completion (post-repair) photos — the hard gate before Invoice lands in the estimate/invoice build */}
        <div className="jc-task">
          <TaskHead k="completion_photos" title="Verify" icon={<IconCamera />} done={verifyDone}
            actions={<>
              <button className="jc-th-action" onClick={() => capturePhoto('post', 'camera')}>Take Photo</button>
              <button className="jc-th-action" onClick={() => capturePhoto('post', 'upload')}>Upload</button>
            </>} />
          {isOpen('completion_photos') && (
            <div className="jc-task-body">
              <p className="jc-muted-note" style={{ marginBottom: 8 }}>Photos that verify the work was completed. Required before the invoice can be built or payment taken — we don&apos;t bill for work we haven&apos;t verified.</p>
              <div className="jc-photo-grid">
                {postPhotos.map((p) => (
                  <div key={p.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                    <a href={photoUrls[p.id] || '#'} target="_blank" rel="noreferrer" className="jc-photo" style={{ opacity: p.share_on_doc === false ? 0.4 : 1 }}>{photoUrls[p.id] ? <img src={photoUrls[p.id]} alt={p.file_name} /> : <IconCamera />}</a>
                    <label style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: p.share_on_doc === false ? '#8A93A6' : 'var(--jc-blue, #2F5DE3)' }}>
                      <input type="checkbox" checked={p.share_on_doc !== false} onChange={() => togglePhotoShare(p)} />
                      On invoice
                    </label>
                    <button type="button" onClick={() => deletePhoto(p)} style={{ fontSize: 11, border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontWeight: confirmDelPhoto === p.id ? 700 : 400, color: confirmDelPhoto === p.id ? '#B00020' : '#8A93A6' }}>{confirmDelPhoto === p.id ? 'Tap again to delete' : 'Delete'}</button>
                  </div>
                ))}
                <div className="jc-photo-add" onClick={() => capturePhoto('post', 'camera')}>+</div>
              </div>
            </div>
          )}
        </div>

        {/* Next Visit (optional) — book the return visit or have the office call (e.g. next year's dryer vent cleaning) */}
        {!noCharge && (
          <div className="jc-task">
            <TaskHead k="next_visit" title="Next Visit" icon={<IconList />} done forceColor="blue" />
            {isOpen('next_visit') && <NextVisitTask job={job} profile={profile} isDuct={isDuct} />}
          </div>
        )}

        {/* Invoice Builder (required) — HARD-GATED: verification photos + air filters + agreement offered */}
        {!canBuildInvoice && !noCharge && <LockNote text={`Before building the invoice — ${invoiceBlockers.join('; ')}.`} />}
        <div className="jc-task">
          <TaskHead k="invoice" title="Invoice Builder" icon={<IconReceipt />} done={invoiceDone} locked={!canBuildInvoice}
            actions={canBuildInvoice ? <button className="jc-th-action" onClick={() => navigate(`/tech/invoice/${jobId}`)}>+Add</button> : null} />
          {canBuildInvoice && isOpen('invoice') && (
            <div className="jc-task-body">
              <Link to={`/tech/invoice/${jobId}`} className="jc-action-link"><IconReceipt /><span>Open Invoice Builder</span><span className="jc-chev">›</span></Link>
              {invoiceDone && <p className="jc-done-line">{invoiceItems} line item{invoiceItems === 1 ? '' : 's'} on invoice.</p>}
            </div>
          )}
        </div>

        {/* View & Send Invoice (required) */}
        <div className="jc-task">
          <TaskHead k="viewsend" title="View & Send Invoice" icon={<IconReceipt />} done={viewSendDone} />
          {isOpen('viewsend') && (
            <div className="jc-task-body">
              {noCharge ? <p className="jc-done-line">No charge for this visit — nothing to send.</p> : !invoice ? <p className="jc-muted-note">No invoice yet — start it in Invoice Builder above.</p> : (
                <>
                  <div className="jc-kv"><span>Total Due</span><strong>${invoiceTotal.toFixed(2)}</strong></div>
                  <div className="jc-kv"><span>Status</span><strong>{invoice.paid_at ? 'Paid' : 'Unpaid'}{invoice.sent_at ? ' · Sent' : ''}</strong></div>
                  {exceedsLimit && <div className="jc-exceeds">⚠ Exceeds Repair Limit (${repairLimit.toFixed(2)}) — re-authorize or adjust the invoice to complete.</div>}
                  {!verifyDone ? (
                    <p className="jc-plan-none" style={{ padding: '10px 0 2px' }}>Upload verification photos before sending or taking payment — we don&apos;t bill for work we haven&apos;t verified.</p>
                  ) : invoiceItems > 0 ? (
                    <button className="jc-btn wide" style={{ marginTop: 10 }} onClick={() => navigate(`/tech/invoice-view/${invoice.id}`)}>View &amp; Send Invoice</button>
                  ) : (
                    <p className="jc-plan-none" style={{ padding: '10px 0 2px' }}>Add at least one service or custom item in Invoice Builder before viewing or sending. (The trip charge alone doesn&apos;t count.)</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        </div>)}
        </div>)}
        {isDuctVisit && ductPaymentGroup}
        {/* Post-work Signatures removed — approval is signed at estimate approval; post-work photos verify the work. */}
        {false && (<>
        {/* Signatures (required) */}
        <div className="jc-task">
          <TaskHead k="signatures" title="Signatures" icon={<IconFile />} done={sigDone} />
          {isOpen('signatures') && (
            <div className="jc-task-body">
              {SIG_STAGES.map((s) => {
                const existing = approvals.find((a) => a.stage === s.key)
                return (
                  <div key={s.key} style={{ marginBottom: 12 }}>
                    <strong style={{ fontSize: 16 }}>{s.label}</strong>
                    {existing ? (
                      <div style={{ marginTop: 4 }}>
                        <p className="jc-muted-note">{existing.signature_url ? 'Signed' : 'Recorded'} by {existing.approved_by} · {new Date(existing.approved_at).toLocaleDateString()}</p>
                        {existing.signature_url
                          ? <ApprovalSignatureImage path={existing.signature_url} />
                          : <p className="jc-muted-note" style={{ fontStyle: 'italic' }}>No signature — {existing.reason || 'reason on file'}</p>}
                      </div>
                    ) : signingStage === s.key ? (
                      <div style={{ marginTop: 8 }}>
                        <div className="jc-field"><label>Name of signer</label><input value={approverName} onChange={(e) => setApproverName(e.target.value)} /></div>
                        <label className="jc-not-needed" style={{ marginBottom: 10 }}>
                          <input type="checkbox" checked={noSig} onChange={(e) => { setNoSig(e.target.checked); setSigData(null); setSigError('') }} />
                          No signature available
                        </label>
                        {noSig ? (
                          <div className="jc-field"><label>Reason no signature</label>
                            <select value={sigReason} onChange={(e) => setSigReason(e.target.value)}>
                              <option value="">Select a reason…</option>
                              {SIG_NO_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                            </select>
                          </div>
                        ) : (
                          <SignaturePad onChange={setSigData} />
                        )}
                        {sigError && <p style={{ color: 'var(--jc-red)', fontSize: 14, margin: '6px 0' }}>{sigError}</p>}
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <button className="jc-btn" onClick={() => submitSignature(s.key)}>{noSig ? 'Record Reason' : 'Save Signature'}</button>
                          <button className="jc-btn ghost" onClick={() => { setSigningStage(null); setApproverName(''); setSigData(null); setSigError(''); setNoSig(false); setSigReason('') }}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <div><button className="jc-btn" style={{ marginTop: 6 }} onClick={() => { setSigningStage(s.key); setApproverName(''); setNoSig(false); setSigReason('') }}>{s.label}</button></div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* ========== REFERENCE ========== */}

        </>)}
        {!isSalesVisit && (<>
        <div className="jc-group blue">
        <GroupHead label="Other Estimates" independent done={false} />
        {otherOpen && (<div className="jc-group-body">
        {/* Equipment Estimate (optional / blue) */}
        <div className="jc-task">
          <TaskHead k="equipment_estimate" title="System Estimate" icon={<IconCalculator />} done forceColor="blue" />
          {isOpen('equipment_estimate') && (
            <div className="jc-task-body">
              <Link to={`/tech/system-estimate/${jobId}`} className="jc-action-link"><IconCalculator /><span>Build Equipment (System) Estimate</span><span className="jc-chev">›</span></Link>
            </div>
          )}
        </div>

        </div>)}
        </div>
        {/* Service History (optional / blue) */}
        <div className="jc-task">
          <TaskHead k="history" title="Service History" icon={<IconList />} done forceColor="blue" />
          {isOpen('history') && (
            <div className="jc-task-body">
              {history.length === 0 ? <p className="jc-muted-note">No prior visits on record for this property.</p> : history.map((h) => {
                const d = histData[h.id]
                const open = !!histOpen[h.id]
                return (
                  <div key={h.id} className="jc-hist">
                    <button className="jc-hist-row" onClick={() => toggleHistory(h)}>
                      <span className="jc-hist-title">{h.job_number}{h.segment > 1 ? `-${h.segment}` : ''} · {h.job_type || 'Service'}</span>
                      <span className="jc-hist-date">{h.start_time ? new Date(h.start_time).toLocaleDateString() : ''}</span>
                      <span className={`jc-th-chevron ${open ? 'open' : ''}`} style={{ color: 'var(--jc-muted)' }}>›</span>
                    </button>
                    {open && (
                      <div className="jc-hist-body">
                        {d?.loading ? <p className="jc-muted-note">Loading…</p>
                          : !d?.invoice ? <p className="jc-muted-note">No invoice on file for that visit.</p>
                          : (
                            <>
                              {d.items.length === 0 ? <p className="jc-muted-note">Invoice {d.invoice.invoice_number} — no line items recorded.</p> : d.items.map((li, idx) => (
                                <div key={idx} className="jc-hist-item">
                                  <span className="jc-hist-item-desc">{li.description}</span>
                                  <span className="jc-hist-item-ext">{li.quantity} × ${Number(li.unit_price).toFixed(2)}</span>
                                </div>
                              ))}
                              <div className="jc-hist-total"><span>Total</span><strong>${Number(d.invoice.amount_due ?? d.invoice.job_total ?? 0).toFixed(2)}</strong></div>
                            </>
                          )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Private Notes (optional / blue) */}
        <div className="jc-task">
          <TaskHead k="notes" title="Private Notes" icon={<IconLock />} done forceColor="blue" />
          {isOpen('notes') && (
            <div className="jc-task-body">
              <textarea className="jc-notes" placeholder="Internal notes — not visible to customer" value={notes} onChange={(e) => { setNotes(e.target.value); setNotesSaved(false) }} onBlur={saveNotes} />
              {!notesSaved && <div className="jc-muted-note" style={{ marginTop: 4 }}>Unsaved — saves when you tap away</div>}
            </div>
          )}
        </div>
        </>)}
        </div>{/* /jc-sections */}

        {/* Google Reviews (optional, colorful link) */}
        <button className="jc-google" onClick={sendGoogleReview}>
          <span>GOOGLE REVIEWS</span>
          <span className="stars">★★★★★</span>
        </button>
        {googleMsg && <p className="jc-muted-note" style={{ textAlign: 'center', marginTop: 8 }}>{googleMsg}</p>}

        {/* Customer Portal — show the phone screen for the customer to scan */}
        <div style={{ marginTop: 12, textAlign: 'center', border: '1px solid var(--jc-line, #E2E8F0)', borderRadius: 14, padding: '14px 12px', background: 'var(--jc-card, #fff)' }}>
          <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--jc-ink, #0B3041)' }}>Customer Portal</div>
          <div style={{ fontSize: 12.5, color: 'var(--jc-mist, #64748B)', margin: '2px 0 10px' }}>Have the customer scan to open their account</div>
          <img src={PORTAL_QR_URI} alt="Scan to open portal.journey-hvac.app" width="160" height="160" style={{ width: 160, height: 160, display: 'block', margin: '0 auto', borderRadius: 8 }} />
          <a href="https://portal.journey-hvac.app" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 8, fontSize: 12.5, color: 'var(--jc-blue, #1B5FA8)', textDecoration: 'none', fontWeight: 600 }}>portal.journey-hvac.app</a>
        </div>
        <FieldSuggestionCard profile={profile} jobId={job?.id} />
      </div>

      {/* Stop My Time — incomplete reason */}
      {showStopModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1500 }} onClick={() => !savingStop && setShowStopModal(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', width: '100%', maxWidth: 520, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, paddingBottom: 32 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 21 }}>Stopping with items still red</h3>
            <p className="jc-muted-note" style={{ marginBottom: 14 }}>This job will be sent to the office as <strong style={{ color: 'var(--jc-red)' }}>Incomplete</strong>. Pick the reason.</p>
            {redItems.length > 0 && (
              <div style={{ background: '#EEF4FF', border: '1px solid #C7D7F5', borderRadius: 12, padding: '10px 12px', marginBottom: 14 }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: '#163E64', marginBottom: 4 }}>🎓 Quincy: still red on this job</div>
                <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: 14.5, lineHeight: 1.4 }}>{redItems.map((r) => <li key={r}>{r}</li>)}</ul>
                <div style={{ fontSize: 13.5, color: 'var(--jc-mist, #64748B)', marginBottom: 8 }}>If you're not sure how to finish one, I can walk you through just these, quickly. Your job stays open until you come back and stop it.</div>
                <button className="jc-btn ghost" disabled={savingStop} style={{ width: '100%' }}
                  onClick={() => { setShowStopModal(false); navigate('/tech/apollo', { state: { ask: `I'm about to stop this job with these still red: ${redItems.join('; ')}. Coach me on just those, briefly, one at a time, so I can finish them now.${job?.job_type ? ` (It's a ${job.job_type} job.)` : ''}` } }) }}>
                  Coach me on these
                </button>
              </div>
            )}
            <select value={incompleteReason} onChange={(e) => setIncompleteReason(e.target.value)} style={{ width: '100%', padding: 12, fontSize: 18, borderRadius: 10, border: '1px solid var(--jc-line)', marginBottom: 12 }}>
              <option value="">Select a reason…</option>
              {INCOMPLETE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            {incompleteReason === 'Other' && (
              <textarea value={incompleteNote} onChange={(e) => setIncompleteNote(e.target.value)} rows={2} placeholder="What happened? (required for Other)" style={{ width: '100%', padding: 12, fontSize: 16, borderRadius: 10, border: '1px solid var(--jc-line)', marginBottom: 12, boxSizing: 'border-box' }} />
            )}
            {stopError && <p style={{ color: 'var(--jc-red)', fontSize: 15, marginBottom: 10 }}>{stopError}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="jc-btn ghost" disabled={savingStop} onClick={() => setShowStopModal(false)}>Cancel</button>
              <button className="jc-btn red wide" disabled={savingStop || !incompleteReason || (incompleteReason === 'Other' && !incompleteNote.trim())} onClick={() => finishJob('incomplete', incompleteReason)}>{savingStop ? 'Saving…' : 'Stop — Mark Incomplete'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Customer asked for a call — must be logged before On My Way / Start My Time */}
      {callGate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 1500 }} onClick={() => !callSaving && setCallGate(null)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', width: '100%', maxWidth: 520, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, paddingBottom: 32 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 21 }}>📞 Call the customer first</h3>
            <p className="jc-muted-note" style={{ marginBottom: 14 }}>
              {job?.customers?.display_name || 'The customer'} asked for a phone call from the technician. Call them before you go.
            </p>
            {callBackShown
              ? <a href={`tel:${callBackDigits}`} className="jc-btn wide" style={{ display: 'block', textAlign: 'center', textDecoration: 'none', marginBottom: 14, fontSize: 19 }}>Call {callBackShown}</a>
              : <p style={{ color: 'var(--jc-red)', fontSize: 15, marginBottom: 14 }}>No phone number on file — check the job notes or ask the office.</p>}
            <p style={{ fontSize: 15, fontWeight: 600, margin: '0 0 8px' }}>After the call:</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button className="jc-btn wide" disabled={callSaving} onClick={() => logCustomerCall('reached')}>I talked to them — continue</button>
              <button className="jc-btn ghost wide" disabled={callSaving} onClick={() => logCustomerCall('voicemail')}>No answer — left a message — continue</button>
              <button className="jc-btn ghost wide" disabled={callSaving} onClick={() => logCustomerCall('not_needed')}>Talked to them — visit not needed</button>
              <button className="jc-btn ghost" disabled={callSaving} onClick={() => setCallGate(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {lockHint && <div className="jc-lock-hint">Tap STOP MY TIME before leaving this job.</div>}
    {filterModal && job?.property_id && (
      <FilterOrderModal propertyId={job.property_id} customerName={job.customers?.display_name} onClose={() => setFilterModal(false)} />
    )}
    <QuincyDock profile={profile} context={job ? { label: 'Job ' + (job.job_number || ''), jobId: job.id, jobNumber: job.job_number, status: job.status, jobType: job.job_type, customer: job.customers?.display_name } : null} />
    </div>
  )
}
