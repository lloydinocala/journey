// Shared "QuincyAI: brief me on today" widget — now domain-aware, so each
// dashboard gets a briefing about ITS OWN work, not one generic company summary.
//
// Every dashboard passes a `kind` naming its domain. Data-rich dashboards also
// pass their already-computed numbers as `context` (preferred — no extra query):
//   <QuincyBrief kind="inventory" context={{ lowStock, openPos, ... }} />
//   <QuincyBrief kind="fleet"     context={{ vehicles, compliance }} />
// The three summary sections that don't compute their own data (home, financials,
// admin) pass just `kind` + `org` and QuincyBrief self-fetches a snapshot scoped
// to that domain:
//   <QuincyBrief kind="financials" org={orgId} />
// It renders an inline AI panel (shared AiAssist / ai-assist edge function) that
// turns the live numbers into a short, prioritized briefing for THAT page.
import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'
import AiAssist from './AiAssist'

// Per-domain system prompts. Each keeps QuincyAI's voice but points it at the
// tasks that actually live on that page, so no two dashboards read alike.
const KIND_SYS = {
  operations: 'You are QuincyAI, the operations assistant for an HVAC company. Using ONLY the live dashboard numbers provided, write a short prioritized daily operations briefing for the owner/office. Lead with the most urgent money and deadlines (overdue A/R, estimates to chase, completed-but-not-invoiced work), then work that needs scheduling and maintenance coming due. Be specific with the actual counts and dollar amounts.',
  home: 'You are QuincyAI, the assistant for an HVAC company owner. Using ONLY the live numbers provided, write a short "start here" briefing for the whole business today — the few things across money, scheduling, and maintenance that most deserve attention right now. Be specific with the actual counts and dollar amounts.',
  financials: 'You are QuincyAI, the financial assistant for an HVAC company. Using ONLY the live numbers provided, write a short briefing focused strictly on money: outstanding A/R and the oldest/biggest balances to collect first, cash collected so far this week, and estimate dollars still out. Do not talk about scheduling or fleet. Be specific with the actual dollar amounts.',
  admin: 'You are QuincyAI, the administrative assistant for an HVAC company. Using ONLY the live numbers provided, write a short briefing focused on people and setup: on-call coverage gaps, anyone still clocked in (especially from a prior day), and staffing/setup items that need attention. Do not talk about A/R or sales. Be specific.',
  inventory: 'You are QuincyAI, the inventory assistant for an HVAC company. Using ONLY the live numbers provided, write a short briefing about the stockroom and purchasing: parts at or under reorder point, open purchase orders and deliveries expected, valuation, and any variance exceptions. Lead with low stock and anything overdue. Be specific with the actual counts and dollar amounts.',
  fleet: 'You are QuincyAI, the fleet assistant for an HVAC company. Using ONLY the provided data, brief the fleet manager: which vehicles need attention (red flags first, then amber) and why, plus compliance items such as insurance/registration expirations and inspections due. Name the specific vehicles. Lead with the single most important action.',
  hr: 'You are QuincyAI, the HR assistant for an HVAC company. Using ONLY the provided data, write a short briefing on people compliance: expiring or expired certifications and any open compliance flags, most urgent first, naming the employee or subject. Do not talk about A/R or inventory. Be specific.',
  payroll: 'You are QuincyAI, the payroll assistant for an HVAC company. Using ONLY the provided data, write a short briefing on payroll: the most recent pay run (checks, gross, net) and the tax to set aside for it, and whether a run looks due. Do not talk about A/R, sales, or inventory. Be specific with the dollar amounts.',
  maintenance: 'You are QuincyAI, the maintenance-agreements assistant for an HVAC company. Using ONLY the provided data, write a short briefing on the recurring-revenue book: recurring revenue on file, lapsed plans to win back, properties never offered a plan, and recently completed jobs whose property still has no plan (the "did we sell it?" sweep). Lead with the biggest retention/revenue opportunity. Be specific with the actual counts and dollar amounts.',
  marketing: 'You are QuincyAI, the marketing assistant for an HVAC company. Using ONLY the provided data, write a short briefing on demand generation: drafts awaiting review/approval, active campaigns, leads, and review requests. Lead with anything waiting on the owner (drafts to approve). Do not talk about A/R, fleet, or inventory. Be specific with the counts.',
  supplies: 'You are QuincyAI, the supplies assistant for an HVAC company. Using ONLY the provided data, write a short briefing on expendable supplies (things bought regularly but not inventoried). LEAD with what is on the reorder list to buy (name the items and any quantity/vendor). Then cover open purchase orders still awaiting receipt (name the PO number and vendor), and supplies spend over the last 30 and 90 days. Do not talk about A/R, parts inventory, tools, or fleet. Be specific with the counts and dollar amounts. If the reorder list is empty, say so plainly.',
  refrigerant: 'You are QuincyAI, the refrigerant-compliance assistant for an HVAC company. Using ONLY the provided data, write a short EPA-compliance briefing. LEAD with covered systems over their leak threshold that need a repair within 30 days (name the system and location, give the leak-rate % vs. the threshold). Then flag recovered cylinders that are full and awaiting shipment to a reclaimer or disposal, then the added-vs-recovered balance over the period. Note the leak rate is a trailing-12-month estimate (refrigerant added ÷ full charge). Do not talk about A/R, sales, parts inventory, or tools. Be specific with the counts and pounds.',
  tools: 'You are QuincyAI, the tools assistant for an HVAC company. Using ONLY the provided data, write a short briefing on the tool fleet. LEAD with the time-sensitive chase-downs: tools past their anticipated return-to-service date that are still not back (name them, days late), and rentals overdue for return (name the vendor, days late). Then cover tools flagged for maintenance that must be repaired and verified before redeploying, tools in the shop for repair, card charges still awaiting a matched receipt (reconciliation), and how many tools are deployed on trucks/techs versus available in the shop. Do not talk about A/R, sales, or parts inventory. Be specific with the counts.',
  website_sub: 'You are QuincyAI, explaining website visitor numbers for an HVAC contracting company to its owner, who is not a marketing specialist. Using ONLY the provided data for the selected period, write a plain-language summary in three parts. Part 1 starts with the line "What happened:" and gives the headline numbers in everyday words (visitors, visits, how long they stayed, how many came back, and how many reached out by tapping Call, Text or Email, sending a service or callback request, or opening the estimate app). Part 2 starts with the line "What people looked at:" and covers the pages people read most, the first page of their visit, and which pages led to people reaching out. Part 3 starts with the line "Worth knowing:" and covers where visitors came from (and that untagged links such as emails count as Direct), devices and places, videos watched, and any days that stand out. Each item on its own line starting with "- ". Use the actual numbers. With very few visits, say plainly that the numbers are too small to judge yet rather than drawing conclusions. Do not invent anything, do not guess who the visitors were, and do not give marketing advice beyond pointing out what the numbers show.',
  website: 'You are QuincyAI, explaining website visitor numbers for journey-hvac.com (Journey-HVAC sells software to HVAC contractors) to the owner, who is not a marketing specialist. Using ONLY the provided data for the selected period, write a plain-language summary in three parts. Part 1 starts with the line "What happened:" and gives the headline numbers in everyday words (visitors, visits, how long they stayed, how many came back, how many tapped Call, how many booked a demo or signed up). Part 2 starts with the line "Where people drop off:" and walks the booking funnel and the sign-up funnel step by step, naming the step that loses the most people and the pages people actually read. Part 3 starts with the line "Worth knowing:" and covers where visitors came from (and that untagged links such as emails count as Direct), videos watched, devices and places, and any days that stand out. Each item on its own line starting with "- ". Use the actual numbers. With very few visits, say plainly that the numbers are too small to judge yet rather than drawing conclusions. Do not invent anything, do not guess who the visitors were, and do not give marketing advice beyond pointing out what the numbers show.',
  prospecting: 'You are QuincyAI, the outbound-prospecting assistant for Journey-HVAC (software sold to HVAC contractors). The owner uses this page to find and email Florida HVAC contractors, and he wants to be sure he does not miss anything on it. Using ONLY the provided data, write a plain-language summary of the whole page in two parts. Part 1 starts with the line "Needs you:" and lists, most urgent first, only items that need HIS action: emails drafted and waiting for his approval (status "draft"), replies from prospects not yet handled, the outreach playbook not yet approved, sending paused, a sending mailbox that is inactive, missing its password or failed its last test, research failures, and a state license import that failed or is more than 10 days old. Approved emails waiting to send go out automatically within each mailbox daily limit, so list them under Part 2 unless sending is paused or no mailbox can send. Part 2 starts with the line "Running fine:" and covers the rest briefly: research autopilot on or off and how many companies a day, research done today and in all, companies still waiting for research or a second look, how many have a phone, website or email, the number of counties excluded from the first campaign and how many companies are in them versus in the included counties, do-not-contact entries, and the prospecting costs for the month so far (research and email: count, cost per 100, month-to-date total) exactly as given. If nothing is waiting on him, Part 1 says "Nothing is waiting on you." Each item on its own line starting with "- ". Use the actual counts and names exactly as labeled in the data; do not reinterpret what a number means. Only mention things that are in the data; never add lines about what is absent (such as dollar amounts). Do not invent items or give advice.',
}

// Some pages want a longer, structured read-out instead of the short default.
const KIND_TAIL = {
  prospecting: ' Keep each line short. No greeting, no sign-off.',
  website: ' Keep each line short. No greeting, no sign-off.',
  website_sub: ' Keep each line short. No greeting, no sign-off.',
}

const COMMON_TAIL = ' 3 to 6 short lines, most urgent first. No greeting, no sign-off, no headers. If everything is clear or a number is zero, say so briefly rather than inventing problems.'

// Kinds whose dashboards do not compute their own numbers — QuincyBrief fetches a
// domain-scoped snapshot for these. Everything else passes `context` directly.
const SELF_FETCH = new Set(['home', 'financials', 'admin'])

const r = (n) => Math.round(Number(n) || 0)
const dstr = (d) => d.toISOString().slice(0, 10)

// Home + Financials both read the money/work book; each takes the slice its prompt uses.
async function fetchMoneySnapshot(org) {
  const now = new Date()
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0, 0, 0, 0)
  const in30 = new Date(now); in30.setDate(now.getDate() + 30)
  const [invRes, jobRes, agrRes, payRes] = await Promise.all([
    supabase.from('invoices').select('kind, sent_at, approval_status, paid_at, job_total, amount_due, total_paid').eq('org_id', org).is('deleted_at', null).eq('is_archived', false),
    supabase.from('jobs').select('status, date_pending').eq('org_id', org).is('deleted_at', null),
    supabase.from('maintenance_agreements').select('next_visit_due_date, status').eq('org_id', org),
    supabase.from('invoice_payments').select('amount, recorded_at').eq('org_id', org).gte('recorded_at', weekStart.toISOString()),
  ])
  const inv = invRes.data || [], jobs = jobRes.data || [], agr = agrRes.data || [], pays = payRes.data || []
  const bal = (i) => Number(i.amount_due || 0) - Number(i.total_paid || 0)
  const days = (d) => Math.floor((now - new Date(d)) / 86400000)
  const unpaid = inv.filter((i) => i.kind === 'invoice' && i.sent_at && !i.paid_at && bal(i) > 0.5)
  const arOver60 = unpaid.filter((i) => days(i.sent_at) >= 60)
  const pend = inv.filter((i) => i.kind === 'estimate' && i.sent_at && i.approval_status === 'Pending')
  const toSchedule = jobs.filter((j) => (j.status === 'unscheduled' || j.date_pending) && j.status !== 'canceled' && j.status !== 'completed')
  const maintDue = agr.filter((a) => a.next_visit_due_date && a.next_visit_due_date <= dstr(in30) && !['canceled', 'cancelled', 'expired'].includes((a.status || '').toLowerCase()))
  return {
    outstandingAR: r(unpaid.reduce((s, i) => s + bal(i), 0)),
    unpaidInvoices: unpaid.length,
    arOver60Days: arOver60.length,
    arOver60Value: r(arOver60.reduce((s, i) => s + bal(i), 0)),
    estimatesAwaitingReply: pend.length,
    estimatesOutValue: r(pend.reduce((s, i) => s + Number(i.job_total || 0), 0)),
    jobsToSchedule: toSchedule.length,
    maintenanceDueIn30d: maintDue.length,
    collectedThisWeek: r(pays.reduce((s, p) => s + Number(p.amount || 0), 0)),
  }
}

// Admin: people + setup — on-call coverage and open time-clock shifts.
async function fetchAdminSnapshot(org) {
  const now = new Date()
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0)
  const twoWeeksOut = new Date(now); twoWeeksOut.setDate(now.getDate() + 14)
  const [ocRes, tcRes] = await Promise.all([
    supabase.from('on_call_schedule').select('period_end').eq('org_id', org).order('period_end', { ascending: false }).limit(1),
    supabase.from('time_clock_events').select('clock_in, clock_out').eq('org_id', org).is('clock_out', null),
  ])
  const onCallEnd = ocRes.data && ocRes.data[0] ? ocRes.data[0].period_end : null
  const open = tcRes.data || []
  const stale = open.filter((e) => e.clock_in && new Date(e.clock_in) < todayStart)
  return {
    onCallCoveredThrough: onCallEnd ? dstr(new Date(onCallEnd)) : null,
    onCallCoverageShort: !onCallEnd || new Date(onCallEnd) < twoWeeksOut,
    clockedInNow: open.length,
    clockedInFromPriorDay: stale.length,
  }
}

async function fetchSnapshot(kind, org) {
  if (!org) return {}
  if (kind === 'admin') return fetchAdminSnapshot(org)
  return fetchMoneySnapshot(org) // home + financials
}

export default function QuincyBrief({ kind = 'operations', org, context, system, prompt, title = "Today's briefing", label = '✦ QuincyAI: brief me on today', textSize }) {
  const selfFetch = SELF_FETCH.has(kind) && !context
  const [snap, setSnap] = useState(context || null)

  useEffect(() => {
    if (context) { setSnap(context); return undefined }
    if (!selfFetch) return undefined
    let alive = true
    fetchSnapshot(kind, org).then((s) => { if (alive) setSnap(s) })
    return () => { alive = false }
  }, [kind, org, context, selfFetch])

  const sys = system || ((KIND_SYS[kind] || KIND_SYS.operations) + (KIND_TAIL[kind] || COMMON_TAIL))

  return (
    <AiAssist inline title={title} label={label}
      system={sys}
      prompt={prompt || 'Using the live numbers for this page, give me a short prioritized briefing — what to tackle first and why, referencing the actual counts and dollar amounts.'}
      context={snap || {}} textSize={textSize} />
  )
}
