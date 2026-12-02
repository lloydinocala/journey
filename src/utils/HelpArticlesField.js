// Help articles — Field Management (the owner/supervisor phone app at /tech/field), signing in,
// sharing the app, and the Journey Team Desk. One file per section so edits stay local.
// Shape: export const HELP_ARTICLES (array) + ROUTE_HELP (route -> article id).
// Aggregated by ./HelpArticles.js. Keep article ids unique across ALL section files.

export const HELP_ARTICLES = [
  {
    id: 'field-management',
    title: 'Field Management — Run the Company From Your Phone',
    area: 'Field App',
    keywords: ['field management', 'phone', 'mobile', 'owner', 'supervisor', 'one truck', 'solo', 'home screen', 'menu', 'field app', 'store app'],
    purpose: 'The home screen owners and field supervisors see on their phone: every part of the business in one list.',
    sections: [
      {
        h: 'Who sees it',
        items: [
          'Company admins and field supervisors who sign in on a phone land here. Technicians land on their job list instead.',
          'From the job list, a supervisor can always get back with the Field Management button.',
        ],
      },
      {
        h: 'What is on it',
        items: [
          'Inbox: everything that came in while you were working: customer texts, online bookings, service requests, approved estimates and payments. The number on the button is what is new since your last look.',
          'Call Console: look up a caller, see their history and log the call.',
          'Calendar: the day by the hour, each job in its technician\'s color.',
          'Jobs & Job Cards: every job and task for the day.',
          'Customers: find anyone and call, text or book them.',
          'Estimates: quotes still waiting on a yes.',
          'Money: who owes you, what came in, and your card deposits.',
          'Credits & Expenses: record receipts and returns against your books.',
          'WorkForce: your people and their hours (hidden for one-person companies).',
          'Admin: reports, payroll, pricebook, hours, job types and company setup.',
        ],
      },
      {
        h: 'The ☰ menu',
        items: [
          'My Jobs, My Schedule, My Records (your pay and benefits), the Field Manual, Phone Setup (store app only), Settings and Sign Out.',
          'One-person companies can turn the time clock on or off for themselves; it shows at the top of the screen when it is on.',
        ],
      },
    ],
  },
  {
    id: 'field-inbox-calls',
    title: 'Inbox, Call Console, Call Logs and +Add (phone)',
    area: 'Field App',
    keywords: ['inbox', 'new', 'texts', 'bookings', 'service requests', 'call console', 'caller', 'call logs', 'call back', 'flag', '+add', 'add', 'create'],
    purpose: 'Catch what came in, deal with callers, and create work from the phone.',
    sections: [
      {
        h: 'Inbox',
        items: [
          'Newest first. Items that arrived since your last look are in bold, and everything is marked seen when you leave the screen.',
          'Texts from numbers that are not yet a customer are grouped into one item per phone number.',
        ],
      },
      {
        h: 'Call Console and +Add',
        items: [
          'The phone-sized version of the desktop Call Console: the same lookup, history and call logging for your company.',
          'Tap +Add on a caller to create a job, estimate or customer with that caller already filled in.',
        ],
      },
      {
        h: 'Call Logs',
        items: [
          'Shows today\'s and yesterday\'s calls. Each night older calls drop off unless they are flagged for a call-back or follow-up.',
          'Flag, complete or call back right from the list. Admin → Call Logs opens the same list.',
        ],
      },
    ],
  },
  {
    id: 'field-jobs-calendar',
    title: 'Calendar, Jobs & Job Cards (phone)',
    area: 'Field App',
    keywords: ['calendar', 'schedule', 'jobs', 'job cards', 'late', 'running late', 'green', 'red', 'amber', 'jobs data', 'open job card'],
    purpose: 'See the whole day at a glance and step into any job.',
    sections: [
      {
        h: 'Reading the colors',
        items: [
          'Calendar: each job is shown in its technician\'s calendar color. A job outlined in red on amber is running late: the arrival time has come and the tech is not there yet.',
          'Jobs & Job Cards: a green bar means the job card is complete, red means it is not complete yet, and an amber card is running late. Today comes first.',
        ],
      },
      {
        h: 'Jobs Data',
        items: [
          'Tap any job on either screen for its Jobs Data: the job at a glance for a supervisor.',
          'Open Job Card takes you into the job to work it the way a technician does.',
        ],
      },
    ],
  },
  {
    id: 'field-customers-estimates',
    title: 'Customers and Estimates (phone)',
    area: 'Field App',
    keywords: ['customers', 'customer lookup', 'address search', 'equipment', 'estimates', 'quotes', 'follow up', 'approved', 'yes over the phone', 'turn into job'],
    purpose: 'Find any customer and keep open quotes moving toward a yes.',
    sections: [
      {
        h: 'Customers',
        items: [
          'Search by name, phone or street address. Open a customer to see their homes, equipment, jobs and invoices.',
          'Call, text or book them from their record.',
        ],
      },
      {
        h: 'Estimates',
        items: [
          'Lists the quotes still waiting on an answer. Follow up by email or text from here.',
          'If a customer says yes over the phone, record it here.',
          'Approved estimates that do not have a job yet are listed so you can turn them into jobs. Duct cleaning estimates become the visit\'s own job, so they do not show in that list.',
          'Follow-ups that Quincy drafted for you wait in the Agent Inbox. Nothing is sent without your approval.',
        ],
      },
    ],
  },
  {
    id: 'field-money',
    title: 'Money (phone)',
    area: 'Field App',
    keywords: ['money', 'owed', 'who owes', 'receivables', 'paid', 'payments', 'cash', 'check', 'in person', 'confirm payment', 'stripe', 'deposits', 'payouts'],
    purpose: 'Who owes you, what came in this week, payments waiting on you, and your card deposits.',
    sections: [
      {
        h: 'What is on the screen',
        items: [
          'Owed to you: open invoices. Got paid in person? Open the job and record the payment there.',
          'Paid last 7 days: payments received this past week.',
          'Waiting on you: payments that need you to confirm them before the work is released.',
          'Deposits to your bank: card money that is still clearing, what is ready for the next deposit, and deposits already made.',
        ],
      },
      {
        h: 'Card payments not set up?',
        body: 'The deposits section tells you so. Set it up under Admin → Setup Checklist → Card payments.',
      },
    ],
  },
  {
    id: 'field-expenses',
    title: 'Credits & Expenses (phone)',
    area: 'Field App',
    keywords: ['expenses', 'credits', 'receipt', 'scan receipt', 'scan document', 'return', 'refund', 'category', 'chart of accounts', 'job cost', 'vendor', 'cash', 'check', 'credit card', 'bookkeeping'],
    purpose: 'Record a purchase, or a credit or return, against your books, with or without a job.',
    sections: [
      {
        h: 'Adding an entry',
        items: [
          'Tap Scan Document and photograph the receipt. Journey reads the vendor, date, total and how it was paid into the fields. Check them; tap Edit to change anything it read.',
          'Or fill the fields in by hand: date, vendor, category, amount and how it was paid (cash, check or credit card).',
          'Pick a category. Categories come from your chart of accounts: Cost of Sales, Vehicle / Fleet and Overhead.',
          'To charge it to a job, type the job number. Leave it blank to record it against the company.',
          'A return or store credit? Mark it as a credit and it reduces your costs instead of adding to them.',
        ],
      },
      {
        h: 'Fixing or removing an entry',
        items: [
          'Open the month\'s entries, tap one to edit it, then save your changes. Delete removes it from the books.',
        ],
      },
      {
        h: 'Platform super admin',
        body: 'The Journey super admin login has no company of its own, so this screen first asks which company the entry is for. The choice is remembered on that phone.',
      },
      {
        h: 'Good to know',
        body: 'The receipt photo is kept with the entry. Expenses saved to a job count as that job\'s parts cost on Jobs Profitability, and every entry feeds Period Profitability. Line items on a receipt are not sorted into inventory.',
      },
    ],
  },
  {
    id: 'field-workforce',
    title: 'WorkForce: Team and Hours (phone)',
    area: 'Field App',
    keywords: ['workforce', 'team', 'add employee', 'invite', 'hire date', 'hourly wage', 'archive', 'reactivate', 'hours', 'overtime', 'pay week', 'labor cost', 'temp password', 'reset password', 'force sign out'],
    purpose: 'Add and manage your people from the phone, and see the week\'s hours and labor cost.',
    sections: [
      {
        h: 'Team',
        items: [
          'Add a person and tap Send Invite. They get an email to set up their login.',
          'Open someone to edit their details, hire date and (admins only) hourly wage.',
          'Reset Password emails them a link. Temp Password sets one for them on the spot (see Signing In & Passwords).',
          'Admins can Archive someone who has left (Reactivate brings them back) and Force Sign Out a phone that should no longer be signed in.',
        ],
      },
      {
        h: 'Hours',
        items: [
          'The Monday–Sunday pay week from the time clock: regular and overtime hours per person.',
          'Totals show wages, estimated payroll taxes and estimated total labor cost. Tap a person for their day-by-day hours.',
        ],
      },
    ],
  },
  {
    id: 'field-admin',
    title: 'Admin and Setup Checklist (phone)',
    area: 'Field App',
    keywords: ['admin', 'setup checklist', 'jobs summary', 'profitability', 'job profit', 'period profit', 'payroll', 'ytd', 'mileage', 'odometer', 'pricebook', 'business hours', 'job types', 'company profile', 'import contacts', 'feedback', 'getting started'],
    purpose: 'The Field App\'s back office: setup, reports, payroll and company settings. Company admins only.',
    sections: [
      {
        h: 'Setup Checklist: start here',
        items: [
          'Everything a company needs in place to run Journey from the phone: company profile, email sender, texting number, card payments, pricebook, business hours, job types and team.',
          'Each line shows whether it is done, and most have a button to finish it right there.',
          'Until you have your own texting number, customer texts go out from Journey\'s shared number. Use Request a number to get your own.',
        ],
      },
      {
        h: 'Reports',
        items: [
          'Jobs Summary: the month\'s jobs at a glance.',
          'Jobs Profitability: what each job made. Parts come from Credits & Expenses saved to that job; labor is time on site × each tech\'s wage plus 7.65% payroll taxes.',
          'Period Profitability: the month\'s income (invoices dated in the month) against job, labor, fleet and other expenses.',
          'Mileage: odometer readings per truck and the miles driven each month, ready for your accountant.',
        ],
      },
      {
        h: 'Payroll (companies with a team)',
        items: [
          'Prepare Payroll builds the pay period from the time clock. Y-T-D Payroll shows the year so far.',
        ],
      },
      {
        h: 'Company settings',
        items: [
          'Edit Pricebook, Business Hours (holidays and after-hours rules are on the desktop under Settings) and Job Types (renaming does not change jobs already booked under the old name).',
          'Company Profile, Import Phone Contacts (brings your phone\'s contacts into Known Others so the Call Console recognizes those callers; anyone already on file is skipped), and Feedback to tell us what to fix or add.',
          'One-person companies add their first team member here with Add a Team Member.',
        ],
      },
    ],
  },
  {
    id: 'field-phone-setup',
    title: 'Phone Setup (store app)',
    area: 'Field App',
    keywords: ['phone setup', 'permissions', 'caller id', 'notifications', 'location', 'contacts', 'call history', 'android', 'iphone'],
    purpose: 'The store app\'s phone permissions in one place.',
    sections: [
      {
        h: 'What to turn on',
        items: [
          'Caller ID for business calls, so you can see which customer is calling while the phone rings.',
          'Contacts, notifications and location.',
          'Open it from the ☰ menu → Phone Setup. It only appears in the store app, not in a web browser.',
        ],
      },
    ],
  },
  {
    id: 'share-journey-app',
    title: 'Share the Journey App With a New Employee',
    area: 'Field App',
    keywords: ['share app', 'qr code', 'download app', 'install', 'app store', 'google play', 'new hire', 'new employee', 'get the app', 'link'],
    purpose: 'Get a new hire\'s phone onto the Journey app in seconds.',
    sections: [
      {
        h: 'How',
        items: [
          'In the field app, open Settings and scroll to the bottom: Share the Journey App.',
          'Have the new employee point their phone camera at the QR code. It opens the App Store on an iPhone or Google Play on an Android.',
          'Not standing together? Tap Send the link instead and text or email them the link.',
          'Then add them under WorkForce → Team (or Admin → Team on the desktop) so they have a login.',
        ],
      },
      {
        h: 'Who sees it',
        body: 'Company admins and field supervisors. Technicians do not see the QR code.',
      },
      {
        h: 'Good to know',
        body: 'If the phone already has the app installed, the code may open the store page or a web page instead of a fresh install. That is normal.',
      },
    ],
  },
  {
    id: 'sign-in-passwords',
    title: 'Signing In & Passwords (Reset and Temp Password)',
    area: 'Admin',
    keywords: ['password', 'reset password', 'forgot password', 'temp password', 'temporary password', 'cannot sign in', 'locked out', 'reset link', 'expired link', 'sign in', 'login', 'new phone'],
    purpose: 'Get anyone signed in, the normal way or on the spot.',
    sections: [
      {
        h: 'Reset Password (by email)',
        items: [
          'On Admin → Team (desktop) or WorkForce → Team (phone), open the person and tap Reset Password. They get an email; tapping the link lets them choose a new password.',
          'Links expire. If they see a message that the link expired or was already used, send a new one.',
          'Anyone can also tap Forgot password on the sign-in screen.',
        ],
      },
      {
        h: 'Temp Password (on the spot)',
        items: [
          'Fastest when the person is standing in front of you, or their email is not coming through.',
          'Tap Temp Password on their record, type a password of at least 8 characters, and tell them in person. Do not text or email it.',
          'They sign in with it and are asked right away to choose their own password before they can do anything else.',
          'Company admins can set one for anyone; field supervisors can set one for anyone who is not an admin. You cannot set your own this way.',
        ],
      },
      {
        h: 'Still stuck?',
        body: 'Admins can Force Sign Out an old phone and have them sign in fresh.',
      },
    ],
  },
  {
    id: 'team-desk',
    title: 'Team Desk (Journey Platform)',
    area: 'Journey Platform',
    keywords: ['team desk', 'lead assignment', 'assign leads', 'round robin', 'speed to lead', 'first call', 'on shift', 'spanish', 'onboarding', 'training', 'go live', 'reps', 'sales team', 'scorecards', 'reached'],
    purpose: 'Journey\'s own sales and onboarding desk: who owns each lead and each new subscriber, and what is waiting on whom.',
    sections: [
      {
        h: 'Leads tab',
        items: [
          'The tiles at the top show the day\'s numbers; the lead queue lists open leads with their owner, first call and next step.',
          'New demo requests and sign-ups are given an owner automatically the moment they arrive. Change the owner from the list at any time.',
          'Call rings your own phone first and then connects the lead on Journey\'s 844 line, so the lead always sees Journey\'s number.',
          'Tap Reached once you have spoken with them; that stops the speed-to-lead clock. Full sales list → opens Demo Requests & Sales.',
        ],
      },
      {
        h: 'How leads are handed out',
        items: [
          'A Spanish speaker goes to a Spanish-speaking rep.',
          'Everyone else: the reps on shift take turns.',
          'Nobody on shift: the fallback person gets it.',
          'Larger companies (the size is set in the rules) go to the person named for big accounts.',
        ],
      },
      {
        h: 'Speed to lead',
        items: [
          'There is a goal for the first call. If a lead has not been reached in time, the owner gets a phone alert, then the manager, and then the lead moves to the next rep. You set every one of those times.',
        ],
      },
      {
        h: 'Onboarding tab',
        items: [
          'Every new subscriber moves across five stages: Signed up, Account setup, Training booked, Training done, Live.',
          'Each has an owner and a checklist: welcome call, company info entered, pricebook imported, texting number registered, team invited, training sessions held. Next stage → moves it along.',
        ],
      },
      {
        h: 'Team, rules & scorecards tab',
        items: [
          'Add people to the team (they need a Journey login first under Admin → Team), mark who speaks Spanish and who is on shift.',
          'Change the hand-out rules and alert times, then Save rules.',
          'Scorecards cover the last 90 days: average time to first call, share called within the goal, follow-ups on time, subscribers still with us at 90 days, and plans that fit. Sign-ups are listed last on purpose: follow-through and customers who stay count more.',
        ],
      },
    ],
  },
  {
    id: 'my-day-scorecard',
    title: 'My Day and Scorecard (Journey reps, phone)',
    area: 'Journey Platform',
    keywords: ['my day', 'scorecard', 'rep', 'sales rep', 'on shift', 'call now', 'call for demo', 'outcome', 'interested', 'no answer', 'not a fit', 'call again', 'cell number'],
    purpose: 'A Journey rep\'s day on the phone: who to call now, and how they are doing.',
    sections: [
      {
        h: 'My Day',
        items: [
          'Open Field Management → My Day. Turn On shift on when you are taking leads and off when you are not.',
          'The screen lists new leads to call now, today\'s demos, calls that still need an outcome, and follow-ups due.',
          'The first time you tap Call it asks for your cell number. After that, Call rings your phone and connects the customer on Journey\'s business line.',
          'After the call, pick how it went: Interested, No answer, Not a fit, or Call again. Call again adds a call-back to your follow-ups.',
          'Booking a demo? Use the Sales calendar on the desktop.',
        ],
      },
      {
        h: 'Scorecard',
        body: 'Your own numbers for the last 90 days, the same measures the manager sees on the Team Desk.',
      },
    ],
  },
]

export const ROUTE_HELP = {
  '/tech/field/my-day': 'my-day-scorecard',
  '/tech/field/scorecard': 'my-day-scorecard',
  '/tech/field/expenses': 'field-expenses',
  '/tech/field/money': 'field-money',
  '/tech/field/workforce': 'field-workforce',
  '/tech/field/team': 'field-workforce',
  '/tech/field/hours': 'field-workforce',
  '/tech/field/admin': 'field-admin',
  '/tech/field/phone-setup': 'field-phone-setup',
  '/tech/field/inbox': 'field-inbox-calls',
  '/tech/field/calls': 'field-inbox-calls',
  '/tech/field/call-logs': 'field-inbox-calls',
  '/tech/field/add': 'field-inbox-calls',
  '/tech/field/calendar': 'field-jobs-calendar',
  '/tech/field/jobs': 'field-jobs-calendar',
  '/tech/field/job': 'field-jobs-calendar',
  '/tech/field/customers': 'field-customers-estimates',
  '/tech/field/customer': 'field-customers-estimates',
  '/tech/field/estimates': 'field-customers-estimates',
  '/tech/field': 'field-management',
  '/tech/settings': 'share-journey-app',
  '/team-desk': 'team-desk',
}
