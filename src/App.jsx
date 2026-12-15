import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { deviceKind } from './utils/deviceId'
import { supabase, pendingPasswordReset, clearPasswordReset } from './utils/supabase'
import { loadOrgTz } from './utils/tz'
import { loadPermissions, can } from './utils/permissions'
import PartsCatalog from './PartsCatalog'
import PartsCatalogImport from './PartsCatalogImport'
import VendorPriceImport from './VendorPriceImport'
import Login from './Login'
import SetPassword from './SetPassword'
import Layout from './Layout'
import Dashboard from './Dashboard'
import Organizations from './Organizations'
import Customers from './Customers'
import CustomerHistory from './CustomerHistory'
import JobsManagement from './JobsManagement'
import PayrollCapture from './PayrollCapture'
import TimeClock from './TimeClock'
import EmployeePayroll from './EmployeePayroll'
import Vendors from './Vendors'
import BuildingAuthorities from './BuildingAuthorities'
import PermitForms from './PermitForms'
import PropertyAppraisers from './PropertyAppraisers'
import Permits from './Permits'
import PermitWorkflow from './PermitWorkflow'
import Tasks from './Tasks'
import ToDo from './ToDo'
import TrainStation from './TrainStation'
import MaintenanceStation from './MaintenanceStation'
import DispatchStation from './DispatchStation'
import CallLog from './CallLog'
import KnownContacts from './KnownContacts'
import JobsStation from './JobsStation'
import InventoryCentral from './InventoryCentral'
import WorkforceLanding from './WorkforceLanding'
import { LANDING_PATHS, SUPER_LANDINGS } from './utils/landing'
import VendorDetail from './VendorDetail'
import Properties from './Properties'
import Jobs from './Jobs'
import Settings from './Settings'
import QboCallback from './QboCallback'
import Team from './Team'
import Calendar from './Calendar'
import ServiceRequests from './ServiceRequests'
import CallConsole from './CallConsole'
import DispatchMap from './DispatchMap'
import Pricebook from './Pricebook'
import SystemsPricebook from './SystemsPricebook'
import TimeMaterials from './TimeMaterials'
import Projects from './Projects'
import FeatureDirectory from './FeatureDirectory'
import Training from './Training'
import SpecialFeatures from './SpecialFeatures'
import SystemEstimateSetup from './SystemEstimateSetup'
import EstimateAppSetup from './EstimateAppSetup'
import GuidedSystemEstimate from './guided/GuidedSystemEstimate'
import GuidedDuctEstimate from './guided/GuidedDuctEstimate'
import PMChecklists from './PMChecklists'
import TechPMChecklist from './TechPMChecklist'
import TechChecklistRun from './TechChecklistRun'
import DiscountCatalog from './DiscountCatalog'
import OnCallSchedule from './OnCallSchedule'
import NeedsRescheduling from './NeedsRescheduling'
import PublicApply from './PublicApply'
import AgentInbox from './AgentInbox'
import LeadBoard from './LeadBoard'
import QuincyAnalyst from './QuincyAnalyst'
import Referrals from './Referrals'
import PublicReferral from './PublicReferral'
import MailInbox from './MailInbox'
import TeamCommunications from './TeamCommunications'
import RolesConfig from './RolesConfig'
import Entitlements from './Entitlements'
import MySchedule from './MySchedule'
import MaintenanceAgreementTiers from './MaintenanceAgreementTiers'
import ChecklistTemplates from './ChecklistTemplates'
import MaintenanceAgreements from './MaintenanceAgreements'
import MaintenanceDue from './MaintenanceDue'
import MaintenanceDashboard from './MaintenanceDashboard'
import Invoice from './Invoice'
import Invoices from './Invoices'
import FinancingOptions from './FinancingOptions'
import FinancingCentral from './FinancingCentral'
import FinancingDirectory from './FinancingDirectory'
import Payouts from './Payouts'
import DuctPricebook from './DuctPricebook'
import { DuctOr } from './DuctCleaningEditor'
import EstimateDoc from './EstimateDoc'
import Estimate from './Estimate'
import NewFollowupEstimate from './NewFollowupEstimate'
import Estimates from './Estimates'
import Announcements from './Announcements'
import WebsiteAnnouncement from './WebsiteAnnouncement'
import SubscriberWatch from './SubscriberWatch'
import PublicInvoice from './PublicInvoice'
import PublicChecklistReport from './PublicChecklistReport'
import PublicTrack from './PublicTrack'
import PublicFeedback from './PublicFeedback'
import PublicUnsubscribe from './PublicUnsubscribe'
import CustomerFeedback from './CustomerFeedback'
import PlatformAppFeedback from './PlatformAppFeedback'
import SiteVideos from './SiteVideos'
import WebsiteVisitors from './WebsiteVisitors'
import WebsiteArticles from './WebsiteArticles'
import FieldSuggestions from './FieldSuggestions'
import PlatformAppUsage from './PlatformAppUsage'
import AppCustomers from './AppCustomers'
import SmsOptIn from './SmsOptIn'
import OutreachOptOut from './OutreachOptOut'
import SmsPolicy from './SmsPolicy'
import JoinPlan from './JoinPlan'
import PayJourney from './JourneyBilling'
import ServiceHub from './ServiceHub'
import ServiceApproval from './ServiceApproval'
import CustomerPortal from './modules/customer-hvac'
import EmployeePortal from './modules/employee-portal'
import SystemEstimate from './SystemEstimate'
import NewSystemEstimate from './NewSystemEstimate'
import SystemEstimates from './SystemEstimates'
import OperationsDashboard from './OperationsDashboard'
import CommandCenter from './CommandCenter'
import { AdminDash } from './SectionDashboards'
import FinancialsDash from './FinancialsDashboard'
import { CommandDashboard } from './modules/dashboard-hvac'
import OrgHome from './OrgHome'
import WarrantyRegistrations from './WarrantyRegistrations'
import WarrantyRegistrationLinks from './WarrantyRegistrationLinks'
import SessionLog from './SessionLog'
import CustomerImport from './CustomerImport'
import ImportDashboard from './ImportDashboard'
import FilterPricebookImport from './FilterPricebookImport'
import FilterOrders from './FilterOrders'
import FilterSubscriptions from './FilterSubscriptions'
import PricebookImport from './PricebookImport'
import EquipmentImport from './EquipmentImport'
import PropertyImport from './PropertyImport'
import JobImport from './JobImport'
import ToolsImport from './ToolsImport'
import TechJobs from './TechJobs'
import TheTower from './TheTower'
import TechJobCard from './TechJobCard'
import TechTaskCard from './TechTaskCard'
import TechInvoice from './TechInvoice'
import TechEstimate from './TechEstimate'
import TechNewEstimate from './TechNewEstimate'
import TechSystemEstimate from './TechSystemEstimate'
import TechSchedule from './TechSchedule'
import FieldHome from './field/FieldHome'
import FieldCallConsole from './field/FieldCallConsole'
import FieldCallLogs from './field/FieldCallLogs'
import FieldAdd from './field/FieldAdd'
import FieldCalendar from './field/FieldCalendar'
import FieldJobs from './field/FieldJobs'
import FieldJobData from './field/FieldJobData'
import FieldAdmin, { FieldJobsSummary, FieldJobProfit, FieldPeriodProfit, FieldPayroll, FieldYtd, FieldPayrollSend, FieldPricebook, FieldCompany, FieldFeedback, FieldContactImport } from './field/FieldAdmin'
import FieldExpenses from './field/FieldExpenses'
import FieldMyDay from './field/FieldMyDay'
import FieldScorecard from './field/FieldScorecard'
import FieldWorkforce, { FieldTeam, FieldHours, FieldHoursPerson } from './field/FieldWorkforce'
import FieldMoney from './field/FieldMoney'
import FieldCustomers, { FieldCustomer } from './field/FieldCustomers'
import FieldInbox from './field/FieldInbox'
import FieldEstimates from './field/FieldEstimates'
import FieldSetup, { FieldBusinessHours, FieldJobTypes } from './field/FieldSetup'
import FieldMileage from './field/FieldMileage'
import FieldPhoneSetup from './field/FieldPhoneSetup'
import { isFieldAdmin } from './MobileNav'
import TechNewJob from './TechNewJob'
import CustomerAppMessages from './CustomerAppMessages'
import JourneyPhoneSettings from './JourneyPhoneSettings'
import TechApollo from './TechApollo'
import TechInvoiceView from './TechInvoiceView'
import TechMessages from './TechMessages'
import TextArchive from './TextArchive'
import TechGate from './TechGate'
import FieldAutopilot from './field/FieldAutopilot'
import DeviceSessionGuard from './DeviceSessionGuard'
import ReceiverGate from './ReceiverGate'
import ReceiverHome from './ReceiverHome'
import ReceiverReceive from './ReceiverReceive'
import ReceiverTransfer from './ReceiverTransfer'
import TechSettings from './TechSettings'
import TechCycleCounts from './TechCycleCounts'
import TechManual from './TechManual'
// Elements · Inventory retired in favor of the native Parts Catalog module.
// Fleet remains. (ELEMENTS_ROUTES intentionally no longer rendered.)
import { ELEMENTS_ROUTES, ELEMENTS_FLEET_ROUTES, TOOLS_ROUTES } from './modules/elements-hvac'
import { REFRIGERANT_ROUTES } from './modules/refrigerant-hvac'
import { COMMERCIAL_ROUTES, COMMERCIAL_TECH_ROUTES, COMMERCIAL_FEATURE } from './modules/commercial-projects'
import { hasFeature } from './utils/entitlements'
import { SUPPLIES_ROUTES } from './modules/supplies-hvac'
import { REWARDS_HR_ROUTES, REWARDS_PAYROLL_ROUTES, REWARDS_CERT_ROUTES, MyPortal, HrEmployees } from './modules/rewards-hvac'
import { MARKETING_ROUTES } from './modules/marketing-hvac'
import ShowMode from './ShowMode'
import SalesLeads from './SalesLeads'
import JourneyCalendar from './JourneyCalendar'
import TeamDesk from './teamDesk/TeamDesk'
import JourneyFollowups from './JourneyFollowups'
import JourneyMailTriage from './JourneyMailTriage'
import SignalBox from './SignalBox'
import GetAirCareHome, { PortalGate } from './GetAirCareHome'
import GetJourneyApp from './GetJourneyApp'
// import PayrollDashboard from './modules/rewards-hvac/PayrollDashboard';  // TODO: re-enable when rewards-hvac Payroll module is finished

async function logSignIn(userId) {
  const { data } = await supabase.from('users').select('org_id').eq('id', userId).single()
  await supabase.from('session_log').insert({
    org_id: data?.org_id || null,
    user_id: userId,
    event: 'sign_in',
    source: 'desktop',
  })
}

function AuthenticatedApp() {
  const [session, setSession] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [needsPassword, setNeedsPassword] = useState(
    window.location.hash.includes('type=invite') || window.location.hash.includes('type=recovery') || pendingPasswordReset()
  )
  const location = useLocation()

  // The office app and the field app share one origin, so a home-screen install would
  // otherwise always open the office start_url ("/") — which is why the installed field
  // icon kept landing in the desktop view with no way back. While a field (/tech) view is
  // on screen, advertise the field manifest so "Add to Home Screen" installs an icon that
  // opens — and stays in — the field app. Office paths keep the office manifest.
  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]')
    if (!link) return
    const inField = location.pathname === '/tech' || location.pathname.startsWith('/tech/')
    link.setAttribute('href', inField ? '/field.webmanifest' : '/manifest.json')
  }, [location.pathname])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession)
      // A password-reset link signs the user in. The address fragment that marks it as a
      // reset can be cleared before the first render, so also listen for Supabase's own
      // recovery event; otherwise the person lands in the app and never sets a password.
      if (event === 'PASSWORD_RECOVERY') setNeedsPassword(true)
      if (event === 'SIGNED_IN' && newSession?.user) {
        logSignIn(newSession.user.id)
      }
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    const interval = setInterval(async () => {
      const { data: active } = await supabase.rpc('check_active_status')
      if (active === false) {
        await supabase.auth.signOut()
      }
    }, 20000)
    return () => clearInterval(interval)
  }, [session])

  useEffect(() => {
    if (!session) {
      setProfile(null)
      return
    }
    supabase
      .from('users')
      .select('id, full_name, role, org_id, is_field_supervisor, default_landing, must_change_password')
      .eq('id', session.user.id)
      .single()
      .then(async (userRes) => {
        if (!userRes.data) {
          // Not a staff user. If this is a portal customer who wandered onto the
          // staff root, send them to their app instead of killing their session.
          const { data: cid } = await supabase.rpc('current_customer_id')
          if (cid) { window.location.replace('/portal'); return }
          setProfile(null)
          supabase.auth.signOut()
          return
        }
        const [permsRes, elemRes, rewardsRes, mktRes, toolsRes, effPerms, entRes] = await Promise.all([
          supabase.from('user_permissions').select('permission_key').eq('user_id', session.user.id),
          userRes.data.org_id
            ? supabase.from('elements_settings').select('entitled').eq('org_id', userRes.data.org_id).maybeSingle()
            : Promise.resolve({ data: null }),
          userRes.data.org_id
            ? supabase.from('rewards_settings').select('entitled, hr_entitled, payroll_entitled').eq('org_id', userRes.data.org_id).maybeSingle()
            : Promise.resolve({ data: null }),
          userRes.data.org_id
            ? supabase.from('marketing_settings').select('entitled').eq('org_id', userRes.data.org_id).maybeSingle()
            : Promise.resolve({ data: null }),
          userRes.data.org_id
            ? supabase.from('tools_settings').select('enabled').eq('org_id', userRes.data.org_id).maybeSingle()
            : Promise.resolve({ data: null }),
          loadPermissions(session.user.id, userRes.data.org_id),
          // Unified feature entitlements (plans + add-ons + overrides) resolved to a key list.
          userRes.data.org_id
            ? supabase.rpc('org_entitlements', { p_org_id: userRes.data.org_id })
            : Promise.resolve({ data: [] }),
        ])
        // Prime the active org timezone so all times render/parse in the
        // organization's zone, not the viewer's device zone. Super-admins have
        // no org of their own; their per-page org pickers set it instead.
        if (userRes.data.org_id) loadOrgTz(userRes.data.org_id)
        // Remember this phone's company for the Field App sign-in page.
        if (userRes.data.org_id) {
          supabase.from('organizations').select('name, dba_name').eq('id', userRes.data.org_id).maybeSingle().then(({ data: o }) => {
            try { localStorage.setItem('journey_last_org', JSON.stringify({ id: userRes.data.org_id, name: o?.dba_name || o?.name || '' })) } catch { /* private mode */ }
          })
        }
        const ents = Array.isArray(entRes?.data) ? entRes.data : []
        setProfile({
          ...userRes.data,
          permissions: (permsRes.data || []).map((p) => p.permission_key),
          permKeys: effPerms.keys,   // resolved effective permissions (tags + live on-call elevation)
          onCall: effPerms.onCall,   // { until, as } while on-call now, else null
          // Module gates now come from subscription packages (Admin → Plans & Entitlements),
          // so one switch per package controls menus, pages and the Field App. The old
          // per-module settings flags were carried over into packages and are no longer read.
          elementsEntitled: ents.includes('inventory_fleet'),
          hrEntitled: ents.includes('workforce'),
          payrollEntitled: ents.includes('workforce'),
          marketingEntitled: ents.includes('marketing'),
          toolsEntitled: ents.includes('inventory_fleet'),
          entitlements: ents,                            // unified feature keys for hasFeature(profile, key)
        })
        // Does this company have a website Journey counts visits for? Shows "Website Visitors" in its menu.
        if (userRes.data.org_id) {
          supabase.from('org_websites').select('id', { count: 'exact', head: true }).eq('org_id', userRes.data.org_id).eq('active', true)
            .then(({ count }) => { if (count > 0) setProfile((p) => (p ? { ...p, hasWebsite: true } : p)) })
        }
      })
  }, [session])

  if (session === undefined) return null
  if (!session) return <Login />
  if (needsPassword) return <SetPassword onDone={() => { clearPasswordReset(); setNeedsPassword(false) }} />
  if (!profile) return null
  // Signed in with a temporary password a manager set: choose their own before anything else.
  if (profile.must_change_password) return (
    <SetPassword
      subtitle="Choose your own password to finish signing in"
      onDone={async () => { await supabase.rpc('clear_must_change_password'); setProfile((p) => ({ ...p, must_change_password: false })) }}
    />
  )

  return (
    <DeviceSessionGuard profile={profile}>
    <Routes>
      {/* All mobile field views sit behind the terms consent gate. */}
      <Route element={<TechGate profile={profile} />}>
        <Route path="/tech" element={<TechJobs profile={profile} />} />
        {/* Field Management — the Field App for supervisors (2026-11 design) */}
        <Route path="/tech/field" element={<FieldHome profile={profile} />} />
        <Route path="/tech/field/calls" element={<FieldCallConsole profile={profile} />} />
        <Route path="/tech/field/call-logs" element={<FieldCallLogs profile={profile} />} />
        <Route path="/tech/field/add" element={<FieldAdd profile={profile} />} />
        <Route path="/tech/field/calendar" element={<FieldCalendar profile={profile} />} />
        <Route path="/tech/field/autopilot" element={<FieldAutopilot profile={profile} />} />
        <Route path="/tech/field/jobs" element={<FieldJobs profile={profile} />} />
        <Route path="/tech/field/job/:jobId" element={<FieldJobData profile={profile} />} />
        <Route path="/tech/field/expenses" element={<FieldExpenses profile={profile} />} />
        <Route path="/tech/field/my-day" element={<FieldMyDay profile={profile} />} />
        <Route path="/tech/field/scorecard" element={<FieldScorecard profile={profile} />} />
        <Route path="/tech/field/workforce" element={<FieldWorkforce profile={profile} />} />
        <Route path="/tech/field/team" element={<FieldTeam profile={profile} />} />
        <Route path="/tech/field/hours" element={<FieldHours profile={profile} />} />
        <Route path="/tech/field/hours/:userId" element={<FieldHoursPerson profile={profile} />} />
        <Route path="/tech/field/admin" element={<FieldAdmin profile={profile} />} />
        <Route path="/tech/field/admin/jobs-summary" element={<FieldJobsSummary profile={profile} />} />
        <Route path="/tech/field/admin/job-profit" element={<FieldJobProfit profile={profile} />} />
        <Route path="/tech/field/admin/period-profit" element={<FieldPeriodProfit profile={profile} />} />
        <Route path="/tech/field/admin/payroll" element={<FieldPayroll profile={profile} />} />
        <Route path="/tech/field/admin/ytd" element={<FieldYtd profile={profile} />} />
        <Route path="/tech/field/admin/payroll-send" element={<FieldPayrollSend profile={profile} />} />
        <Route path="/tech/field/admin/pricebook" element={<FieldPricebook profile={profile} />} />
        <Route path="/tech/field/admin/company" element={<FieldCompany profile={profile} />} />
        <Route path="/tech/field/admin/feedback" element={<FieldFeedback profile={profile} />} />
        <Route path="/tech/field/admin/contacts" element={<FieldContactImport profile={profile} />} />
        <Route path="/tech/field/phone-setup" element={<FieldPhoneSetup profile={profile} />} />
        <Route path="/tech/field/money" element={<FieldMoney profile={profile} />} />
        <Route path="/tech/field/customers" element={<FieldCustomers profile={profile} />} />
        <Route path="/tech/field/customer/:customerId" element={<FieldCustomer profile={profile} />} />
        <Route path="/tech/field/inbox" element={<FieldInbox profile={profile} />} />
        <Route path="/tech/field/estimates" element={<FieldEstimates profile={profile} />} />
        <Route path="/tech/field/admin/setup" element={<FieldSetup profile={profile} />} />
        <Route path="/tech/field/admin/hours" element={<FieldBusinessHours profile={profile} />} />
        <Route path="/tech/field/admin/job-types" element={<FieldJobTypes profile={profile} />} />
        <Route path="/tech/field/admin/mileage" element={<FieldMileage profile={profile} />} />
        <Route path="/tech/tower" element={<TheTower profile={profile} />} />
        <Route path="/tech/cycle-counts" element={<TechCycleCounts profile={profile} />} />
        <Route path="/tech/manual" element={<TechManual profile={profile} />} />
        <Route path="/tech/settings" element={<TechSettings profile={profile} />} />
        {hasFeature(profile, COMMERCIAL_FEATURE) && COMMERCIAL_TECH_ROUTES.map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        <Route path="/tech/task/:taskId" element={<TechTaskCard profile={profile} />} />
        <Route path="/tech/:jobId" element={<TechJobCard profile={profile} />} />
        <Route path="/tech/invoice/:jobId" element={<DuctOr kind="invoice" mobile profile={profile}><TechInvoice profile={profile} /></DuctOr>} />
        <Route path="/tech/estimate/:jobId" element={<DuctOr kind="estimate" mobile profile={profile}><TechEstimate profile={profile} /></DuctOr>} />
        <Route path="/tech/new-followup-estimate" element={<TechNewEstimate profile={profile} />} />
        <Route path="/tech/system-estimate/:jobId" element={<TechSystemEstimate profile={profile} />} />
        <Route path="/tech/system-estimate-p/:estimateId" element={<TechSystemEstimate profile={profile} />} />
        <Route path="/tech/system-estimate-guided/:estimateId" element={<GuidedSystemEstimate profile={profile} mobile />} />
        <Route path="/tech/duct-estimate-guided/:estimateId" element={<GuidedDuctEstimate profile={profile} mobile />} />
        <Route path="/tech/schedule" element={<TechSchedule profile={profile} />} />
        <Route path="/tech/my-schedule" element={<MySchedule profile={profile} />} />
        <Route path="/tech/new-job" element={<TechNewJob profile={profile} mode="job" />} />
        <Route path="/tech/new-service-estimate" element={<TechNewJob profile={profile} mode="service-estimate" />} />
        <Route path="/tech/new-system-estimate" element={<TechNewJob profile={profile} mode="system-estimate" />} />
        <Route path="/tech/new-sales-visit" element={<TechNewJob profile={profile} mode="sales-visit" />} />
        <Route path="/tech/new-estimate" element={<div style={{ padding: 14 }}><NewSystemEstimate profile={profile} mobile /></div>} />
        <Route path="/tech/estimate-doc/:estimateId" element={<EstimateDoc profile={profile} mobile />} />
        <Route path="/tech/apollo" element={<TechApollo profile={profile} />} />
        <Route path="/tech/invoice-view/:invoiceId" element={<TechInvoiceView profile={profile} />} />
        <Route path="/tech/messages/:jobId" element={<TechMessages profile={profile} />} />
        <Route path="/tech/pm-checklist/:instanceId" element={<TechPMChecklist profile={profile} />} />
        <Route path="/tech/checklist/:jobId" element={<TechChecklistRun profile={profile} />} />
      </Route>
      {/* Receiver · shop receiving app (mobile) — gated by the access_receiver permission */}
      <Route element={<ReceiverGate profile={profile} />}>
        <Route path="/receiver" element={<ReceiverHome profile={profile} />} />
        <Route path="/receiver/receive" element={<ReceiverReceive profile={profile} />} />
        <Route path="/receiver/receive/:poId" element={<ReceiverReceive profile={profile} />} />
        <Route path="/receiver/counts" element={<TechCycleCounts profile={profile} />} />
        <Route path="/receiver/transfer" element={<ReceiverTransfer profile={profile} />} />
      </Route>
      {/* Rewards-HVAC · employee self-service portal — any logged-in employee, own data only (RLS) */}
      <Route path="/my" element={<MyPortal profile={profile} />} />
      {/* Trade-show screen: full screen, no menus (super admin) */}
      {profile.role === 'super_admin' && <Route path="/show" element={<ShowMode profile={profile} />} />}
      <Route element={<Layout profile={profile} />}>
        {/* <Route path="/rewards-hvac" element={<PayrollDashboard />} /> */}  {/* TODO: re-enable with the import above when Payroll module is finished */}
           <Route path="/" element={
     // On a phone, the field app IS the experience — so any phone landing on the
     // root goes to /tech regardless of how it opened (old home-screen icon whose
     // start_url is still "/", a typed URL, or the catch-all). This makes the phone
     // reliably show the field app without depending on a reinstall, and it's
     // independent of any desktop session. The platform super-admin (no org, no field
     // app) is excluded; techs already route to /tech.
     // Field Supervisors on a phone land on Field Management; everyone else in the field on My Jobs.
     (deviceKind() === 'mobile' && profile.role !== 'super_admin' && isFieldAdmin(profile)) ? <Navigate to="/tech/field" replace />
       : (profile.role === 'tech' || (deviceKind() === 'mobile' && profile.role !== 'super_admin')) ? <Navigate to="/tech" replace />
       : (profile.default_landing && LANDING_PATHS.has(profile.default_landing) && (!SUPER_LANDINGS.has(profile.default_landing) || profile.role === 'super_admin')) ? <Navigate to={profile.default_landing} replace />
       : <CommandCenter profile={profile} />
   } />
        <Route path="/customers" element={<Customers profile={profile} />} />
        <Route path="/customer-app-messages" element={<CustomerAppMessages profile={profile} />} />
        <Route path="/customers/:customerId" element={<CustomerHistory profile={profile} />} />
        <Route path="/text-archive" element={<TextArchive profile={profile} />} />
        <Route path="/customer-feedback" element={<CustomerFeedback profile={profile} />} />
        <Route path="/app-customers" element={<AppCustomers profile={profile} />} />
        <Route path="/journey-phone" element={<JourneyPhoneSettings profile={profile} />} />
        <Route path="/jobs-management" element={<JobsManagement profile={profile} />} />
        <Route path="/tasks" element={<Tasks profile={profile} />} />
        <Route path="/to-do" element={<ToDo profile={profile} />} />
        <Route path="/train-station" element={<TrainStation profile={profile} />} />
        <Route path="/maintenance-station" element={<MaintenanceStation profile={profile} />} />
        <Route path="/dispatch" element={<DispatchStation profile={profile} />} />
        <Route path="/call-log" element={<CallLog profile={profile} />} />
        <Route path="/known-contacts" element={<KnownContacts profile={profile} />} />
        <Route path="/jobs-dash" element={<JobsStation profile={profile} />} />
        <Route path="/inventory-central" element={<InventoryCentral profile={profile} />} />
        <Route path="/workforce" element={<WorkforceLanding profile={profile} />} />
        <Route path="/payroll" element={<PayrollCapture profile={profile} />} />
        <Route path="/time-clock" element={<TimeClock profile={profile} />} />
        <Route path="/payroll/employee/:userId" element={<EmployeePayroll profile={profile} />} />
        <Route path="/vendors" element={<Vendors profile={profile} />} />
        <Route path="/fleet/vendors" element={<Vendors profile={profile} scope="fleet" />} />
        <Route path="/building-authorities" element={<BuildingAuthorities profile={profile} />} />
        <Route path="/permit-forms" element={<PermitForms profile={profile} />} />
        <Route path="/property-appraisers" element={<PropertyAppraisers profile={profile} />} />
        <Route path="/permits" element={<Permits profile={profile} />} />
        <Route path="/permits/:packageId" element={<PermitWorkflow profile={profile} />} />
        <Route path="/vendors/:vendorId" element={<VendorDetail profile={profile} />} />
        <Route path="/properties" element={<Properties profile={profile} />} />
        <Route path="/jobs" element={<Jobs profile={profile} />} />
        <Route path="/parts-catalog" element={<PartsCatalog profile={profile} />} />
        <Route path="/settings/qbo-callback" element={<QboCallback />} />
        <Route path="/settings" element={<Settings profile={profile} />} />
        <Route path="/team" element={<Team profile={profile} />} />
        <Route path="/on-call" element={<OnCallSchedule profile={profile} />} />
        <Route path="/needs-rescheduling" element={<NeedsRescheduling profile={profile} />} />
        <Route path="/agent-inbox" element={<AgentInbox profile={profile} />} />
        <Route path="/lead-board" element={<LeadBoard profile={profile} />} />
        <Route path="/analyst" element={<QuincyAnalyst profile={profile} />} />
        <Route path="/referrals" element={<Referrals profile={profile} />} />
        <Route path="/mail" element={<MailInbox profile={profile} />} />
        <Route path="/team-communications" element={<TeamCommunications profile={profile} />} />
        <Route path="/roles" element={<RolesConfig profile={profile} />} />
        <Route path="/entitlements" element={<Entitlements profile={profile} />} />
        <Route path="/session-log" element={<SessionLog profile={profile} />} />
        <Route path="/import" element={<ImportDashboard />} />
        <Route path="/import/customers" element={<CustomerImport profile={profile} />} />
        <Route path="/import/properties" element={<PropertyImport profile={profile} />} />
        <Route path="/import/jobs" element={<JobImport profile={profile} />} />
        <Route path="/import/services-pricebook" element={<PricebookImport profile={profile} />} />
        <Route path="/import/parts-catalog" element={<PartsCatalogImport profile={profile} />} />
        <Route path="/import/filter-pricebook" element={<FilterPricebookImport profile={profile} />} />
        <Route path="/filter-orders" element={<FilterOrders profile={profile} />} />
        <Route path="/filter-subscriptions" element={<FilterSubscriptions profile={profile} />} />
        <Route path="/import/vendor-prices" element={<VendorPriceImport profile={profile} />} />
        <Route path="/import/systems-pricebook" element={<EquipmentImport profile={profile} />} />
        <Route path="/import/tools" element={<ToolsImport profile={profile} />} />
        <Route path="/calendar" element={<Calendar profile={profile} />} />
        <Route path="/call" element={<CallConsole profile={profile} />} />
        <Route path="/service-requests" element={<ServiceRequests profile={profile} />} />
        <Route path="/dispatch-map" element={<DispatchMap profile={profile} />} />
        <Route path="/pricebook" element={<Pricebook profile={profile} segment="residential" />} />
        <Route path="/pricebook-commercial" element={<Pricebook profile={profile} segment="commercial" />} />
        <Route path="/pricebook-duct-cleaning" element={<DuctPricebook profile={profile} />} />
        <Route path="/systems-pricebook" element={<SystemsPricebook profile={profile} />} />
        <Route path="/time-and-materials" element={<TimeMaterials profile={profile} />} />
        <Route path="/filter-pricebook" element={<FilterPricebookImport profile={profile} />} />
        <Route path="/projects" element={<Projects profile={profile} />} />
        <Route path="/features" element={<FeatureDirectory profile={profile} />} />
        <Route path="/training" element={<Training profile={profile} />} />
        <Route path="/special-features" element={<SpecialFeatures profile={profile} />} />
        <Route path="/system-estimate-setup" element={<SystemEstimateSetup profile={profile} />} />
        <Route path="/estimate-app-setup" element={<EstimateAppSetup profile={profile} />} />
        <Route path="/pm-checklists" element={<PMChecklists profile={profile} />} />
        <Route path="/discount-catalog" element={<DiscountCatalog profile={profile} />} />
        <Route path="/maintenance-tiers" element={<MaintenanceAgreementTiers profile={profile} />} />
        <Route path="/checklists" element={<ChecklistTemplates profile={profile} />} />
        <Route path="/maintenance-agreements" element={<MaintenanceAgreements profile={profile} />} />
        <Route path="/maintenance-due" element={<MaintenanceDue profile={profile} />} />
        <Route path="/maintenance-dashboard" element={<MaintenanceDashboard profile={profile} />} />
        <Route path="/invoice/:jobId" element={<DuctOr kind="invoice" profile={profile}><Invoice profile={profile} /></DuctOr>} />
        <Route path="/estimate/:jobId" element={<DuctOr kind="estimate" profile={profile}><Estimate profile={profile} /></DuctOr>} />
        <Route path="/system-estimate/:jobId" element={<SystemEstimate profile={profile} />} />
        <Route path="/system-estimate-p/:estimateId" element={<SystemEstimate profile={profile} />} />
        <Route path="/system-estimate-guided/:estimateId" element={<GuidedSystemEstimate profile={profile} />} />
        <Route path="/duct-estimate-guided/:estimateId" element={<GuidedDuctEstimate profile={profile} />} />
        <Route path="/new-system-estimate" element={<NewSystemEstimate profile={profile} type="system" />} />
        <Route path="/new-estimate" element={<NewSystemEstimate profile={profile} />} />
        <Route path="/estimate-doc/:estimateId" element={<EstimateDoc profile={profile} />} />
        <Route path="/estimates" element={<Estimates profile={profile} />} />
        <Route path="/system-estimates" element={<SystemEstimates profile={profile} />} />
        <Route path="/home" element={<CommandCenter profile={profile} />} />
        <Route path="/financials" element={<FinancialsDash profile={profile} />} />
        <Route path="/admin" element={<AdminDash profile={profile} />} />
        <Route path="/operations" element={<OperationsDashboard profile={profile} />} />
        <Route path="/warranty-registrations" element={<WarrantyRegistrations profile={profile} />} />
        <Route path="/warranty-registration-links" element={<WarrantyRegistrationLinks profile={profile} />} />
        <Route path="/new-followup-estimate" element={<NewFollowupEstimate profile={profile} />} />
        <Route path="/invoices" element={<Invoices profile={profile} />} />
        <Route path="/payments-to-confirm" element={<Navigate to="/invoices?tab=confirm" replace />} />
        <Route path="/financing-options" element={<FinancingOptions profile={profile} />} />
        <Route path="/financing-central" element={<FinancingCentral profile={profile} />} />
        <Route path="/payouts" element={<Payouts profile={profile} />} />
        <Route path="/financing-directory" element={<FinancingDirectory profile={profile} />} />
       {/* Inventory & Fleet Management — standard for all non-tech users */}
       {profile.role !== 'tech' && [...ELEMENTS_ROUTES, ...ELEMENTS_FLEET_ROUTES, ...REFRIGERANT_ROUTES, ...SUPPLIES_ROUTES].map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {/* Commercial Projects — add-on module, gated by the commercial_projects entitlement */}
        {profile.role !== 'tech' && hasFeature(profile, COMMERCIAL_FEATURE) && COMMERCIAL_ROUTES.map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {/* Tools Management — optional module, gated by entitlement */}
        {(profile.role === 'super_admin' || profile.toolsEntitled) && TOOLS_ROUTES.map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {/* Human Resources — full module. HR implies payroll access (superset). */}
        {(profile.role === 'super_admin' || profile.hrEntitled) && REWARDS_HR_ROUTES.map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {/* Payroll (+ Certified Payroll) — standalone module for smaller orgs, also included with HR. */}
        {(profile.role === 'super_admin' || profile.payrollEntitled || profile.hrEntitled) && [...REWARDS_PAYROLL_ROUTES, ...REWARDS_CERT_ROUTES].map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {/* Payroll-only orgs (no HR) still need the employee pay/tax/direct-deposit
            profile to run payroll, so mount the Employees record for them too. */}
        {(profile.payrollEntitled && !profile.hrEntitled && profile.role !== 'super_admin') && (
          <Route path="/rewards/employees" element={<HrEmployees profile={profile} />} />
        )}
        {/* Marketing-HVAC · AI marketing — gated on subscription (super admin) or entitlement */}
        {(profile.role === 'super_admin' || profile.marketingEntitled) && MARKETING_ROUTES.map((r) => (
          <Route key={r.path} path={r.path} element={<r.Component profile={profile} />} />
        ))}
        {profile.role === 'super_admin' && (
          <Route path="/signal-box" element={<SignalBox profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/announcements" element={<Announcements />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/website-announcement" element={<WebsiteAnnouncement profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/organizations" element={<Organizations />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/subscriber-watch" element={<SubscriberWatch profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/app-feedback" element={<PlatformAppFeedback profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/website-videos" element={<SiteVideos profile={profile} />} />
        )}
        {(profile.role === 'super_admin' || profile.role === 'org_admin') && (
          <Route path="/website-visitors" element={<WebsiteVisitors profile={profile} />} />
        )}
        {(profile.role === 'super_admin' || profile.role === 'org_admin') && (
          <Route path="/website-articles" element={<WebsiteArticles profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/field-suggestions" element={<FieldSuggestions profile={profile} />} />
        )}
        {profile.role === 'super_admin' && (
          <Route path="/app-usage" element={<PlatformAppUsage profile={profile} />} />
        )}
        {(profile.role === 'super_admin' || profile.org_id === '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b') && (
          <>
            <Route path="/sales-leads" element={<SalesLeads profile={profile} />} />
            <Route path="/journey-calendar" element={<JourneyCalendar profile={profile} />} />
            <Route path="/team-desk" element={<TeamDesk profile={profile} />} />
            <Route path="/journey-followups" element={<JourneyFollowups profile={profile} />} />
            <Route path="/journey-mail" element={<JourneyMailTriage profile={profile} />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </DeviceSessionGuard>
  )
}

// Domains dedicated to the homeowner portal. On these, the bare address (and any
// non-portal path) serves the customer portal, never the staff app — so the two
// live on separate origins and phones treat them as separate installed apps.
const PORTAL_HOSTS = ['portal.journey-hvac.app', 'air-careconnect.app']
// Dedicated employee-portal domains. Empty for now; add e.g. 'my.journey-hvac.app'
// once the subdomain is set up in Vercel/DNS and it will serve the portal on its own.
const EMPLOYEE_PORTAL_HOSTS = []

export default function App() {
  const host = typeof window !== 'undefined' ? window.location.hostname : ''
  const isPortalHost = PORTAL_HOSTS.includes(host)
  const isEmployeeHost = EMPLOYEE_PORTAL_HOSTS.includes(host)
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/view-invoice/:invoiceId" element={<PublicInvoice />} />
        <Route path="/view-report/:runId" element={<PublicChecklistReport />} />
        <Route path="/track/:token" element={<PublicTrack />} />
        <Route path="/feedback/:token" element={<PublicFeedback />} />
        <Route path="/unsubscribe/:id" element={<PublicUnsubscribe />} />
        <Route path="/sms-signup" element={<SmsOptIn />} />
        <Route path="/sms-policy" element={<SmsPolicy />} />
        <Route path="/optout/:token" element={<OutreachOptOut />} />
        <Route path="/join-plan/:propertyId" element={<JoinPlan />} />
        <Route path="/pay/:token" element={<PayJourney />} />
        <Route path="/r/:token" element={<ServiceHub />} />
        <Route path="/refer/:code" element={<PublicReferral />} />
        <Route path="/apply/:token" element={<PublicApply />} />
        <Route path="/a/:token" element={<ServiceApproval />} />
        <Route path="/portal/*" element={<PortalGate><CustomerPortal /></PortalGate>} />
        <Route path="/employee/*" element={<EmployeePortal />} />
        {isPortalHost && <Route path="/" element={<GetAirCareHome />} />}
        {!isPortalHost && <Route path="/get" element={<GetJourneyApp />} />}
        <Route path="*" element={isPortalHost ? <Navigate to="/portal" replace /> : isEmployeeHost ? <Navigate to="/employee" replace /> : <AuthenticatedApp />} />
      </Routes>
    </BrowserRouter>
  )
}
