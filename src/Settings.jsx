import EmailSenderSetting from './EmailSenderSetting'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SETTINGS_SECTIONS, isSettingsAdmin } from './utils/settingsMap'
import { LANDING_OPTIONS } from './utils/landing'
import { useNavStyle, setNavStyle } from './GlassNav'
import { supabase } from './utils/supabase'
import QuickBooksSettings from './QuickBooksSettings'
import OrgPicker from './OrgPicker'
import EmployeePayRates from './EmployeePayRates'
import BusinessHours from './BusinessHours'
import BookingRules from './BookingRules'
import ServiceRequestSettings from './ServiceRequestSettings'
import TaskSettings from './TaskSettings'
import AgentSettings from './AgentSettings'
import TextingSettings from './TextingSettings'
import TextAssistantSettings from './TextAssistantSettings'
import PayMethodSettings from './PayMethodSettings'
import TimeOffSettings from './TimeOffSettings'
import { JourneyBillingPanel } from './JourneyBilling'
import { Capacitor } from '@capacitor/core'
const IN_STORE_APP = (() => { try { return Capacitor.isNativePlatform() } catch { return false } })()
import { HiringQuestionsSettings } from './modules/rewards-hvac/HiringPanels'
import CallHandlingPrefs from './CallHandlingPrefs'
import PayrollSettings from './PayrollSettings'
import CollectionsSettings from './CollectionsSettings'
import DistributorPicker from './DistributorPicker'
import WarrantySettings from './WarrantySettings'
import { browserTz, setActiveOrgTz, tzShortLabel } from './utils/tz'
import { viewingOrg } from './utils/viewingOrg'

// The zones an HVAC contractor in the US is realistically in. IANA names carry
// their own DST rules, so picking the region is all the office ever has to do.
const US_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (New York)' },
  { value: 'America/Chicago', label: 'Central Time (Chicago)' },
  { value: 'America/Denver', label: 'Mountain Time (Denver)' },
  { value: 'America/Phoenix', label: 'Arizona (no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
  { value: 'America/Anchorage', label: 'Alaska Time' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time' },
]

export default function Settings({ profile }) {
  const [orgs, setOrgs] = useState([])
  const [selectedOrg, setSelectedOrg] = useState(() => profile.org_id || viewingOrg())
  const [jobTypes, setJobTypes] = useState([])
  const [checklists, setChecklists] = useState([])
  const [loading, setLoading] = useState(true)
  const [newType, setNewType] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [landing, setLanding] = useState(profile.default_landing || '')
  const [savingLanding, setSavingLanding] = useState(false)
  const [landingSaved, setLandingSaved] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')

  const [businessStart, setBusinessStart] = useState('08:00')
  const [businessEnd, setBusinessEnd] = useState('19:00')
  const [savingHours, setSavingHours] = useState(false)
  const [hoursSaved, setHoursSaved] = useState(false)

  const [timezone, setTimezone] = useState('America/New_York')
  const [savingTz, setSavingTz] = useState(false)
  const [tzSaved, setTzSaved] = useState(false)

  const [taxableByDefault, setTaxableByDefault] = useState(false)
  const [discountSelfApprove, setDiscountSelfApprove] = useState(true)
  const [trackPermits, setTrackPermits] = useState(false)
  const [salesTaxRate, setSalesTaxRate] = useState('0')
  const [savingTax, setSavingTax] = useState(false)
  const [taxSaved, setTaxSaved] = useState(false)

 const [logoUrl, setLogoUrl] = useState('')
  const [appIconUrl, setAppIconUrl] = useState('')
  const [uploadingIcon, setUploadingIcon] = useState(false)
  const [iconError, setIconError] = useState('')
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoError, setLogoError] = useState('')
  const [brandPrimary, setBrandPrimary] = useState('#2F5DE3')
  const [brandAccent, setBrandAccent] = useState('#B8720A')
  const [savingBrand, setSavingBrand] = useState(false)
  const [brandSaved, setBrandSaved] = useState(false)

  const [stripeAccountId, setStripeAccountId] = useState(null)
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false)
  const [connectingStripe, setConnectingStripe] = useState(false)
  const [checkingStripe, setCheckingStripe] = useState(false)
  const [stripeError, setStripeError] = useState('')

  const [bizStreet, setBizStreet] = useState('')
  const [bizCity, setBizCity] = useState('')
  const [bizState, setBizState] = useState('')
  const [bizZip, setBizZip] = useState('')
  const [bizPhone, setBizPhone] = useState('')
  const [dbaName, setDbaName] = useState('')
  const [legalName, setLegalName] = useState('')
  const [callbackPhone, setCallbackPhone] = useState('')
  const [bizEmail, setBizEmail] = useState('')
  const [bizWebsite, setBizWebsite] = useState('')
  const [googleReviewUrl, setGoogleReviewUrl] = useState('')
  const [licenseNumber, setLicenseNumber] = useState('')
  const [qualifierName, setQualifierName] = useState('')
  const [paymentTermsDays, setPaymentTermsDays] = useState('0')
  const [savingBiz, setSavingBiz] = useState(false)
  const [bizSaved, setBizSaved] = useState(false)

  const isSuperAdmin = profile.role === 'super_admin'
  const isAdmin = isSettingsAdmin(profile)
  // Extended Warranties stays hidden from subscribers until Journey opens a warranty company to them.
  const [warrantiesOpen, setWarrantiesOpen] = useState(isSuperAdmin)
  useEffect(() => {
    if (isSuperAdmin) return
    supabase.from('warranty_administrators').select('id', { count: 'exact', head: true }).eq('available_to_subscribers', true)
      .then(({ count }) => setWarrantiesOpen((count || 0) > 0))
  }, [])

  // Arriving from a page's ⚙ button: ?section=<key>&from=<path>&fromLabel=<name>
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const sectionParam = params.get('section')
  const fromPath = (params.get('from') || '').startsWith('/') ? params.get('from') : ''
  const fromLabel = params.get('fromLabel') || ''
  const [highlight, setHighlight] = useState(null)
  function jumpTo(key) {
    const el = document.getElementById('settings-' + key)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setHighlight(key)
    setTimeout(() => setHighlight((h) => (h === key ? null : h)), 2200)
  }
  useEffect(() => {
    if (!sectionParam) return
    const t = setTimeout(() => jumpTo(sectionParam), 250)
    return () => clearTimeout(t)
  }, [sectionParam])

  useEffect(() => {
    if (isSuperAdmin) {
      supabase.from('organizations').select('id, name').order('name').then(({ data }) => {
        setOrgs(data || [])
        if (!selectedOrg && data && data.length > 0) setSelectedOrg(data[0].id)
      })
    }
  }, [])

  async function loadJobTypes(orgId) {
    if (!orgId) return
    setLoading(true)
    const { data } = await supabase
      .from('job_types')
      .select('id, name, sort_order, is_active, checklist_id, middle_gate, show_service_estimate, estimate_format, default_pricebook, project_mode, invoice_behavior, customer_facing')
      .eq('org_id', orgId)
      .order('sort_order')
    setJobTypes(data || [])
    const { data: cls } = await supabase.from('checklists').select('id, name').eq('org_id', orgId).eq('is_active', true).order('name')
    setChecklists(cls || [])
    setLoading(false)
  }

  async function loadBusinessHours(orgId) {
    if (!orgId) return
    const { data } = await supabase
      .from('organizations')
    .select('name, dba_name, business_hours_start, business_hours_end, timezone, services_taxable_by_default, discount_self_approve, track_permits, sales_tax_rate, business_street, business_city, business_state, business_zip, business_phone, callback_phone, business_email, business_website, google_review_url, license_number, qualifier_name, payment_terms_days, logo_url, app_icon_url, brand_primary_color, brand_accent_color, stripe_account_id, stripe_charges_enabled')
      .eq('id', orgId)
      .single()
    if (data) {
      setBusinessStart(data.business_hours_start.slice(0, 5))
      setBusinessEnd(data.business_hours_end.slice(0, 5))
      setTimezone(data.timezone || browserTz())
      setTaxableByDefault(data.services_taxable_by_default)
      setDiscountSelfApprove(data.discount_self_approve !== false)
      setTrackPermits(!!data.track_permits)
      setSalesTaxRate(String(data.sales_tax_rate))
      setBizStreet(data.business_street || '')
      setBizCity(data.business_city || '')
      setBizState(data.business_state || '')
      setBizZip(data.business_zip || '')
      setBizPhone(data.business_phone || '')
      setDbaName(data.dba_name || '')
      setLegalName(data.name || '')
      setCallbackPhone(data.callback_phone || '')
      setBizEmail(data.business_email || '')
      setBizWebsite(data.business_website || '')
      setGoogleReviewUrl(data.google_review_url || '')
      setLicenseNumber(data.license_number || '')
      setQualifierName(data.qualifier_name || '')
      setPaymentTermsDays(String(data.payment_terms_days))
     setLogoUrl(data.logo_url || '')
    setAppIconUrl(data.app_icon_url || '')
    setBrandPrimary(data.brand_primary_color || '#2F5DE3')
      setBrandAccent(data.brand_accent_color || '#B8720A')
      setStripeAccountId(data.stripe_account_id)
      setStripeChargesEnabled(data.stripe_charges_enabled)
    }
  }

 async function handleConnectStripe() {
    setConnectingStripe(true)
    setStripeError('')
    const { data, error } = await supabase.functions.invoke('stripe-connect-onboarding', { body: { orgId: selectedOrg } })
    setConnectingStripe(false)
    if (error) {
      let detail = error.message
      if (error.context) {
        try {
          const body = await error.context.json()
          if (body?.error) detail = body.error
        } catch {
          // couldn't parse body, fall back to generic message
        }
      }
      setStripeError(detail)
    } else if (data?.error) {
      setStripeError(data.error)
    } else if (data?.url) {
      window.location.href = data.url
    }
  }

  async function saveBrandColors(e) {
    e.preventDefault()
    setSavingBrand(true)
    setBrandSaved(false)
    await supabase
      .from('organizations')
      .update({ brand_primary_color: brandPrimary, brand_accent_color: brandAccent })
      .eq('id', selectedOrg)
    setSavingBrand(false)
    setBrandSaved(true)
  }
  async function handleLogoUpload(e) {
    const file = e.target.files[0]
    if (!file || !selectedOrg) return
    setLogoError('')
    setUploadingLogo(true)

    const ext = file.name.split('.').pop()
    const path = selectedOrg + '/logo.' + ext

    const uploadResult = await supabase.storage.from('org-logos').upload(path, file, { upsert: true })
    if (uploadResult.error) {
      setLogoError(uploadResult.error.message)
      setUploadingLogo(false)
      return
    }

    const publicUrlResult = supabase.storage.from('org-logos').getPublicUrl(path)
    const newUrl = publicUrlResult.data.publicUrl + '?t=' + Date.now()

    await supabase.from('organizations').update({ logo_url: newUrl }).eq('id', selectedOrg)
    setLogoUrl(newUrl)
    setUploadingLogo(false)
    e.target.value = ''
  }

  async function handleAppIconUpload(e) {
    const file = e.target.files[0]
    if (!file || !selectedOrg) return
    setIconError(''); setUploadingIcon(true)
    const ext = file.name.split('.').pop()
    const path = selectedOrg + '/app-icon.' + ext
    const up = await supabase.storage.from('org-logos').upload(path, file, { upsert: true })
    if (up.error) { setIconError(up.error.message); setUploadingIcon(false); return }
    const newUrl = supabase.storage.from('org-logos').getPublicUrl(path).data.publicUrl + '?t=' + Date.now()
    await supabase.from('organizations').update({ app_icon_url: newUrl }).eq('id', selectedOrg)
    setAppIconUrl(newUrl)
    setUploadingIcon(false)
    e.target.value = ''
  }

  async function saveBusinessInfo(e) {
    e.preventDefault()
    setSavingBiz(true)
    setBizSaved(false)
    await supabase
      .from('organizations')
      .update({
        business_street: bizStreet.trim() || null,
        business_city: bizCity.trim() || null,
        business_state: bizState.trim() || null,
        business_zip: bizZip.trim() || null,
        business_phone: bizPhone.trim() || null,
        dba_name: dbaName.trim() || null,
        callback_phone: callbackPhone.trim() || null,
        business_email: bizEmail.trim() || null,
        business_website: bizWebsite.trim() || null,
        google_review_url: googleReviewUrl.trim() || null,
        license_number: licenseNumber.trim() || null,
        qualifier_name: qualifierName.trim() || null,
        payment_terms_days: parseInt(paymentTermsDays) || 0,
      })
      .eq('id', selectedOrg)
    setSavingBiz(false)
    setBizSaved(true)
  }

  async function saveTaxSettings(e) {
    e.preventDefault()
    setSavingTax(true)
    setTaxSaved(false)
    await supabase
      .from('organizations')
      .update({ services_taxable_by_default: taxableByDefault, sales_tax_rate: parseFloat(salesTaxRate) || 0 })
      .eq('id', selectedOrg)
    setSavingTax(false)
    setTaxSaved(true)
  }

  useEffect(() => {
    loadJobTypes(selectedOrg)
    loadBusinessHours(selectedOrg)
  }, [selectedOrg])

  useEffect(() => {
    if (!window.location.search.includes('stripe_return')) return
    setCheckingStripe(true)
  supabase.functions.invoke('stripe-check-status', { body: { orgId: selectedOrg } }).then(({ data, error }) => {
      setCheckingStripe(false)
      if (!error && data) {
        setStripeChargesEnabled(data.chargesEnabled)
      }
      window.history.replaceState({}, '', window.location.pathname)
    })
  }, [])

  async function saveBusinessHours(e) {
    e.preventDefault()
    setSavingHours(true)
    setHoursSaved(false)
    await supabase
      .from('organizations')
      .update({ business_hours_start: businessStart, business_hours_end: businessEnd })
      .eq('id', selectedOrg)
    setSavingHours(false)
    setHoursSaved(true)
  }

  async function saveLanding() {
    setSavingLanding(true); setLandingSaved(false)
    await supabase.from('users').update({ default_landing: landing || null }).eq('id', profile.id)
    setSavingLanding(false); setLandingSaved(true); setTimeout(() => setLandingSaved(false), 2500)
  }

  async function saveTimezone(e) {
    e.preventDefault()
    setSavingTz(true)
    setTzSaved(false)
    await supabase.from('organizations').update({ timezone }).eq('id', selectedOrg)
    // Apply immediately so times across the app reflect the new zone without a reload.
    if (selectedOrg === profile.org_id || isSuperAdmin) setActiveOrgTz(timezone)
    setSavingTz(false)
    setTzSaved(true)
  }
  async function handleAdd(e) {
    e.preventDefault()
    setError('')
    if (!newType.trim()) return

    setSaving(true)
    const nextSort = jobTypes.length > 0 ? Math.max(...jobTypes.map((t) => t.sort_order)) + 1 : 1
    const { error } = await supabase.from('job_types').insert({
      org_id: selectedOrg,
      name: newType.trim(),
      sort_order: nextSort,
    })
    setSaving(false)

    if (error) {
      setError(error.message)
    } else {
      setNewType('')
      loadJobTypes(selectedOrg)
    }
  }

  async function toggleActive(id, current) {
    await supabase.from('job_types').update({ is_active: !current }).eq('id', id)
    loadJobTypes(selectedOrg)
  }
  async function setTypeChecklist(id, checklistId) {
    await supabase.from('job_types').update({ checklist_id: checklistId || null }).eq('id', id)
    setJobTypes((ts) => ts.map((t) => (t.id === id ? { ...t, checklist_id: checklistId || null } : t)))
  }
  async function patchType(id, patch) {
    setJobTypes((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    await supabase.from('job_types').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  }
  const MIDDLE_OPTS = [['diagnosis', 'Diagnosis'], ['checklist', 'Checklist'], ['none', 'None']]
  const FORMAT_OPTS = [['service_repair', 'Service/Repair'], ['commercial', 'Commercial (PO/net-30)'], ['systems', 'Systems'], ['new_construction', 'New Construction'], ['ductwork', 'Ductwork'], ['duct_cleaning_iaq', 'Duct Cleaning/IAQ'], ['time_materials', 'Time & Materials'], ['retail', 'Retail'], ['warranty', 'Warranty'], ['none', 'None']]
  const PRICEBOOK_OPTS = [['residential_flat_rate', 'Residential Flat Rate'], ['commercial_flat_rate', 'Commercial Flat Rate'], ['residential_systems', 'Residential Systems'], ['time_materials', 'Time & Materials'], ['filter', 'Filter Pricebook'], ['none', '— None —']]
  const PROJECT_OPTS = [['no', 'No'], ['optional', 'Optional'], ['yes', 'Yes'], ['segment', 'Segment']]
  const INVOICE_OPTS = [['standard', 'Standard'], ['on_approval', 'On approval'], ['from_estimate', 'From estimate'], ['from_systems_estimate', 'From Systems estimate'], ['via_project', 'Via project'], ['product_sale', 'Product sale'], ['payroll', 'Payroll only'], ['warranty_zero', 'Warranty ($0)'], ['none', 'None']]
  const CUSTFACING_OPTS = [['true', 'Yes'], ['false', 'No']]
  const cfgSel = (t, field, opts) => (
    <select value={String(t[field] ?? '')} onChange={(e) => patchType(t.id, { [field]: field === 'customer_facing' ? e.target.value === 'true' : e.target.value })} style={{ maxWidth: '100%', fontSize: 12 }}>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )

  function startEdit(t) {
    setEditingId(t.id)
    setEditName(t.name)
  }

  async function saveEdit(id) {
    if (!editName.trim()) return
    await supabase.from('job_types').update({ name: editName.trim() }).eq('id', id)
    setEditingId(null)
    loadJobTypes(selectedOrg)
  }

  // Display order: active types first (A→Z), then OFF types at the bottom (A→Z).
  const sortedJobTypes = [...jobTypes].sort((a, b) => {
    const aOn = a.is_active !== false, bOn = b.is_active !== false
    if (aOn !== bOn) return aOn ? -1 : 1
    return (a.name || '').localeCompare(b.name || '')
  })

  return (
    <div>
      <h2 className="page-title">Settings</h2>

      {fromPath && (
        <div style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg, #F4F6F9)', padding: '6px 0 10px', marginBottom: 6 }}>
          <button className="auth-button" style={{ width: 'auto', padding: '8px 16px', margin: 0 }} onClick={() => navigate(fromPath)}>← Back to {fromLabel || 'previous page'}</button>
        </div>
      )}

      {isSuperAdmin && (
        <div style={{ marginBottom: 20 }}>
          <label style={{ display: 'block', fontSize: 13, color: 'var(--mist)', marginBottom: 6 }}>Viewing organization</label>
          <OrgPicker orgs={orgs} value={selectedOrg} onChange={setSelectedOrg} />
        </div>
      )}

      <div className="settings-layout" style={{ display: 'grid', gridTemplateColumns: '210px minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
        <nav aria-label="Settings sections" style={{ position: 'sticky', top: fromPath ? 56 : 8, display: 'flex', flexDirection: 'column', gap: 2, background: '#fff', border: '1px solid var(--border)', borderRadius: 12, padding: 8 }}>
          {SETTINGS_SECTIONS.filter((s) => s.key !== 'warranties' || warrantiesOpen).map((s) => (
            <button key={s.key} onClick={() => jumpTo(s.key)} style={{
              textAlign: 'left', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, fontWeight: 700,
              padding: '8px 10px', borderRadius: 8,
              background: highlight === s.key ? 'rgba(33,95,154,0.10)' : 'transparent',
              color: s.admin && !isAdmin ? '#9AA6B2' : '#1F2A37',
            }}>
              {s.label}{s.admin && !isAdmin ? ' 🔒' : ''}
            </button>
          ))}
        </nav>

        <div style={{ minWidth: 0 }}>
      <SettingsSection id="me" isAdmin={isAdmin} highlight={highlight}>
      <div className="section-card" style={{ padding: 16, marginBottom: 24, maxWidth: 560 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>Your starting page</h3>
        <p style={{ color: 'var(--mist)', fontSize: 13.5, margin: '0 0 12px' }}>Where the app opens for you when you sign in. This applies only to you — everyone can pick their own.</p>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={landing} onChange={(e) => setLanding(e.target.value)} style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 260 }}>
            {LANDING_OPTIONS.filter((o) => !o.superOnly || profile?.role === 'super_admin').map((o) => <option key={o.path} value={o.path}>{o.label}</option>)}
          </select>
          <button className="auth-button" style={{ width: 'auto', padding: '8px 18px', margin: 0 }} disabled={savingLanding} onClick={saveLanding}>{savingLanding ? 'Saving…' : 'Save'}</button>
          {landingSaved && <span style={{ fontSize: 12, color: '#1a7f37', fontWeight: 700 }}>Saved ✓</span>}
        </div>
      </div>

      <NavPreviewCard />

      <h3 style={{ fontSize: 16, margin: '20px 0 8px' }}>When a call comes in for me</h3>
      <CallHandlingPrefs profile={profile} orgId={selectedOrg} />
      </SettingsSection>

      <SettingsSection id="company" isAdmin={isAdmin} highlight={highlight}>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Logo</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 16 }}>
        Shown on your invoices. PNG or JPG works best.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        {logoUrl && (
          <img src={logoUrl} alt="Logo" style={{ height: 60, background: 'white', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} />
        )}
        <div>
          <input type="file" accept="image/*" onChange={handleLogoUpload} disabled={uploadingLogo || !selectedOrg} />
          {uploadingLogo && <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 4 }}>Uploading…</p>}
          {logoError && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 4 }}>{logoError}</p>}
        </div>
      </div>

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>App Icon</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 16 }}>
        The icon customers see when they install your portal on their phone. Use a <strong>square PNG, 512&times;512</strong> for the crispest result. Falls back to your logo if not set.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        {appIconUrl && (
          <img src={appIconUrl} alt="App icon" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 14, border: '1px solid var(--border)' }} />
        )}
        <div>
          <input type="file" accept="image/*" onChange={handleAppIconUpload} disabled={uploadingIcon || !selectedOrg} />
          {uploadingIcon && <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 4 }}>Uploading…</p>}
          {iconError && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 4 }}>{iconError}</p>}
        </div>
      </div>

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Brand colors</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 16 }}>
        Used on your invoices.
      </p>
      <form onSubmit={saveBrandColors} style={{ display: 'flex', gap: 16, alignItems: 'flex-end', marginBottom: 28 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="brandPrimary">Primary</label>
          <input id="brandPrimary" type="color" value={brandPrimary} onChange={(e) => setBrandPrimary(e.target.value)} style={{ width: 60, height: 38, padding: 2 }} />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="brandAccent">Accent</label>
          <input id="brandAccent" type="color" value={brandAccent} onChange={(e) => setBrandAccent(e.target.value)} style={{ width: 60, height: 38, padding: 2 }} />
        </div>
        <button className="auth-button" type="submit" disabled={savingBrand} style={{ width: 'auto', padding: '10px 20px' }}>
          {savingBrand ? 'Saving…' : 'Save'}
        </button>
        {brandSaved && <span style={{ color: '#4CD97B', fontSize: 14 }}>Saved</span>}
      </form>

      <EmailSenderSetting orgId={selectedOrg} canEdit={profile.role === 'org_admin' || profile.role === 'super_admin'} superAdmin={profile.role === 'super_admin'} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Business contact info</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 20 }}>
        This appears on your invoices — separate from your customer's info.
      </p>
      <form className="inline-form" onSubmit={saveBusinessInfo} style={{ marginBottom: 28, flexWrap: 'wrap' }}>
        <div className="field" style={{ flexBasis: '100%' }}>
          <label htmlFor="dbaName">Name customers see (DBA)</label>
          <input id="dbaName" type="text" value={dbaName} onChange={(e) => setDbaName(e.target.value)} placeholder={legalName} style={{ maxWidth: 360 }} />
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 4 }}>
            Used on customer texts, emails and booking confirmations. Leave blank to use your legal name{legalName ? <> (<b>{legalName}</b>)</> : ''}.
          </div>
        </div>
        <div className="field">
          <label htmlFor="bizStreet">Street</label>
          <input id="bizStreet" type="text" value={bizStreet} onChange={(e) => setBizStreet(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="bizCity">City</label>
          <input id="bizCity" type="text" value={bizCity} onChange={(e) => setBizCity(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="bizState">State</label>
          <input id="bizState" type="text" value={bizState} onChange={(e) => setBizState(e.target.value)} style={{ width: 70 }} />
        </div>
        <div className="field">
          <label htmlFor="bizZip">Zip</label>
          <input id="bizZip" type="text" value={bizZip} onChange={(e) => setBizZip(e.target.value)} style={{ width: 90 }} />
        </div>
        <div className="field">
          <label htmlFor="bizPhone">Phone</label>
          <input id="bizPhone" type="tel" value={bizPhone} onChange={(e) => setBizPhone(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="callbackPhone">Estimate callback number <span style={{ fontWeight: 400, color: '#8A93A6' }}>— optional; shown to customers who tap &ldquo;Call Me First&rdquo; (defaults to Phone above)</span></label>
          <input id="callbackPhone" type="tel" value={callbackPhone} onChange={(e) => setCallbackPhone(e.target.value)} placeholder={bizPhone || ''} />
        </div>
        <div className="field">
          <label htmlFor="bizEmail">Email</label>
          <input id="bizEmail" type="email" value={bizEmail} onChange={(e) => setBizEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="bizWebsite">Website</label>
          <input id="bizWebsite" type="text" value={bizWebsite} onChange={(e) => setBizWebsite(e.target.value)} placeholder="www.example.com" />
        </div>
        <div className="field">
          <label htmlFor="googleReviewUrl">Google review link</label>
          <input id="googleReviewUrl" type="text" value={googleReviewUrl} onChange={(e) => setGoogleReviewUrl(e.target.value)} placeholder="https://g.page/r/…/review" />
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>Used when a tech sends a customer a review request. Find it in your Google Business Profile under “Ask for reviews”.</span>
        </div>
        <div className="field">
          <label htmlFor="licenseNumber">License #</label>
          <input id="licenseNumber" type="text" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="qualifierName">License holder (qualifier)</label>
          <input id="qualifierName" type="text" value={qualifierName} onChange={(e) => setQualifierName(e.target.value)} />
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>The person the license is issued to. Printed as the contractor on permit applications.</span>
        </div>
        <div className="field">
          <label htmlFor="paymentTerms">Payment terms (days)</label>
          <input id="paymentTerms" type="number" value={paymentTermsDays} onChange={(e) => setPaymentTermsDays(e.target.value)} style={{ width: 90 }} />
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>0 = due upon receipt</span>
        </div>
        <button className="auth-button" type="submit" disabled={savingBiz}>
          {savingBiz ? 'Saving…' : 'Save'}
        </button>
        {bizSaved && <span style={{ color: '#4CD97B', fontSize: 14 }}>Saved</span>}
      </form>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Time zone</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 20 }}>
        Your company's operating time zone. All job and task times are shown and entered
        in this zone for everyone — including office staff viewing from elsewhere — so the
        schedule always reads in local business time. Daylight saving is handled automatically.
      </p>
      <form className="inline-form" onSubmit={saveTimezone} style={{ marginBottom: 28 }}>
        <div className="field">
          <label htmlFor="timezone">Time zone</label>
          <select id="timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
            {US_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            {!US_TIMEZONES.some((z) => z.value === timezone) && (
              <option value={timezone}>{timezone}</option>
            )}
          </select>
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>This device is in {tzShortLabel(browserTz())}</span>
        </div>
        <button className="auth-button" type="submit" disabled={savingTz}>
          {savingTz ? 'Saving…' : 'Save'}
        </button>
        {tzSaved && <span style={{ color: '#4CD97B', fontSize: 14 }}>Saved</span>}
      </form>
      <TextingSettings orgId={selectedOrg} isSuperAdmin={isSuperAdmin} />
      </SettingsSection>

      <SettingsSection id="agents" isAdmin={isAdmin} highlight={highlight}>
      <TextAssistantSettings orgId={selectedOrg} />
      <AgentSettings orgId={selectedOrg} />
      </SettingsSection>

      <SettingsSection id="work" isAdmin={isAdmin} highlight={highlight}>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Tasks</h3>
      <TaskSettings orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Sales tax</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 20 }}>
        What's taxable — labor, parts, or retail items like filters — varies by state. Set the
        rate and defaults that match the rules you operate under.
      </p>
      <form className="inline-form" onSubmit={saveTaxSettings} style={{ marginBottom: 28 }}>
        <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 0 }}>
          <label style={{ marginBottom: 0, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={taxableByDefault}
              onChange={(e) => setTaxableByDefault(e.target.checked)}
              style={{ marginRight: 6 }}
            />
            New pricebook items are taxable by default
          </label>
        </div>
        <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 0 }}>
          <label style={{ marginBottom: 0, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={discountSelfApprove}
              onChange={(e) => { setDiscountSelfApprove(e.target.checked); supabase.from('organizations').update({ discount_self_approve: e.target.checked }).eq('id', selectedOrg) }}
              style={{ marginRight: 6 }}
            />
            Supervisors may approve their own discount requests
          </label>
        </div>
        <div className="field">
          <label htmlFor="taxRate">Sales tax rate (%)</label>
          <input id="taxRate" type="number" step="0.001" value={salesTaxRate} onChange={(e) => setSalesTaxRate(e.target.value)} style={{ width: 100 }} />
        </div>
        <button className="auth-button" type="submit" disabled={savingTax}>
          {savingTax ? 'Saving…' : 'Save'}
        </button>
        {taxSaved && <span style={{ color: '#4CD97B', fontSize: 14 }}>Saved</span>}
      </form>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Job types</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 20 }}>
        These show up in the Type dropdown when creating a job, and drive each type's estimate format,
        default pricebook, and billing behavior (the routing matrix). Add a Commercial type and set its
        pricebook to Commercial Flat Rate. Turn one off instead of deleting it if past jobs still reference it.
      </p>

      <form className="inline-form" onSubmit={handleAdd} style={{ marginBottom: 28 }}>
        <div className="field">
          <label htmlFor="newType">Add a job type</label>
          <input
            id="newType"
            type="text"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            placeholder="e.g. New Construction"
            required
          />
        </div>
        <button className="auth-button" type="submit" disabled={saving}>
          {saving ? 'Adding…' : 'Add'}
        </button>
      </form>

      {error && <div className="auth-error">{error}</div>}

      {loading ? (
        <p style={{ color: 'var(--mist)' }}>Loading…</p>
      ) : (
        <div className="frozen-scroll">
        <div className="grid-table" style={{ gridTemplateColumns: '1.3fr 1fr 1.3fr 1.4fr 0.9fr 1.3fr 0.7fr 1.3fr 0.8fr 1.1fr', minWidth: 1320 }}>
          <div className="grid-cell grid-head">Name</div>
          <div className="grid-cell grid-head">Diagnosis</div>
          <div className="grid-cell grid-head">Estimate Format</div>
          <div className="grid-cell grid-head">Pricebook</div>
          <div className="grid-cell grid-head">Project</div>
          <div className="grid-cell grid-head">Invoice</div>
          <div className="grid-cell grid-head">Cust?</div>
          <div className="grid-cell grid-head">Checklist</div>
          <div className="grid-cell grid-head">Status</div>
          <div className="grid-cell grid-head"></div>

          {sortedJobTypes.map((t) => (
            <div key={t.id} style={{ display: 'contents' }}>
              <div className="grid-cell">
                {editingId === t.id
                  ? <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} />
                  : t.name}
              </div>
              <div className="grid-cell">{cfgSel(t, 'middle_gate', MIDDLE_OPTS)}</div>
              <div className="grid-cell">{cfgSel(t, 'estimate_format', FORMAT_OPTS)}</div>
              <div className="grid-cell">{cfgSel(t, 'default_pricebook', PRICEBOOK_OPTS)}</div>
              <div className="grid-cell">{cfgSel(t, 'project_mode', PROJECT_OPTS)}</div>
              <div className="grid-cell">{cfgSel(t, 'invoice_behavior', INVOICE_OPTS)}</div>
              <div className="grid-cell">{cfgSel(t, 'customer_facing', CUSTFACING_OPTS)}</div>
              <div className="grid-cell">
                <select value={t.checklist_id || ''} onChange={(e) => setTypeChecklist(t.id, e.target.value)} style={{ maxWidth: '100%', fontSize: 12 }}>
                  <option value="">— None —</option>
                  {checklists.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="grid-cell">
                <span className={`status-pill ${t.is_active ? 'status-active' : 'status-canceled'}`}>{t.is_active ? 'Active' : 'Off'}</span>
              </div>
              <div className="grid-cell grid-actions">
                {editingId === t.id ? (
                  <>
                    <button className="auth-button" style={{ width: 'auto', padding: '6px 12px', margin: 0 }} onClick={() => saveEdit(t.id)}>Save</button>
                    <button className="logout-button" onClick={() => setEditingId(null)}>Cancel</button>
                  </>
                ) : (
                  <>
                    <button className="logout-button" onClick={() => startEdit(t)}>Rename</button>
                    <button className="logout-button" onClick={() => toggleActive(t.id, t.is_active)}>{t.is_active ? 'Off' : 'On'}</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        </div>
      )}
      </SettingsSection>

      <SettingsSection id="dispatch" isAdmin={isAdmin} highlight={highlight}>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Business hours</h3>
      <BusinessHours orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Online booking rules</h3>
      <BookingRules orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Service requests (QR stickers)</h3>
      <ServiceRequestSettings orgId={selectedOrg} />
      </SettingsSection>

      <SettingsSection id="permitting" isAdmin={isAdmin} highlight={highlight}>
      <div style={{ marginBottom: 8 }}>
                <div className="field" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <label style={{ marginBottom: 0, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={trackPermits}
              onChange={(e) => { setTrackPermits(e.target.checked); supabase.from('organizations').update({ track_permits: e.target.checked }).eq('id', selectedOrg) }}
              style={{ marginRight: 6 }}
            />
            Track installation permits
          </label>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--mist)', margin: '0 0 4px' }}>
          When on, a Permit section appears on System Estimates and permits show on the Customer Profile. Manage offices under Building Authorities.
        </p>
      </div>
      </SettingsSection>

      <SettingsSection id="workforce" isAdmin={isAdmin} highlight={highlight}>
      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Time off</h3>
      <TimeOffSettings orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Hiring questions (application, screening, interview)</h3>
      <HiringQuestionsSettings orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Call handling for the team</h3>
      <CallHandlingPrefs profile={profile} orgId={selectedOrg} adminMode />

      <EmployeePayRates orgId={selectedOrg} />

      <PayMethodSettings orgId={selectedOrg} />

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Payroll pay period</h3>
      <PayrollSettings orgId={selectedOrg} />
      <p style={{ fontSize: 13.5, color: 'var(--mist)', margin: '4px 0 0' }}>Roles, tags and permissions live on <Link to="/roles">Roles &amp; Tags</Link>; team members on <Link to="/team">Team</Link>.</p>
      </SettingsSection>

      <SettingsSection id="financials" isAdmin={isAdmin} highlight={highlight}>
      {selectedOrg && !IN_STORE_APP && (
        <div id="settings-journey_billing" style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 16, marginBottom: 6 }}>Your Journey subscription</h3>
          <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 0, marginBottom: 12 }}>What your company pays Journey-HVAC each month or year, and the card it's charged to.</p>
          <JourneyBillingPanel orgId={selectedOrg} office={isSuperAdmin} />
        </div>
      )}
     <h3 style={{ fontSize: 16, marginBottom: 12 }}>Payments</h3>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: -6, marginBottom: 16 }}>
        Connect your own Stripe account so customer payments go directly to you — Journey never holds your money.
      </p>
     <div style={{ marginBottom: 28 }}>
        {checkingStripe ? (
          <p style={{ color: 'var(--mist)' }}>Checking status…</p>
        ) : stripeChargesEnabled ? (
          <div>
            <span className="status-pill status-active">Connected</span>
            <p style={{ fontSize: 13, color: 'var(--mist)', marginTop: 8 }}>Ready to accept payments.</p>
          </div>
        ) : stripeAccountId ? (
          <div>
            <span className="status-pill status-trial">Setup incomplete</span>
            <p style={{ fontSize: 13, color: 'var(--mist)', marginTop: 8 }}>
              You started connecting Stripe but Journey hasn't confirmed it's finished yet.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                className="logout-button"
                onClick={() => {
                  setCheckingStripe(true)
                  supabase.functions.invoke('stripe-check-status', { body: { orgId: selectedOrg } }).then(({ data, error }) => {
                    setCheckingStripe(false)
                    if (!error && data) setStripeChargesEnabled(data.chargesEnabled)
                    if (error) setStripeError(error.message)
                  })
                }}
              >
                Refresh Status
              </button>
              <button className="auth-button" style={{ width: 'auto', padding: '10px 24px' }} onClick={handleConnectStripe} disabled={connectingStripe}>
                {connectingStripe ? 'Loading…' : 'Continue Stripe Setup'}
              </button>
            </div>
          </div>
       ) : (
          <button className="auth-button" style={{ width: 'auto', padding: '10px 24px' }} onClick={handleConnectStripe} disabled={connectingStripe}>
            {connectingStripe ? 'Loading…' : 'Connect with Stripe'}
          </button>
        )}
        {stripeError && <div className="auth-error" style={{ marginTop: 12 }}>{stripeError}</div>}
        {stripeChargesEnabled && <div style={{ marginTop: 10, fontSize: 13.5 }}><Link to="/payouts">View payouts &amp; payout settings →</Link></div>}
      </div>

      <h3 style={{ fontSize: 16, marginBottom: 12 }}>Collections &amp; reminders</h3>
      <CollectionsSettings orgId={selectedOrg} />

      <QuickBooksSettings profile={profile} />
      </SettingsSection>

      {warrantiesOpen && (
      <SettingsSection id="warranties" isAdmin={isAdmin} highlight={highlight}>
      <WarrantySettings key={selectedOrg} orgId={selectedOrg} isSuperAdmin={isSuperAdmin} />
      </SettingsSection>
      )}

      <SettingsSection id="suppliers" isAdmin={isAdmin} highlight={highlight}>
      <DistributorPicker key={selectedOrg} orgId={selectedOrg} />
      </SettingsSection>

      <SettingsSection id="inventory" isAdmin={isAdmin} highlight={highlight}>
      <p style={{ fontSize: 14, margin: 0 }}>Reorder rules, locations, and inventory defaults are on the <Link to="/elements/settings">Inventory Settings</Link> page.</p>
      </SettingsSection>
        </div>
      </div>
    </div>
  )
}

// One card per main navigation heading. Admin-only sections show a lock for everyone else.
function SettingsSection({ id, isAdmin, highlight, children }) {
  const meta = SETTINGS_SECTIONS.find((s) => s.key === id)
  const locked = meta.admin && !isAdmin
  return (
    <section id={'settings-' + id} className="section-card" style={{
      padding: 20, marginBottom: 24, scrollMarginTop: 70,
      outline: highlight === id ? '2px solid #215F9A' : 'none', transition: 'outline-color .3s',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, borderBottom: '1px solid var(--border)', paddingBottom: 10, marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>{meta.label}</h2>
        {meta.admin && <span style={{ fontSize: 11, fontWeight: 800, color: '#8A6D0B', background: '#FCF6E9', border: '1px solid #EBD9A6', borderRadius: 999, padding: '2px 8px' }}>Admin only</span>}
        <span style={{ fontSize: 13, color: 'var(--mist)' }}>{meta.desc}</span>
      </div>
      {locked
        ? <p style={{ margin: 0, color: 'var(--mist)', fontSize: 14 }}>🔒 Only an admin can change these settings.</p>
        : children}
    </section>
  )
}

// Preview switch for the new floating glass menu (desktop only). Saved on this computer.
function NavPreviewCard() {
  const style = useNavStyle()
  const on = style !== 'classic'
  return (
    <div className="section-card" style={{ padding: 16, marginBottom: 24, maxWidth: 560 }}>
      <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>Glass menu</h3>
      <p style={{ color: 'var(--mist)', fontSize: 13.5, margin: '0 0 12px' }}>A slim floating menu that opens into a glass panel over the page, with search and badges. It's Journey's standard desktop menu; untick to use the classic dark menu on this computer.</p>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
        <input type="checkbox" checked={on} onChange={(e) => setNavStyle(e.target.checked ? 'glass' : 'classic')} style={{ width: 18, height: 18 }} />
        Use the new menu
      </label>
    </div>
  )
}
