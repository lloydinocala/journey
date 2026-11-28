import { useState, useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import './portal.css'
import CustomerLogin from './CustomerLogin'
import CustomerHome from './CustomerHome'
import CustomerRecords from './CustomerRecords'
import CustomerAppointments from './CustomerAppointments'
import CustomerReports from './CustomerReports'
import CustomerReportView from './CustomerReportView'
import CustomerRequest from './CustomerRequest'
import CustomerPlan from './CustomerPlan'
import CustomerSchedule from './CustomerSchedule'
import CustomerBook from './CustomerBook'
import CustomerEquipment from './CustomerEquipment'
import CustomerFilters from './CustomerFilters'
import CustomerProfile from './CustomerProfile'
import CustomerQuincy from './CustomerQuincy'
import CustomerServiceRequests from './CustomerServiceRequests'
import CustomerRefer from './CustomerRefer'
import { displayBrandName, rememberBrand } from './brand'
import NotifySettings from './NotifySettings'
import { inCustomerApp, enablePush, reportPush } from './customerPush'
import { useT, adoptSavedLang } from './i18n'

// Self-contained customer app. Mounted at /portal/* in App.jsx, OUTSIDE the
// staff AuthenticatedApp — its own auth context, its own data boundary (RLS).
export default function CustomerPortal() {
  const [session, setSession] = useState(undefined)
  const [customer, setCustomer] = useState(undefined) // undefined=loading, null=unrecognized
  const [properties, setProperties] = useState([])
  const [activePropertyId, setActivePropertyId] = useState(null)
  const [org, setOrg] = useState(null)
  const [welcome, setWelcome] = useState(false) // first sign-in: notifications + birthday screen
  const navigate = useNavigate()
  const t = useT()

  // Give the homeowner portal its OWN installable identity while mounted, so the
  // phone treats it as a separate app from the staff (Tech) app on the same domain:
  // its own manifest, home-screen icon (apple-touch-icon), app name, and theme.
  useEffect(() => {
    const setLink = (rel, href) => {
      let el = document.querySelector(`link[rel="${rel}"]`)
      const prev = el ? el.getAttribute('href') : null
      const created = !el
      if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el) }
      el.setAttribute('href', href)
      return () => { if (prev != null) el.setAttribute('href', prev); else if (created) el.remove() }
    }
    const setMeta = (name, content) => {
      let el = document.querySelector(`meta[name="${name}"]`)
      const prev = el ? el.getAttribute('content') : null
      const created = !el
      if (!el) { el = document.createElement('meta'); el.setAttribute('name', name); document.head.appendChild(el) }
      el.setAttribute('content', content)
      return () => { if (prev != null) el.setAttribute('content', prev); else if (created) el.remove() }
    }
    // Brand the installable portal to the customer's OWN contractor (their org),
    // so each subscriber's customers install THAT contractor's name/icon/colors.
    const brandName = displayBrandName(org?.name) || 'Customer Portal'
    const brandColor = org?.brand_primary_color || '#4E95D9'
    const iconSrc = org?.app_icon_url || org?.logo_url || '/portal-icon.png'
    const manifest = {
      name: brandName, short_name: brandName,
      start_url: '/portal', scope: '/portal', display: 'standalone',
      background_color: '#EAF4FB', theme_color: brandColor,
      icons: [
        { src: iconSrc, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: iconSrc, sizes: '512x512', type: 'image/png', purpose: 'any' },
      ],
    }
    // Note: install name/icon come from the static manifest set in index.html (browsers
    // ignore JS-swapped manifests for install). Here we only set in-app title/theme/icon.
    void manifest
    const restores = [
      setLink('apple-touch-icon', iconSrc),
      setMeta('apple-mobile-web-app-title', brandName),
      setMeta('apple-mobile-web-app-capable', 'yes'),
      setMeta('theme-color', brandColor),
    ]
    const prevTitle = document.title
    document.title = brandName
    return () => { restores.forEach(r => r && r()); document.title = prevTitle }
  }, [org])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setCustomer(undefined); return }
    let live = true
    ;(async () => {
      // Link this auth user to their customer record (idempotent), then load it.
      // A customer of several contractors is linked to each; this returns the one to show now
      // (most recent activity, or the one they picked under "Your HVAC companies").
      const { data: cid } = await supabase.rpc('claim_customer_portal')
      if (!live) return
      if (!cid) { setCustomer(null); return }
      const { data: cust } = await supabase
        .from('customers')
        .select('id, org_id, first_name, last_name, display_name, company, primary_phone, secondary_phone, email_1, email_2')
        .eq('id', cid)
        .maybeSingle()
      if (!live) return
      if (!cust) { setCustomer(null); return }
      // Their saved English/Español choice (kept apart so an older database never blocks sign-in).
      supabase.from('customers').select('preferred_language').eq('id', cid).maybeSingle().then(({ data: pl }) => adoptSavedLang(pl?.preferred_language), () => {})
      const { data: props } = await supabase
        .from('properties')
        .select('id, street_address, unit, city, state, zip')
        .eq('is_active', true)
      const { data: brand } = await supabase.rpc('get_my_org_branding')
      if (!live) return
      setProperties(props || [])
      setCustomer(cust)
      const b = Array.isArray(brand) ? (brand[0] || null) : (brand || null)
      setOrg(b)
      rememberBrand(b) // so this device's sign-in screen shows their contractor next time
      // First sign-in on this phone: ask about notifications (in the app) and an optional birthday.
      // Already answered: in the app, keep this phone registered for the notifications they chose.
      const { data: prefs } = await supabase.rpc('customer_notify_prefs_get')
      if (!live) return
      let asked = false
      try { asked = localStorage.getItem('cp_welcome_done') === '1' } catch { /* ignore */ }
      reportPush(inCustomerApp() ? 'opened_app' : 'opened_browser')
      if (inCustomerApp()) {
        if (!prefs?.consent_at) setWelcome(true)
        else enablePush((url) => navigate(url))
      } else if (!asked && !prefs?.birthday_month) {
        setWelcome(true)
      }
    })()
    return () => { live = false }
  }, [session])

  useEffect(() => {
    if (!properties.length) { setActivePropertyId(null); return }
    setActivePropertyId((cur) => {
      if (cur && properties.some((p) => p.id === cur)) return cur
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('cp_active_property') : null
      return properties.some((p) => p.id === saved) ? saved : properties[0].id
    })
  }, [properties])
  useEffect(() => { if (activePropertyId && typeof localStorage !== 'undefined') localStorage.setItem('cp_active_property', activePropertyId) }, [activePropertyId])

  if (session === undefined) return null
  if (!session) return <CustomerLogin />
  if (customer === undefined) return <div className="cp-root"><div className="cp-center">{t('Loading your account…')}</div></div>

  if (customer === null) return (
    <div className="cp-root">
      <div className="cp-center">
        <div style={{ fontSize: 42 }}>🔎</div>
        <h2 className="cp-h2">{t('We couldn’t find your account')}</h2>
        <p className="cp-lead" style={{ maxWidth: 340 }}>
          {t('The email you used isn’t on file yet. Please use the same address you gave us for service, or give the office a call and we’ll get you set up.')}
        </p>
        <button className="cp-btn ghost" style={{ maxWidth: 240 }} onClick={() => supabase.auth.signOut()}>{t('Sign out')}</button>
      </div>
    </div>
  )

  const activeProperty = properties.find((p) => p.id === activePropertyId) || properties[0] || null

  if (welcome) return (
    <div className="cp-app">
      <div className="cp-scroll">
        <div className="cp-wrap" style={{ paddingTop: 'calc(24px + env(safe-area-inset-top, 0px))' }}>
          <NotifySettings mode="welcome" brandName={displayBrandName(org?.name)} onDone={() => setWelcome(false)} onOpenUrl={(url) => navigate(url)} />
        </div>
      </div>
    </div>
  )

  return (
    <div className="cp-app">
      <div className="cp-scroll">
        <Routes>
          <Route index element={<CustomerHome customer={customer} org={org} properties={properties} activePropertyId={activePropertyId} setActivePropertyId={setActivePropertyId} />} />
          <Route path="appointments" element={<CustomerAppointments customer={customer} />} />
          <Route path="records" element={<CustomerRecords customer={customer} properties={properties} />} />
          <Route path="reports" element={<CustomerReports />} />
          <Route path="report/:runId" element={<CustomerReportView />} />
          <Route path="equipment" element={<CustomerEquipment customer={customer} properties={properties} activePropertyId={activePropertyId} />} />
          <Route path="schedule" element={<CustomerSchedule org={org} />} />
          <Route path="book/:type" element={<CustomerBook customer={customer} properties={properties} activePropertyId={activePropertyId} />} />
          <Route path="request/:type" element={<CustomerRequest customer={customer} properties={properties} />} />
          <Route path="filters" element={<CustomerFilters customer={customer} properties={properties} activePropertyId={activePropertyId} />} />
          <Route path="profile" element={<CustomerProfile customer={customer} properties={properties} org={org} />} />
          <Route path="plan" element={<CustomerPlan customer={customer} properties={properties} activeProperty={activeProperty} />} />
          <Route path="quincy" element={<CustomerQuincy />} />
          <Route path="requests" element={<CustomerServiceRequests />} />
          <Route path="refer" element={<CustomerRefer org={org} />} />
          <Route path="*" element={<Navigate to="/portal" replace />} />
        </Routes>
      </div>
    </div>
  )
}
