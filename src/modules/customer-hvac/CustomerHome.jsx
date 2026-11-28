import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import { displayBrandName } from './brand'
import { QuincyNotices } from './QuincyBits'
import { useT, LangToggle } from './i18n'

function Ic({ d }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  )
}
const I = {
  book: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18M12 13v5M9.5 15.5h5" /></>,
  schedule: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></>,
  plan: <><path d="M9 12l2 2 4-4" /><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z" /></>,
  quincy: <><path d="M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1H9l-4 4v-4H4a1 1 0 01-1-1V6a1 1 0 011-1z" /><path d="M8 10h.01M12 10h.01M16 10h.01" /></>,
  equip: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  filter: <><path d="M3 5h18l-7 8v6l-4-2v-4z" /></>,
  records: <><path d="M6 2h9l5 5v13a1 1 0 01-1 1H6a1 1 0 01-1-1V3a1 1 0 011-1z" /><path d="M14 2v6h6M9 13h6M9 17h6" /></>,
  reports: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3a1 1 0 011-1h4a1 1 0 011 1v1" /><path d="M8 14l2-2.5 2 4 2-5" /></>,
  pin: <><path d="M12 21s-7-5.2-7-11a7 7 0 0114 0c0 5.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  phone: <><path d="M4 4h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A17 17 0 013 6a2 2 0 012-2z" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8a1 1 0 001 1h12a1 1 0 001-1v-8M12 8v13" /><path d="M12 8S10.5 3 8 3a2.5 2.5 0 000 5h4zM12 8s1.5-5 4-5a2.5 2.5 0 010 5h-4z" /></>,
}

// Home = the customer's OWN home photo, their ID card, then the feature menu.
// "This is about you." Street View fills the hero automatically once a Google
// Maps key is set (VITE_GOOGLE_MAPS_KEY); until then it falls back to the sky.
export default function CustomerHome({ customer, org, properties, activePropertyId, setActivePropertyId }) {
  const nav = useNavigate()
  const t = useT()
  const prop = properties.find((p) => p.id === activePropertyId) || properties[0]
  const [pendingReq, setPendingReq] = useState(0)
  const [refer, setRefer] = useState(null)
  useEffect(() => { supabase.from('service_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending').then(({ count }) => setPendingReq(count || 0)) }, [])
  // "Refer a friend" shows only when this customer's company has turned it on.
  useEffect(() => { supabase.rpc('portal_referral_info').then(({ data }) => setRefer(data?.enabled ? data : null), () => {}) }, [])
  const name = [customer.first_name, customer.last_name].filter(Boolean).join(' ') || customer.display_name || t('Your account')
  const initials = ((customer.first_name || customer.display_name || '?')[0] + (customer.last_name ? customer.last_name[0] : '')).toUpperCase()

  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY
  const addr = prop ? [prop.street_address, prop.city, prop.state, prop.zip].filter(Boolean).join(', ') : ''
  const heroBg = key && addr
    ? `url(https://maps.googleapis.com/maps/api/streetview?size=760x420&location=${encodeURIComponent(addr)}&key=${key})`
    : 'linear-gradient(135deg,#5EA6E6 0%,#3E86D0 55%,#00B0F0 100%)'

  const feats = [
    { k: 'equip', tone: '', label: t('See My Equipment Details'), sub: t('Your system, warranties & coverage at a glance'), to: '/portal/equipment' },
    { k: 'schedule', tone: '', label: t('My Upcoming Appointments'), sub: t('Visits booked in the next 30 days'), to: '/portal/appointments' },
    { k: 'book', tone: '', label: t('Schedule My Appointment'), sub: t('Repair, tune-up, or estimate — booked in a minute'), to: '/portal/schedule' },
    { k: 'plan', tone: 'pm', label: t('Preventive Maintenance'), sub: t('Protect your comfort, avoid surprise breakdowns'), to: '/portal/plan' },
    { k: 'records', tone: '', label: t('Access My Service Records'), sub: t('Every visit, invoice & estimate in one place'), to: '/portal/records' },
    { k: 'reports', tone: '', label: t('View My Service Reports'), sub: t('Your maintenance reports & system health'), to: '/portal/reports' },
    { k: 'filter', tone: '', label: t('Order My AC Filters'), sub: t('The exact filter for your system, delivered'), to: '/portal/filters' },
    { k: 'quincy', tone: 'q', label: t('Ask Quincy: Why?'), sub: t('Your AI helper for anything about your home’s air'), to: '/portal/quincy' },
  ]
  if (refer) feats.splice(3, 0, { k: 'gift', tone: 'gift', label: t('Refer a Friend — Get {amount}', { amount: '$' + Number(refer.amount).toLocaleString() }), sub: t('Share your link. When they become a customer, you’re rewarded'), to: '/portal/refer' })

  return (
    <>
      <div className="cp-hero">
        <div className="cp-heroimg" style={{ backgroundImage: heroBg }} />
        {/* The customer's OWN contractor — every company's customers see that company's name. */}
        <div className="cp-brandtag">
          {org?.logo_url && <img src={org.logo_url} alt="" style={{ height: 22, width: 'auto', verticalAlign: 'middle', marginRight: 8, borderRadius: 4 }} />}
          {(displayBrandName(org?.name) || t('Your Home')).toUpperCase()}
        </div>
        <LangToggle className="cp-lang-hero" />
        <button className="cp-hero-signout" onClick={() => supabase.auth.signOut()}>{t('Sign Out')}</button>
        <div className="cp-yourhome">{t('YOUR HOME')}</div>
      </div>

      <div className="cp-idcard">
        <div className="cp-idhead">
          <div className="cp-avatar">{initials}</div>
          <div className="cp-nm">{name}</div>
          <button className="cp-editbtn" onClick={() => nav('/portal/profile')}>{t('Edit')}</button>
        </div>
        {prop && (
          <div className="cp-idrow"><Ic d={I.pin} /><div>{[prop.street_address, prop.unit].filter(Boolean).join(' ')}{(prop.city || prop.state || prop.zip) && <><br />{[prop.city, prop.state].filter(Boolean).join(', ')} {prop.zip}</>}</div></div>
        )}
        {customer.primary_phone && <div className="cp-idrow"><Ic d={I.phone} /><div>{customer.primary_phone}</div></div>}
        {customer.email_1 && <div className="cp-idrow"><Ic d={I.mail} /><div>{customer.email_1}</div></div>}
      </div>

      {properties.length > 1 && (
        <div className="cp-propswitch">
          <div className="cp-propswitch-label">{t('Managing property')}</div>
          <div className="cp-propswitch-chips">
            {properties.map((pp) => (
              <button key={pp.id} className={'cp-propchip' + (pp.id === (prop?.id) ? ' on' : '')} onClick={() => setActivePropertyId(pp.id)}>
                {[pp.street_address, pp.unit].filter(Boolean).join(' ') || t('Property')}
              </button>
            ))}
          </div>
        </div>
      )}

      {pendingReq > 0 && (
        <button className="cp-reqbanner" onClick={() => nav('/portal/requests')}>
          🔔 {t(pendingReq > 1 ? '{n} service requests need your approval →' : '{n} service request needs your approval →', { n: pendingReq })}
        </button>
      )}

      <QuincyNotices />

      <div className="cp-sec">{t('How can we help?')}</div>
      <div className="cp-feats">
        {feats.map(f => (
          <button key={f.k} className="cp-feat" onClick={() => nav(f.to)}>
            <div className={'cp-fic ' + f.tone}><Ic d={I[f.k]} /></div>
            <div className="cp-ftext"><b>{f.label}</b><span>{f.sub}</span></div>
            <div className="cp-fchev">›</div>
          </button>
        ))}
      </div>
    </>
  )
}
