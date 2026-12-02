import { supabase } from '../utils/supabase'

// Team Desk — shared pieces for the desktop Team Desk and the field app's My Day / Scorecard.
// Everything is the Journey (Platform) office's own work: sales leads, onboarding new subscribers, follow-ups.
export const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
export const TZ = 'America/New_York'
export const DUTIES = [['sales', 'Sales'], ['success', 'Customer success'], ['support', 'Support'], ['manager', 'Manager']]
export const STAGES = [
  ['signed_up', 'Signed up'], ['setup', 'Account setup'], ['training_booked', 'Training booked'],
  ['training_done', 'Training done'], ['live', 'Live'],
]
export const CHECKLIST = [
  ['welcome', 'Welcome call'], ['company', 'Company info entered'], ['pricebook', 'Pricebook imported'],
  ['texting', 'Texting number registered'], ['team', 'Team invited'], ['training', 'Training sessions held'],
]
export const SOURCES = { clara: 'Clara call', website: 'Website', 'website-signup': 'Website', email: 'Email', phone: 'Phone', manual: 'Entered', trade_show: 'Trade show', referral: 'Referral' }

export const fmtPhone = (s) => { const d = String(s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '' }
export const fmtWhen = (ts) => ts ? new Date(ts).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: TZ }) : ''
export const fmtTime = (ts) => ts ? new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ }) : ''
export const dayET = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
export const minsSince = (ts) => ts ? Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 60000)) : 0
export const minsBetween = (a, b) => (a && b) ? Math.max(0, Math.round((new Date(b) - new Date(a)) / 60000)) : null
export const isOpen = (l) => ['new', 'demo_booked', 'demo_done'].includes(l.status || 'new')
// A lead still waiting for a person to reach it (Clara-booked calls count as reached).
export const isWaiting = (l) => !l.first_contact_at && !l.callback_at && (l.status || 'new') === 'new'

// The people who work the Journey office, plus anyone who could be added.
export async function loadTeam() {
  const [{ data: members }, { data: staff }, { data: settings }] = await Promise.all([
    supabase.from('team_members').select('user_id, duties, languages, on_shift, active, created_at').eq('org_id', JOURNEY_ORG),
    supabase.from('users').select('id, full_name, email, role, phone, is_active').or(`org_id.eq.${JOURNEY_ORG},role.eq.super_admin`),
    supabase.from('team_desk_settings').select('*').eq('org_id', JOURNEY_ORG).maybeSingle(),
  ])
  const people = (staff || []).filter((u) => u.is_active !== false)
  const nameOf = Object.fromEntries(people.map((u) => [u.id, u.full_name || u.email || 'Someone']))
  return { members: (members || []).filter((m) => m.active), staff: people, nameOf, settings: settings || {} }
}

// Last 90 days of numbers for one person (or everyone, keyed by user).
export async function loadScores(userIds) {
  const since = new Date(Date.now() - 90 * 864e5).toISOString()
  const [{ data: leads }, { data: subs }, { data: fus }] = await Promise.all([
    supabase.from('sales_leads').select('id, owner_id, assigned_at, first_contact_at, callback_at, status, created_at, source').in('owner_id', userIds).gte('created_at', since),
    supabase.from('journey_subscriptions').select('id, sales_lead_id, signed_up_at, created_at, canceled_at, plan'),
    supabase.from('journey_followups').select('id, assigned_to, due_date, status, done_at').in('assigned_to', userIds).gte('created_at', since),
  ])
  const leadOwner = {}
  // Subscribers trace back to the lead that brought them in.
  const { data: srcLeads } = await supabase.from('sales_leads').select('id, owner_id').in('id', (subs || []).map((s) => s.sales_lead_id).filter(Boolean))
  ;(srcLeads || []).forEach((l) => { leadOwner[l.id] = l.owner_id })
  const goal = 15
  const out = {}
  for (const uid of userIds) {
    const mine = (leads || []).filter((l) => l.owner_id === uid)
    // Speed counts only leads a person had to reach (not demos Clara booked during the call).
    const reached = mine.filter((l) => l.first_contact_at && l.assigned_at && !(l.source === 'clara' && l.callback_at))
    const waits = reached.map((l) => minsBetween(l.assigned_at, l.first_contact_at)).filter((n) => n !== null)
    const avg = waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null
    const onTime = waits.length ? Math.round(100 * waits.filter((n) => n <= goal).length / waits.length) : null
    const mySubs = (subs || []).filter((s) => leadOwner[s.sales_lead_id] === uid)
    const old = mySubs.filter((s) => new Date(s.signed_up_at || s.created_at) <= new Date(Date.now() - 90 * 864e5))
    const stayed = old.filter((s) => !s.canceled_at)
    const early = mySubs.filter((s) => s.canceled_at && (new Date(s.canceled_at) - new Date(s.signed_up_at || s.created_at)) < 60 * 864e5)
    const myFus = (fus || []).filter((f) => f.assigned_to === uid && f.due_date && f.due_date <= dayET())
    const fuOnTime = myFus.filter((f) => f.done_at && dayET(new Date(f.done_at)) <= f.due_date)
    out[uid] = {
      leads: mine.length, avgMin: avg, onTimePct: onTime,
      demos: mine.filter((l) => l.callback_at || ['demo_booked', 'demo_done', 'signed_up'].includes(l.status)).length,
      signed: mySubs.length,
      stayed: stayed.length, stayedOf: old.length,
      rightSized: mySubs.length - early.length, rightOf: mySubs.length,
      followDue: myFus.length, followOnTime: fuOnTime.length,
    }
  }
  return out
}

// Mark that a person reached the lead (a call or text from Journey).
export async function markReached(id) {
  await supabase.from('sales_leads').update({ first_contact_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', id).is('first_contact_at', null)
}
