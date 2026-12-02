// Journey · Mobile · Supervisor — Field Manual
// A plain-language training + reference guide to the mobile app, readable in
// the field. Field supervisors + admins only (same gate as Cycle Counts); the
// route is gated too, so a non-supervisor who guesses the URL just sees a note.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isFieldAdmin } from './MobileNav'
import { IconChevronLeft } from './MobileIcons'

const useDark = () => {
  const [dark] = useState(() => { try { return localStorage.getItem('jc-theme') === 'dark' } catch { return false } })
  return dark
}

// The manual. Keep it plain and short — this is a field reference, not a spec.
const SECTIONS = [
  {
    h: 'Getting around',
    items: [
      'Your job list is the home screen — it opens when you sign in.',
      'Tap any job to open its job card. Tap the back arrow (‹) at the top left to go back a screen.',
      'As a supervisor you also see a Supervisor Tools row with extra actions — this manual is one of them.',
    ],
  },
  {
    h: 'Running a service call',
    items: [
      'Tap On My Way when you head to the site, so the office and customer know you are coming.',
      'Tap Start My Time when you begin work, Pause My Time for a break, and Stop My Time when you finish. Your time on the job is tracked for you.',
      'The Customer card has the address (tap for directions), the phone number (tap to call), and messaging — use Open Messages to text the customer.',
      'On My Way texts every tenant at the property plus the homeowner. Messages and the Google review link go to the on-site contact (the first tenant, or the homeowner). Customer replies show up in the job\u2019s Messages screen. If a text can\u2019t be sent, you\u2019ll see "Not sent" and the reason.',
      'If you have to Stop My Time before the job is done, pick the reason. Parts and estimate reasons go to Jobs Management; no one home, weather, or a scheduling interruption go to Dispatch to reschedule. Choosing "Other" requires a short note so the office knows what happened.',
      'Start Here walks you through the visit. Service History shows past work at the property. Private Notes are internal — the customer never sees them.',
    ],
  },
  {
    h: 'Estimates & invoices',
    items: [
      'Build a job estimate or a system (equipment) estimate right from the job. Add your line items and any approved discounts, then present it to the customer.',
      'On a system estimate, use Add/Edit System to pick the equipment — picking a new system replaces the current one. Tick Include thermostat and Include lineset to add them as their own priced lines. Later, use the Lineset & Thermostat box to add or change either one without re-picking the equipment. Installation includes and Warranty are descriptions with no price, and Warranty always stays last.',
      'On an estimate, tap "✨ AI: draft scope" (or "draft proposal" on a system estimate) to turn your line items into a short, plain-language summary for the customer. It writes a draft you can edit — read it over and fix anything before you share it. It never sends on its own.',
      'When the work is done, create an invoice for it.',
      'Use Collect Payment on the job to take payment in the field.',
    ],
  },
  {
    h: 'Maintenance checklists',
    items: [
      'On a maintenance visit, open the PM checklist and complete each item as you go.',
      'It saves as you work — there is nothing extra to press to keep your progress.',
      'When the checklist is complete, tap "✨ AI: draft visit summary" to turn your results into a short, honest recap for the customer — it says plainly when everything is fine and only flags what truly needs attention. Review and edit it before you share it.',
    ],
  },
  {
    h: 'Ask Quincy',
    items: [
      'Tap Ask Quincy on a job or any of its screens to open Quincy without leaving your work — ask your question and your place is kept.',
      'From the home screen, Chat with Quincy opens the full Quincy screen. It is the same conversation either way.',
      'When you open Quincy from inside a job, it knows which job you are on — so you can ask about "this job" or "this customer" and it answers with that in mind. It only has the basics of the job; for specific details it will point you to the right screen rather than guess.',
    ],
  },
  {
    h: 'Supervisor tools',
    items: [
      'Cycle Count — count stock on a truck or in a warehouse from your phone. Start a count, pick the location, and enter what you physically see (the expected number stays hidden so the count is honest). Then Reveal variances and Post to correct inventory. Posting is permanent — to fix a mistake, run another count.',
      'The Tower — a live overview of the team.',
      "Everyone's Schedule — see the whole team's day, not just your own.",
      'Create work on the fly — + New Job, + Service Estimate, + Follow-up Estimate, and + System Estimate.',
      'Commercial Projects (when your company has it) — on a commercial job, file today\'s daily log, add punch items with photos, mark punch items done, and record inspection results.',
    ],
  },
  {
    h: 'Field Management (owners & supervisors)',
    items: [
      'Field Management is your company on one screen: Inbox, Call Console, Calendar, Jobs & Job Cards, Customers, Estimates, Money, Credits & Expenses, WorkForce and Admin. Supervisors reach it from the Field Management button on the job list.',
      'Inbox collects what came in while you were working: customer texts, online bookings, service requests, approved estimates and payments. The number on the button is what is new.',
      'On the Calendar and Jobs screens a job outlined in red on amber is running late. Tap any job for its Jobs Data, then Open Job Card to work it.',
      'Money shows who owes you, what came in this week, payments waiting for you to confirm, and card deposits on their way to your bank.',
      'New company? Start with Admin → Setup Checklist. It lists everything you need in place and lets you finish most of it right there.',
    ],
  },
  {
    h: 'Credits & Expenses',
    items: [
      'Tap Scan Document and photograph a receipt. Journey reads the vendor, date, total and how it was paid; check it, or tap Edit to change anything.',
      'Pick a category, and type a job number to charge it to that job (leave it blank for the company). Mark returns and store credits as a credit.',
      'Expenses saved to a job show as that job\u2019s parts cost under Admin → Jobs Profitability.',
    ],
  },
  {
    h: 'Getting someone signed in',
    items: [
      'Open the person under WorkForce → Team. Reset Password emails them a link. Links expire, so if they see an expired-link message, send a new one.',
      'Temp Password sets one on the spot. Type at least 8 characters and tell them in person, never by text or email. They must choose their own password the first time they sign in.',
      'New employee? In Settings, at the bottom, have them scan the Share the Journey App QR code with their phone camera. It opens the App Store or Google Play. Or tap Send the link instead.',
    ],
  },
  {
    h: 'Journey reps: My Day',
    journeyOnly: true,
    items: [
      'Field Management → My Day. Turn On shift on when you are taking leads.',
      'Call rings your own phone, then connects the customer on Journey\u2019s 844 line. After the call, pick Interested, No answer, Not a fit or Call again.',
      'Scorecard shows your last 90 days: reaching people fast, doing what you promised, and customers who stay.',
    ],
  },
  {
    h: 'Good to know',
    items: [
      'Anything shown in red means a problem or a negative number — stop and check it before moving on.',
      'Most screens save as you go, so you rarely need a Save button.',
      'If a screen looks stuck, tap the back arrow and open it again.',
    ],
  },
]

export default function TechManual({ profile }) {
  const navigate = useNavigate()
  const dark = useDark()
  const admin = isFieldAdmin(profile)
  const [open, setOpen] = useState(0) // first section open by default

  const shell = `mobile-shell job-card-v2${dark ? ' jc-dark' : ''}`

  // ---- Access gate --------------------------------------------------------
  if (!admin) {
    return (
      <div className={shell}>
        <div className="jc-header">
          <button className="jc-back" onClick={() => navigate('/tech')}><IconChevronLeft /></button>
          <div className="jc-header-text"><div className="jc-title">Field Manual</div></div>
        </div>
        <div className="jc-body"><p className="jc-muted-note" style={{ padding: 16 }}>The Field Manual is for field supervisors.</p></div>
      </div>
    )
  }

  return (
    <div className={shell}>
      <div className="jc-header">
        <button className="jc-back" onClick={() => navigate('/tech')}><IconChevronLeft /></button>
        <div className="jc-header-text">
          <div className="jc-title">Field Manual</div>
          <div className="jc-subtitle">How to use the mobile app</div>
        </div>
      </div>
      <div className="jc-body">
        <p className="jc-muted-note" style={{ marginTop: 0 }}>
          A quick guide to everything you do on your phone. Tap a section to open it.
        </p>

        {SECTIONS.filter((sec) => !sec.journeyOnly || profile?.role === 'super_admin' || profile?.org_id === '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b').map((sec, i) => {
          const isOpen = open === i
          return (
            <div key={i} className="jc-task" style={{ marginBottom: 10 }}>
              <button
                className="jc-task-head blue"
                onClick={() => setOpen(isOpen ? -1 : i)}
                style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left' }}
              >
                <span className="jc-th-title">{sec.h}</span>
                <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1 }}>{isOpen ? '–' : '+'}</span>
              </button>
              {isOpen && (
                <div className="jc-task-body">
                  {sec.items.map((it, j) => (
                    <div key={j} style={{ display: 'flex', gap: 8, padding: '6px 0', color: '#152238', fontSize: 15, lineHeight: 1.45 }}>
                      <span style={{ color: 'var(--mist)', flex: '0 0 auto' }}>•</span>
                      <span>{it}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}

        <p className="jc-muted-note" style={{ marginTop: 14 }}>
          Stuck on something this guide doesn't cover? Tap Ask Quincy on any job.
        </p>
      </div>
    </div>
  )
}
