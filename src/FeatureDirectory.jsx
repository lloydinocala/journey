import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { buildSections } from './Layout'
import { can } from './utils/permissions'
import { pathAllowed, PACKAGE_ROUTES } from './utils/packages'
import { hasFeature } from './utils/entitlements'
import { supabase } from './utils/supabase'

// Feature Directory — a flat, A–Z, searchable index of every feature in the app,
// showing how to reach it from Home (navigation heading → page) plus a direct
// link. Generated from the live navigation tree (buildSections), so it stays in
// sync automatically as features are added, renamed, or moved.
//
// EXTRA_FEATURES covers real pages that are reached some other way than the
// left menu (top bar, dashboard tiles, the Data Station hub, the +New menu, the
// Field App) — without them the directory silently missed those features.
const isOffice = (p) => p?.role !== 'tech'
const isOwner = (p) => p?.role === 'super_admin' || p?.role === 'org_admin'
const isFieldAdmin = (p) => isOwner(p) || !!p?.is_field_supervisor
const isJourneyStaff = (p) => p?.role === 'super_admin' || p?.org_id === '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'

const EXTRA_FEATURES = [
  // Office pages reached outside the left menu
  { feature: 'Home Dashboard', heading: 'Top bar', page: 'Command Center tab', path: '/home', show: isOffice },
  { feature: 'Operations Dashboard', heading: 'Top bar', page: 'Command Center tab → KPIs → Operations', path: '/operations', show: isOffice },
  { feature: 'To-Do List', heading: 'Train Station', page: 'Dispatch Station → Calendar (To-Do tile)', path: '/to-do', show: isOffice },
  { feature: 'New Estimate (any kind, job optional)', heading: '+New menu', page: 'New Estimate', path: '/new-estimate', show: isOffice },
  { feature: 'New System Estimate', heading: '+New menu', page: 'New System Estimate', path: '/new-system-estimate', show: isOffice },
  { feature: 'New System Sales Visit (salesperson visit, estimate, approve, deposit, permit)', heading: '+New menu', page: 'Calendar, Call Console or Jobs → + New → New System Sales Visit', path: '/calendar', show: isOffice },
  { feature: 'Follow-up Estimate', heading: '+New menu', page: 'Follow-up Estimate', path: '/new-followup-estimate', show: isOffice },
  // Data Station importers (cards on the Import Hub)
  { feature: 'Import Customers', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/customers', show: isOffice },
  { feature: 'Import Properties', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/properties', show: isOffice },
  { feature: 'Import Jobs', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/jobs', show: isOffice },
  { feature: 'Import Services Pricebook', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/services-pricebook', show: isOffice },
  { feature: 'Import Systems Pricebook', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/systems-pricebook', pkg: 'system_sales', show: isOffice },
  { feature: 'Import Vendor Price File', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/vendor-prices', pkg: 'inventory_fleet', show: isOffice },
  { feature: 'Import Parts Catalog', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/parts-catalog', pkg: 'inventory_fleet', show: isOffice },
  { feature: 'Import Tools', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/tools', pkg: 'inventory_fleet', show: isOffice },
  { feature: 'Import Filter Price Book', heading: 'Train Station', page: 'Data Station → Import Hub', path: '/import/filter-pricebook', pkg: 'maintenance', show: isOffice },
    // Estimates, payments and setup reached from inside other pages
  { feature: 'Guided System Estimate (walk the customer through, real prices)', heading: '+New menu', page: 'New Estimate → New System → Create & Start Guided Estimate', path: '/new-system-estimate', show: isOffice },
  { feature: 'Guided Duct Cleaning Estimate', heading: '+New menu', page: 'New Estimate → Duct Cleaning → Create & Start Guided Estimate', path: '/new-estimate', pkg: 'duct_cleaning', show: isOffice },
  { feature: 'Payments to Confirm (release installs to the calendar)', heading: 'Train Station', page: 'Jobs & Customers → Invoices → Payments to Confirm tab', path: '/invoices?tab=confirm', show: isOffice },
  { feature: 'Duct Cleaning App Settings', heading: 'Train Station', page: 'Data Station → Estimate App Setup → Duct Cleaning App', path: '/estimate-app-setup', pkg: 'duct_cleaning', show: isOwner },
  { feature: 'Estimate App — What\u2019s Included, Price Adders & Brand Logos', heading: 'Train Station', page: 'Data Station → Estimate App Setup', path: '/estimate-app-setup', pkg: 'system_sales', show: isOwner },
  { feature: 'Online Booking Rules (install & duct cleaning dates)', heading: 'Admin', page: 'Settings → Dispatch → Online booking rules', path: '/settings?section=dispatch', show: isOwner },
  { feature: 'Business Hours & Holidays', heading: 'Admin', page: 'Settings → Dispatch → Business hours', path: '/settings?section=dispatch', show: isOwner },
  { feature: 'Card Payments (Stripe) & Payouts Setup', heading: 'Admin', page: 'Settings → Financials', path: '/settings?section=financials', show: isOwner },
  { feature: 'Payroll Provider Export (Gusto / ADP files)', heading: 'WorkForce', page: 'Payroll → Prepare Payroll → Send to your payroll provider', path: '/rewards/payroll/prepare#export', pkg: 'workforce', show: isOwner },
  { feature: 'Texting Receptionist (answers and books by text)', heading: 'Admin', page: 'Settings → AI Agents → Texting receptionist', path: '/settings?section=agents', show: isOwner },
  { feature: 'Missed-Call Text-Back', heading: 'Admin', page: 'Settings → AI Agents → Missed-call text-back', path: '/settings?section=agents#missed-call', show: isOwner },
  { feature: 'Website Talk to Us & Text Us Buttons', heading: 'Admin', page: 'Settings → AI Agents → Your website', path: '/settings?section=agents#website', show: isOwner },
  { feature: 'Text Us QR Codes (signs, trucks, stickers)', heading: 'Admin', page: 'Settings → AI Agents → Text us QR code', path: '/settings?section=agents#qr', show: isOwner },
  { feature: 'Vendors & Suppliers (brands you install, nearest distributor branch)', heading: 'Admin', page: 'Settings → Vendors & Suppliers', path: '/settings?section=suppliers', show: isOwner },
  { feature: 'QuickBooks Connection', heading: 'Admin', page: 'Settings → Financials → QuickBooks', path: '/settings?section=financials', show: isOwner },
  // Field App (opened from the "Field App" button at the bottom of the menu)
  { feature: 'Field App — Job Cards', heading: 'Field App', page: 'Job Cards', path: '/tech', show: isOwner },
  { feature: 'Field App — Schedule', heading: 'Field App', page: 'Schedule tab', path: '/tech/schedule', show: isOwner },
  { feature: 'The Tower', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/tower', show: isOwner },
  { feature: 'Field Cycle Count', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/cycle-counts', pkg: 'inventory_fleet', show: isOwner },
  { feature: 'Receiving', heading: 'Field App', page: 'Supervisor Tools', path: '/receiver', show: (p) => isFieldAdmin(p) && can(p, 'access_receiver') },
  { feature: 'Field New Job', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/new-job', show: isOwner },
  { feature: 'Field Estimate (any kind, job optional)', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/new-estimate', show: isOwner },
  { feature: 'Field New System Sales Visit', heading: 'Field App', page: 'Call Console → +Add, or New Job → New System Sales Visit', path: '/tech/new-sales-visit', show: isOwner },
  { feature: 'Field Follow-up Estimate', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/new-followup-estimate', show: isOwner },
  { feature: 'Field System Estimate', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/new-system-estimate', show: isOwner },
  { feature: 'Field Guided Duct Cleaning Estimate', heading: 'Field App', page: 'Supervisor Tools → New Estimate → Duct Cleaning', path: '/tech/new-estimate', pkg: 'duct_cleaning', show: isOwner },
  { feature: 'Chat with Quincy', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/apollo', show: isOwner },
  { feature: 'Field Manual', heading: 'Field App', page: 'Supervisor Tools', path: '/tech/manual', show: isOwner },
  { feature: 'My Records (Pay & Benefits)', heading: 'Field App', page: 'Header → My Records', path: '/my', show: isOwner },
  { feature: 'Field App Settings', heading: 'Field App', page: 'Header → Settings', path: '/tech/settings', show: isOwner },
  { feature: 'Share the Journey App (QR code for new hires)', heading: 'Field App', page: 'Settings → bottom of the page', path: '/tech/settings#share', show: isFieldAdmin },
  // Field Management — the owner / supervisor phone home screen
  { feature: 'Field Management (phone home screen)', heading: 'Field App', page: 'Field Management', path: '/tech/field', show: isFieldAdmin },
  { feature: 'Field Inbox (texts, bookings, approvals, payments)', heading: 'Field App', page: 'Field Management → Inbox', path: '/tech/field/inbox', show: isFieldAdmin },
  { feature: 'Field Call Console', heading: 'Field App', page: 'Field Management → Call Console', path: '/tech/field/calls', show: isFieldAdmin },
  { feature: 'Field Call Logs (call-backs & follow-ups)', heading: 'Field App', page: 'Field Management → Admin → Call Logs', path: '/tech/field/call-logs', show: isFieldAdmin },
  { feature: 'Field +Add (job, estimate or customer from a call)', heading: 'Field App', page: 'Field Management → Call Console → +Add', path: '/tech/field/add', show: isFieldAdmin },
  { feature: 'Field Calendar (day by the hour, late jobs)', heading: 'Field App', page: 'Field Management → Calendar', path: '/tech/field/calendar', show: isFieldAdmin },
  { feature: 'Field Jobs & Job Cards', heading: 'Field App', page: 'Field Management → Jobs & Job Cards', path: '/tech/field/jobs', show: isFieldAdmin },
  { feature: 'Field Customers', heading: 'Field App', page: 'Field Management → Customers', path: '/tech/field/customers', show: isFieldAdmin },
  { feature: 'Field Estimates (follow up, record a yes, make the job)', heading: 'Field App', page: 'Field Management → Estimates', path: '/tech/field/estimates', show: isFieldAdmin },
  { feature: 'Field Money (owed, paid, deposits)', heading: 'Field App', page: 'Field Management → Money', path: '/tech/field/money', show: isFieldAdmin },
  { feature: 'Credits & Expenses (scan receipts)', heading: 'Field App', page: 'Field Management → Credits & Expenses', path: '/tech/field/expenses', show: isFieldAdmin },
  { feature: 'Field WorkForce — Team & Hours', heading: 'Field App', page: 'Field Management → WorkForce', path: '/tech/field/workforce', show: isFieldAdmin },
  { feature: 'Field Admin', heading: 'Field App', page: 'Field Management → Admin', path: '/tech/field/admin', show: isOwner },
  { feature: 'Field Setup Checklist', heading: 'Field App', page: 'Field Management → Admin → Setup Checklist', path: '/tech/field/admin/setup', show: isOwner },
  { feature: 'Field Jobs Summary', heading: 'Field App', page: 'Field Management → Admin → Jobs Summary', path: '/tech/field/admin/jobs-summary', show: isOwner },
  { feature: 'Field Jobs Profitability', heading: 'Field App', page: 'Field Management → Admin → Jobs Profitability', path: '/tech/field/admin/job-profit', show: isOwner },
  { feature: 'Field Period Profitability', heading: 'Field App', page: 'Field Management → Admin → Period Profitability', path: '/tech/field/admin/period-profit', show: isOwner },
  { feature: 'Field Prepare Payroll', heading: 'Field App', page: 'Field Management → Admin → Prepare Payroll', path: '/tech/field/admin/payroll', show: isOwner },
  { feature: 'Field Y-T-D Payroll', heading: 'Field App', page: 'Field Management → Admin → Y-T-D Payroll', path: '/tech/field/admin/ytd', show: isOwner },
  { feature: 'Field Mileage (odometer & monthly miles)', heading: 'Field App', page: 'Field Management → Admin → Mileage', path: '/tech/field/admin/mileage', show: isOwner },
  { feature: 'Field Edit Pricebook', heading: 'Field App', page: 'Field Management → Admin → Edit Pricebook', path: '/tech/field/admin/pricebook', show: isOwner },
  { feature: 'Field Business Hours', heading: 'Field App', page: 'Field Management → Admin → Business Hours', path: '/tech/field/admin/hours', show: isOwner },
  { feature: 'Field Job Types', heading: 'Field App', page: 'Field Management → Admin → Job Types', path: '/tech/field/admin/job-types', show: isOwner },
  { feature: 'Field Company Profile', heading: 'Field App', page: 'Field Management → Admin → Company Profile', path: '/tech/field/admin/company', show: isOwner },
  { feature: 'Import Phone Contacts', heading: 'Field App', page: 'Field Management → Admin → Import Phone Contacts', path: '/tech/field/admin/contacts', show: isOwner },
  { feature: 'Field Feedback', heading: 'Field App', page: 'Field Management → Admin → Feedback', path: '/tech/field/admin/feedback', show: isOwner },
  { feature: 'Phone Setup (caller ID & permissions)', heading: 'Field App', page: 'Field Management → ☰ menu → Phone Setup', path: '/tech/field/phone-setup', show: isFieldAdmin },
  // Journey Platform reps (Journey's own staff)
  { feature: 'My Day (Journey reps: call leads from your phone)', heading: 'Field App', page: 'Field Management → My Day', path: '/tech/field/my-day', show: isJourneyStaff },
  { feature: 'Trade Show Screen (Clara calls live)', heading: 'Journey Platform', page: 'Opened by web address only: /show', path: '/show', show: (p) => p?.role === 'super_admin' },
  { feature: 'Demo Zoom Link (sent in confirmations & reminders)', heading: 'Journey Platform', page: 'Sales & Scheduling → Journey Calendar → 🎥 Demo Zoom link', path: '/journey-calendar', show: (p) => p?.role === 'super_admin' },
  { feature: 'Prospecting (every Florida HVAC contractor, AI outreach with approval)', heading: 'Journey Platform', page: 'Sales & Scheduling → Prospecting', path: '/marketing/prospecting', show: (p) => p?.role === 'super_admin' },
  { feature: 'Email a Prospect from Journey (confirmations, AI-written emails)', heading: 'Journey Platform', page: 'Sales & Scheduling → Demo Requests & Sales → click an email address', path: '/sales-leads', show: isJourneyStaff },
  { feature: 'My Scorecard (Journey reps)', heading: 'Field App', page: 'Field Management → Scorecard', path: '/tech/field/scorecard', show: isJourneyStaff },
]

// Extra search words so people find a feature by what they call it, not only its name.
const SEARCH_WORDS = {
  '/lead-board': 'leads pipeline sales prospects new callers referrals facebook google won lost win rate lead sources',
  '/analyst': 'business review weekly review insights kpi numbers coach analyst how is my business doing',
  '/rewards/payroll/prepare#export': 'gusto adp payroll provider export paydata payroll company',
  '/settings?section=agents': 'clara ai receptionist texting sms text booking agent quiet hours',
  '/settings?section=agents#missed-call': 'missed calls text back hang up voicemail lost calls',
  '/settings?section=agents#website': 'website widget clara talk to us text us web call chat',
  '/settings?section=agents#qr': 'qr code sticker sign truck yard sign print text us',
  '/agent-inbox': 'ai agents drafts approvals follow-ups collections reminders',
  '/app-customers': 'spanish español espanol idioma language bilingual english spanish toggle customer app portal latino hispanic who has the app customer app installs signed in notifications app adoption',
  '/tech': 'suggest an idea send a suggestion $50 reward job card how to fill out training new tech red blue incomplete complete walkthrough coach start to finish recorded calls texts offline no signal no service attic crawlspace basement rural paperless load my day sync outbox stop my time still red quincy coach me on these',
  '/journey-phone': 'softphone soft phone phone system voip business phone calls keypad headset dialer call recording voicemail ring office phone journey phone',
  '/customer-app-messages': 'push notifications customer app messages birthday weather christmas offers news air care home send to customers',
  '/customer-feedback': 'customer feedback ratings comments reviews from the app',
  '/estimate-app-setup': 'estimate app setup whats included price adders brand logos duct cleaning app online estimate',
  '/known-contacts': 'known others contacts salesman friends family not a customer',
  '/financials': 'financials accounts receivable a/r aging collected billed who owes past due',
  '/financing-central': 'financing lenders loans financed jobs pipeline join a lender',
  '/settings?section=suppliers': 'distributor supply house supplier vendor order equipment brands nearest branch johnstone ferguson gemaire carrier enterprise baker trane rheem goodman daikin lennox',
  '/tech/new-sales-visit': 'sales visit new system replacement quote salesperson comfort advisor sales appointment',
  '/settings': 'settings collections payment reminders past due dunning business hours branding job types',
  '/field-suggestions': 'field app suggestions ideas feature requests technician suggestion reward pay $50 cash app venmo zelle quincy review duplicate already in journey worth building',
  '/marketing/sequences': 'email sequences drip campaign automatic follow up emails estimate follow up thank you email review request maintenance plan email lead nurture autoresponder unsubscribe',
  '/marketing/prospecting': 'prospecting prospects outbound cold email lead generation sellbird contractors dbpr license list florida hvac companies counties do not contact opt out unsubscribe pipeline',
  '/sales-leads': 'delete demo delete booking test demo sales leads demo requests clara texting text qr trade show lead follow up email draft quincy texting approval watch twilio 844 toll free registration',
  '/journey-calendar': 'journey calendar demo calendar schedule demos onboarding setup call vendor appointment outside appointment admin calendar customer calendar private drag drop demo requests to schedule zoom in person reminders confirmations just tell it ai booking',
  '/organizations': 'subscribers subscriber companies orgs organizations accounts tenants',
  '/subscriber-watch': 'subscriber health churn activity at risk usage watch',
  '/entitlements': 'plans tiers pricing packages features unlock entitlements subscription',
  '/website-visitors': 'website traffic visitors analytics booking page conversions where from journey-hvac.com stats',
  '/website-videos': 'website videos journey-hvac.com demo videos tour',
  '/website-announcement': 'website banner announcement journey-hvac.com',
  '/announcements': 'announce to subscribers banner message all orgs blue bar',
  '/journey-followups': 'journey follow ups to do call back send info vendor support issues',
  '/journey-mail': 'quincy inbox sort mail@journey-hvac.com email triage',
  '/team-desk': 'team desk lead assignment assign leads round robin speed to lead first call on shift spanish rep onboarding training go live scorecards sales team reps',
  '/team': 'temp password temporary password reset password locked out cannot sign in invite new employee force sign out',
  '/tech/settings#share': 'qr code share app download app install new hire new employee app store google play get the app link',
  '/tech/field/expenses': 'expenses credits receipt scan receipt return refund category chart of accounts job cost vendor bookkeeping',
  '/tech/field/workforce': 'temp password reset password invite employee hours overtime pay week labor cost archive force sign out',
  '/tech/field/money': 'owed who owes receivables paid in person cash check deposits stripe payouts',
  '/tech/field/admin/setup': 'getting started setup checklist texting number card payments email sender pricebook',
  '/tech/field/my-day': 'my day call leads on shift demo outcome call back rep',
  '/referrals': 'referral refer a shop refer a friend reward credit gift bonus word of mouth qr customer referrals',
}
const searchWords = (path) => SEARCH_WORDS[path] || ''

export function flattenNav(sections, profile) {
  const isSuper = profile?.role === 'super_admin'
  const allowed = (n) => (n.super ? isSuper : (!n.perm || isSuper || can(profile, n.perm)))
  const rows = []
  const add = (feature, heading, page, path, isDash = false) => {
    if (feature && path) rows.push({ feature, heading, page, path, isDash })
  }
  for (const section of sections) {
    const heading = section.label
    if (section.path && !section.children) { add(section.label, heading, '—', section.path); continue }
    if (section.dash) add(section.label, heading, 'Overview', section.dash, true)
    // Walk every level (stations → groups → pages); the page column shows the trail below the heading.
    const walk = (nodes, trail) => {
      for (const child of nodes || []) {
        if (child.header || !allowed(child)) continue
        if (child.children) {
          const t = [...trail, child.label]
          if (child.dash) add(child.label, heading, t.join(' → '), child.dash, true)
          walk(child.children, t)
        } else {
          // A page sitting directly under a heading has no sub-page of its own.
          add(child.label, heading, trail.length ? trail.join(' → ') : '—', child.path)
        }
      }
    }
    walk(section.children, [])
  }
  // Extras follow the subscription too: only pages this account can open.
  for (const x of EXTRA_FEATURES) {
    if (!x.show(profile)) continue
    if (x.pkg && !hasFeature(profile, x.pkg)) continue
    if (!pathAllowed(profile, x.path)) continue
    add(x.feature, x.heading, x.page, x.path)
  }

  // One row per destination: when a group's overview lands on the same page as
  // one of its own items (e.g. "Human Resources" and "HR Dashboard"), keep the
  // item. The group name still appears in the heading/page columns, so search
  // finds it either way.
  const byPath = new Map()
  for (const r of rows) { if (!byPath.has(r.path)) byPath.set(r.path, []); byPath.get(r.path).push(r) }
  const uniq = []
  for (const group of byPath.values()) {
    const items = group.filter((r) => !r.isDash)
    const keep = items.length ? items : group.slice(0, 1)
    const seen = new Set()
    for (const r of keep) { if (!seen.has(r.feature)) { seen.add(r.feature); uniq.push(r) } }
  }
  uniq.sort((a, b) => a.feature.localeCompare(b.feature, undefined, { sensitivity: 'base' }))
  return uniq
}

// Packages this account doesn't have — listed so people know what else Journey can do.
function MoreInJourney({ profile, query }) {
  const [pkgs, setPkgs] = useState([])
  useEffect(() => {
    if (!profile?.org_id || profile.role === 'super_admin') return
    supabase.from('features').select('key, name, description, status, sort_order').eq('kind', 'addon').eq('is_active', true).order('sort_order')
      .then(({ data }) => setPkgs((data || []).filter((p) => !hasFeature(profile, p.key))))
  }, [profile?.org_id, profile?.role, profile?.entitlements])
  const shown = query ? pkgs.filter((p) => `${p.name} ${p.description || ''}`.toLowerCase().includes(query)) : pkgs
  if (!shown.length) return null
  return (
    <div style={{ marginTop: 26 }}>
      <h3 style={{ fontSize: 16, margin: '0 0 4px' }}>More in Journey</h3>
      <p style={{ color: 'var(--mist)', fontSize: 13, margin: '0 0 10px' }}>Packages not in your subscription yet. Open one to see what it does and ask about a free trial.</p>
      <div style={{ display: 'grid', gap: 8, maxWidth: 820 }}>
        {shown.map((p) => {
          const first = (PACKAGE_ROUTES[p.key] || []).find((r) => !r.startsWith('/tech'))
          return (
            <div key={p.key} className="section-card" style={{ padding: '10px 14px', display: 'flex', gap: 12, alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 240 }}>
                <b>{p.name}</b>{p.status === 'planned' && <span style={{ marginLeft: 6, fontSize: 11, color: '#475569', background: '#EEF1F5', borderRadius: 4, padding: '1px 5px' }}>coming</span>}
                {p.description && <div style={{ fontSize: 13, color: 'var(--mist)' }}>{p.description}</div>}
              </div>
              {first && p.status !== 'planned' && <Link to={first} style={{ color: '#2F6BE3', fontWeight: 700, fontSize: 13.5 }}>learn more →</Link>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Download what's on screen (the search applies) as a .csv that opens in Excel or Google Sheets.
function exportCsv(list) {
  const cell = (v) => { const t = String(v == null ? '' : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t }
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const lines = [['Feature', 'Navigation heading', 'Navigation page', 'Link'], ...list.map((r) => [r.feature, r.heading, r.page, origin + r.path])]
  const csv = '\uFEFF' + lines.map((l) => l.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = `feature-directory-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function FeatureDirectory({ profile }) {
  const [q, setQ] = useState('')
  const rows = useMemo(() => flattenNav(buildSections(profile), profile), [profile])
  const query = q.trim().toLowerCase()
  const filtered = query ? rows.filter((r) => `${r.feature} ${r.heading} ${r.page} ${searchWords(r.path)}`.toLowerCase().includes(query)) : rows

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4, flexWrap: 'wrap' }}>
        <h2 className="page-title" style={{ margin: 0 }}>Feature Directory</h2>
        <span className="badge">{rows.length} features</span>
      </div>
      <p style={{ color: 'var(--mist)', fontSize: 13, marginTop: 4, marginBottom: 16 }}>
        Every feature in your Journey subscription, A–Z, with how to reach it from Home and a direct link. Search to jump anywhere.
      </p>
      <input type="text" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search features — e.g. “invoice”, “payroll”, “fleet”…"
        style={{ padding: '10px 12px', width: '100%', maxWidth: 480, marginBottom: 16 }} />
      <button type="button" className="btn" onClick={() => exportCsv(filtered)} disabled={!filtered.length}
        title={query ? 'Export the features that match your search' : 'Export every feature'}
        style={{ marginLeft: 10, marginBottom: 16, verticalAlign: 'top' }}>
        ⬇ Export .csv{query ? ` (${filtered.length})` : ''}
      </button>
      <div style={{ overflowX: 'auto' }}>
        <div className="grid-table" style={{ gridTemplateColumns: '1.4fr 1.2fr 1.3fr 0.6fr', minWidth: 720 }}>
          <div className="grid-cell grid-head">Feature</div>
          <div className="grid-cell grid-head">Navigation heading</div>
          <div className="grid-cell grid-head">Navigation page</div>
          <div className="grid-cell grid-head">Link</div>
          {filtered.map((r, i) => {
            const bg = i % 2 ? 'var(--ink)' : 'var(--panel)'
            return (
              <div key={r.path + r.feature} style={{ display: 'contents' }}>
                <div className="grid-cell" style={{ background: bg, fontWeight: 600 }}>{r.feature}</div>
                <div className="grid-cell" style={{ background: bg }}>{r.heading}</div>
                <div className="grid-cell" style={{ background: bg }}>{r.page}</div>
                <div className="grid-cell" style={{ background: bg }}><Link to={r.path} style={{ color: '#2F6BE3', fontWeight: 700 }}>open →</Link></div>
              </div>
            )
          })}
          {filtered.length === 0 && <div className="grid-cell" style={{ gridColumn: '1 / -1', color: 'var(--mist)' }}>No features match “{q}”.</div>}
        </div>
      </div>
      <MoreInJourney profile={profile} query={query} />
    </div>
  )
}
