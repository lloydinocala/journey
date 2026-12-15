// Help articles — Admin section. One file per section so edits stay local.
// Shape: export const HELP_ARTICLES (array) + ROUTE_HELP (route -> article id).
// Aggregated by ./HelpArticles.js. Keep article ids unique across ALL section files.

export const HELP_ARTICLES = [
  {
    "id": "team-roles",
    "title": "Team, Roles & Permissions",
    "area": "Admin",
    "keywords": [
      "team",
      "user",
      "users",
      "staff",
      "role",
      "roles",
      "permission",
      "permissions",
      "access",
      "tags",
      "grant",
      "manager",
      "office manager",
      "field manager",
      "warehouse manager",
      "department",
      "stack",
      "combine"
    ],
    "purpose": "Team is your people; Roles & Tags controls what each of them can do.",
    "sections": [
      {
        "h": "How to use it",
        "items": [
          "Team lists your users and lets you add or manage them.",
          "Roles & Tags defines roles (tags) and the granular permissions attached to each one — who can see the Maintenance Dashboard, void invoices, and so on.",
          "Assign a person one or more tags to grant them those permissions."
        ]
      },
      {
        "h": "Build a separate tag for each real role",
        "items": [
          "Every tag is independent and carries its own set of permissions, so you can make one for each real job — for example Office Mgr, Field Mgr, and Warehouse Mgr — and give each only what that role needs. There is no single fixed \"manager\" role you are stuck with.",
          "Create one with New tag: give it a name, pick a department, then check the permissions it should have and Save.",
          "The department (Admin, Field, Shop, Front Office, Back Office) is only a grouping label on this screen — it does not limit which permissions you can grant. A Warehouse Mgr can have full inventory and purchasing power with no field access, and a Field Mgr the reverse."
        ]
      },
      {
        "h": "Permissions add up across tags",
        "items": [
          "A person's access is the sum of every tag they hold. Give someone only \"Field Mgr\" and they get exactly that set; add \"Bookkeeping\" on top and they get both combined.",
          "So you can build a manager as one focused tag, or assemble one from a base tag plus add-ons — whichever is easier to keep straight.",
          "You can keep a broad manager tag, narrow it, or stop using it once the specific tags cover your people."
        ]
      },
      {
        "h": "Getting someone signed in",
        "items": [
          "Open the person and tap Reset Password to email them a link, or Temp Password to set one on the spot and tell them in person. With a temp password they must choose their own password the first time they sign in. See Signing In & Passwords."
        ]
      },
      {
        "h": "Good to know",
        "body": "Saving a tag replaces its permissions with exactly what is checked at that moment, so glance over the boxes before you save. On-call technicians can also be granted extra permissions automatically, only for their on-call window — see the On-Call Schedule."
      }
    ]
  },
  {
    "id": "on-call",
    "title": "On-Call Schedule",
    "area": "Admin",
    "keywords": [
      "on-call",
      "on call",
      "after hours",
      "emergency",
      "coverage",
      "supervisor",
      "tech",
      "rotation",
      "permissions",
      "print",
      "calendar",
      "gap"
    ],
    "purpose": "Sets who covers after-hours calls — a month calendar of coverage periods, each pairing an on-call supervisor (calls first) with an optional backup tech. Building periods back-to-back guarantees there is never a coverage gap.",
    "sections": [
      {
        "h": "What it is for",
        "body": "This is where you plan after-hours coverage and see it at a glance. Each period shows as colored bars across the days it covers, so a month of coverage reads like a calendar. It is for visual scheduling (and, where configured, after-hours permissions) — it does not clock anyone in or feed Attendance or Payroll."
      },
      {
        "h": "Adding coverage",
        "items": [
          "Pick the On-Call Supervisor (the first point of contact) and, if you use one, an On-Call Tech as backup.",
          "Set the start, then use a quick-length button (1 day / 1 week / 1 month) or set the end by hand, and click Add period.",
          "A new period’s start defaults to the previous period’s end, so you can lay out weeks of coverage nose-to-nose. If a gap or overlap ever appears, a warning banner shows exactly where."
        ]
      },
      {
        "h": "Editing and navigating",
        "items": [
          "Click a colored bar on the calendar to load that period into the form, then Save changes or Delete period. Use + New to start a fresh one.",
          "Move between months with the arrows / Today. Today’s date is highlighted.",
          "A Calendar / Map toggle sits top-right; the map view is planned (coming soon)."
        ]
      },
      {
        "h": "Printing",
        "items": [
          "Choose Letter or Legal paper, keep \"Fit all rows on one page\" checked, and click Print Calendar for a clean landscape printout with the colors intact — good for the board or the truck."
        ]
      },
      {
        "h": "Good to know",
        "body": "While on call, a technician can be automatically granted the extra permissions needed to handle emergencies — and only for their on-call window (configured in Roles & Permissions). The Operations Dashboard shows an amber banner when on-call is scheduled less than two weeks out, so coverage never quietly lapses. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "duct-cleaning",
    "title": "Duct Cleaning — pricebook, estimates & invoices",
    "area": "Admin",
    "keywords": [
      "duct cleaning",
      "duct",
      "sanitize",
      "dryer vent",
      "drier vent",
      "uv light",
      "DC-",
      "EDC-",
      "pricebook"
    ],
    "purpose": "Duct cleaning jobs have their own price list, their own job / estimate / invoice numbers, and a quantity-based estimate and invoice.",
    "sections": [
      {
        "h": "How it works",
        "body": "Any job created with the DUCT CLEANING job type (its estimate format is Duct Cleaning in Settings → Job types) is numbered DC-0001, DC-0002… automatically — from the office, the field app or online booking. Its estimate is numbered EDC-0001…, and its invoice carries the job's number (DC-0112; a second visit is DC-0112-2). Opening the job's estimate or invoice shows the duct cleaning editor instead of the HVAC one: tap + / − next to each pricebook item (for example 11 Residential Supply Ducts), add an 'other' item if needed, and the totals and sales tax fill in. Duct cleaning invoices hold duct cleaning items only."
      },
      {
        "h": "Estimate to invoice",
        "body": "Send the estimate from the office, or review it with the customer in the field app to approve and sign. Once approved, the invoice starts from it automatically and shows 'From Estimate #EDC-…'. Approved estimates and paid invoices are locked."
      },
      {
        "h": "Duct Cleaning Pricebook (Data Station → Duct Cleaning Pricebook)",
        "body": "One row per item: category, item, materials cost, price, taxable and task hours. Materials w/ tax uses your sales tax rate; profit and profit % are for the office only and never appear on customer documents. Taxable means sales tax is charged to the customer on that item (UV Light and UV Bulb start as taxable). Task hours feed performance pay. Turn an item off with Active instead of deleting it."
      }
    ]
  },
  {
    "id": "payouts-financing",
    "title": "Payouts & Financing",
    "area": "Admin",
    "keywords": [
      "payouts",
      "deposit",
      "bank",
      "stripe",
      "instant payout",
      "debit card",
      "pending",
      "financing",
      "loan",
      "lender",
      "application",
      "opportunities"
    ],
    "purpose": "See card and bank payments on their way to your bank, and offer customers financing from open estimates and upcoming jobs.",
    "sections": [
      {
        "h": "Payouts (Admin → Payouts)",
        "body": "Shows what's clearing (recent payments not yet available), what's ready for your next payout, and every deposit Stripe has sent — Standard or Instant. Click a deposit to see exactly which payments, fees and refunds make it up, matched to the job and customer. Payout settings shows the bank account, debit card, payout schedule and identity verification on file. Your Stripe account belongs to your company, so changes to the bank, debit card, instant payouts or schedule are made in Stripe (Change in Stripe button) and show up here automatically."
      },
      {
        "h": "Financing opportunities (Admin → Financing Central)",
        "body": "Opportunities lists open estimates and upcoming jobs that aren't paid or financed yet and whose amount fits at least one of your lenders (their min/max, and whether they take service or system-replacement work — set in Configure lenders). Send application texts and/or emails the customer the lender's application link from your company's number, says plainly that financing is optional, and adds the deal to the pipeline as 'application sent' so you can track approval, install and funding. A lender needs its customer application link entered in Configure lenders before you can send it."
      }
    ]
  },
  {
    "id": "time-payroll",
    "title": "Time Clock & Payroll",
    "area": "Admin",
    "keywords": [
      "time clock",
      "clock in",
      "clock out",
      "hours",
      "payroll",
      "pay",
      "timesheet",
      "capture",
      "device",
      "phone",
      "computer",
      "reset device",
      "security",
      "locked",
      "time off",
      "pto",
      "task hours",
      "w-4",
      "withholding",
      "1099",
      "contractor",
      "errand",
      "pay method"
    ],
    "purpose": "Time Clock is where staff clock in and out; Payroll Capture pulls those hours together for payroll.",
    "sections": [
      {
        "h": "How to use it",
        "body": "Staff clock in and out on the Time Clock. Payroll Capture gathers the recorded hours so you can run payroll from them. (Sign-In Log is separate — that tracks app access, not work hours.)"
      },
      {
        "h": "How hourly employees are paid (Settings → Workforce)",
        "body": "Choose one method for the whole company. Hourly: the hours on the shift clock — errands included — with overtime over 40 hours. Task hours + hourly: task hours earned on completed jobs (pricebook task hours × quantity, split when several techs share a job) plus errand hours (errand tasks on the Tasks page, start → stop, and ERRANDS-type jobs, arrived → completed), all at the employee's hourly rate. Prepare Payroll always applies the labor-law check: the employee is never paid less than clocked hours × hourly rate, and hours over 40 get the overtime premium. When you click Start Week in Payroll Capture, the week is set up the company's way with the hours already filled in; the breakdown lists every job and errand."
      },
      {
        "h": "1099 contractors",
        "body": "Mark a person as a 1099 contractor when you add them (+ New Employee → Worker type) or on their HR record. Contractors never go through payroll and nothing is withheld — Payroll Capture shows 'Log a payment' instead of Start Week, and Prepare Payroll leaves them out. Record each payment in Payroll → 1099 Payments (outside subs can be typed in too). Year-End Forms totals each payee and prints the 1099-NEC for anyone paid $600 or more."
      },
      {
        "h": "Time off, task hours and the W-4 — filled in for you",
        "body": "When you open an employee's week in Payroll Capture, three things are suggested so you don't have to look them up: (1) hours clocked on the shift clock; (2) approved paid time off from HR → Time Off — paid at the hourly rate for hourly and performance pay, and never counted toward overtime (salary already covers paid days off; for piece rate, add it as a bonus line); (3) for performance pay, task hours from that week's completed jobs — each invoice line's pricebook task hours × quantity, split evenly when several techs worked the job. Open the list to see each job; custom lines have no task hours, so check those. Nothing changes until you click Use. On Prepare Payroll, federal withholding now follows the employee's signed W-4: Step 3 credits, Step 4 other income, deductions and extra withholding, and Exempt. The Detail view shows what the W-4 changed."
      },
      {
        "h": "Device security — one computer + one phone",
        "body": "Clocking in and opening the app bind to the device you're on. Each person can be signed in on at most one computer and one phone at the same time — never two of the same kind. That keeps the field app one-per-person, so a login can't be shared to clock someone else in, while a manager can still work a desktop and a phone at once. Opening a second computer (or a second phone) locks the first with a \"Locked for security\" screen. The device-security panel on this page logs new devices, switches, and rapid back-and-forth switching (flagged red), and an org admin can reset an employee's device here when they replace a phone. Only the platform owner is exempt."
      }
    ]
  },
  {
    "id": "sign-in-log",
    "title": "Sign-In Log",
    "area": "Admin",
    "keywords": [
      "sign-in",
      "sign in",
      "sign-out",
      "log",
      "audit",
      "security",
      "access",
      "session"
    ],
    "purpose": "A security audit trail of who signed in and out of Journey and when. Admin-only.",
    "sections": [
      {
        "h": "Good to know",
        "body": "Use it to review app access. This is about signing into the software, not clocking in for work — for hours worked, see Time Clock. Note the sign-in rule: each person can be signed in on only one computer and one phone at a time; a second device of the same kind locks the first, and those device switches are detailed on the Time Clock's device-security panel."
      }
    ]
  },
  {
    "id": "settings",
    "title": "Settings",
    "area": "Admin",
    "keywords": [
      "settings",
      "page settings",
      "gear",
      "my preferences",
      "starting page",
      "call handling",
      "when a call comes in for me",
      "company",
      "logo",
      "branding",
      "time zone",
      "jobs & customers",
      "tasks",
      "sales tax",
      "job types",
      "routing",
      "dispatch",
      "business hours",
      "holidays",
      "online booking",
      "service requests",
      "qr",
      "permitting",
      "workforce",
      "pay rates",
      "pay period",
      "financials",
      "stripe",
      "collections",
      "quickbooks",
      "admin only"
    ],
    "purpose": "Settings is one page with a section for each main menu heading. My Preferences applies only to you; every other section is for admins and applies to the whole company. Any page that has settings has a ⚙ Page Settings button that jumps straight to its section.",
    "sections": [
      {
        "h": "Finding the setting you need",
        "items": [
          "1. From any page that has settings, click ⚙ Page Settings in the top bar. Settings opens at that page’s section, highlighted.",
          "2. Make your change and click that setting’s Save button (some dropdowns and checkboxes save as soon as you change them and show \"Saved ✓\").",
          "3. Click \"← Back to [page]\" at the top to return to where you were.",
          "Or open Settings directly and click a heading in the left-hand list to jump to that section."
        ]
      },
      {
        "h": "Who can change what",
        "items": [
          "My Preferences is open to everyone and only affects you.",
          "Every other section is marked \"Admin only\". If you are not an admin, it shows 🔒 in the left list and reads \"Only an admin can change these settings.\""
        ]
      },
      {
        "h": "What is in each section",
        "items": [
          "My Preferences: \"Your starting page\" (where the app opens when you sign in) and \"When a call comes in for me\" (how the receptionist handles calls meant for you — see below).",
          "Company: Logo, App Icon, Brand colors, Business contact info, and Time zone.",
          "Jobs & Customers: Tasks (how long completed tasks stay before they archive; default 3 weeks, or \"Always show\"), Sales tax, and Job types.",
          "Dispatch: Business hours (with holidays), Online booking rules, and Service requests (QR stickers) — how many days before finished requests archive (default 30).",
          "Permitting: \"Track installation permits\". When on, a Permit section appears on System Estimates and permits show on the customer profile.",
          "WorkForce: Call handling for the team, Employee pay rates, and Payroll pay period. Roles and team members are managed on the Roles & Tags and Team pages.",
          "Financials & Payments: Payments (connect your Stripe account so card payments go straight to you), Collections & reminders, and QuickBooks.",
          "Inventory Central: a link to the separate Inventory Settings page."
        ]
      },
      {
        "h": "When a call comes in for me",
        "items": [
          "1. In My Preferences, pick your First choice: Transfer the call to me if I’m available, Forward the call to my cell phone, Take a message, or Book an appointment on my calendar.",
          "2. Pick \"If that isn’t possible\" (your fallback), or leave \"— nothing else —\".",
          "3. If you chose forwarding, enter the cell phone number to forward to.",
          "4. Add optional notes for the receptionist, then click Save.",
          "Admins can set this for each office or management team member in WorkForce → \"Call handling for the team\". Anyone not set defaults to \"Take a message\"."
        ]
      },
      {
        "h": "Job types & routing",
        "items": [
          "Job types fill the Type dropdown when creating a job, and each type’s settings decide how the job behaves: its estimate format (service/repair or a full system proposal), default pricebook, and billing behavior.",
          "Add a Commercial type and set its pricebook to Commercial Flat Rate when you do commercial work.",
          "Turn a type off instead of deleting it if past jobs still use it.",
          "A job type can be linked to a Checklist; any checklist you create shows in the dropdown right away."
        ]
      },
      {
        "h": "Good to know",
        "body": "Platform owners pick the organization at the top (\"Viewing organization\"). Settings changes apply right away for everyone in the organization, except My Preferences, which is just yours."
      }
    ]
  },
  {
    "id": "vendors-suppliers",
    "title": "Vendors & Suppliers (equipment brands and distributors)",
    "area": "Admin",
    "keywords": [
      "distributor",
      "supply house",
      "supplier",
      "vendor",
      "brand",
      "order equipment",
      "nearest branch",
      "johnstone",
      "ferguson",
      "gemaire",
      "carrier enterprise",
      "baker",
      "lennox",
      "goodman",
      "daikin",
      "trane",
      "rheem"
    ],
    "purpose": "Tick the equipment brands you install and Journey adds the nearest distributor branch that sells each one to your vendor list, ready for ordering.",
    "sections": [
      {
        "h": "How it works",
        "items": [
          "Settings → Vendors & Suppliers. Add a brand you install; Journey picks the closest branch that sells it, measured from your business ZIP code, and adds it to your vendor list as the preferred source for that brand.",
          "Change distributor shows every other branch that sells the brand, nearest first. Find a distributor by name adds a supplier without tying it to a brand.",
          "Removing a brand asks first, then takes the distributor off as the preferred source."
        ]
      },
      {
        "h": "What the tags mean",
        "items": [
          "Sells this brand — the distributor carries the brand at its branches.",
          "Not confirmed — call first — the brand isn't confirmed for that branch.",
          "Parts / referral only — a warranty-parts counter or referral, not a place to buy the equipment."
        ]
      },
      {
        "h": "Good to know",
        "body": "The distributor list is shared across Journey and kept up to date by Journey. If a branch you use is missing, use Find a distributor by name or add it on your vendor list."
      }
    ]
  },
  {
    "id": "announcements",
    "title": "Announcements",
    "area": "Admin",
    "keywords": [
      "announcement",
      "announcements",
      "banner",
      "notice",
      "broadcast",
      "company-wide"
    ],
    "purpose": "Post a message that shows as a banner to everyone in your organization — handy for company-wide notices.",
    "sections": [
      {
        "h": "How to use it",
        "body": "Create an announcement and it appears as a banner across the app for your team until you remove it."
      }
    ]
  },
  {
    "id": "hr",
    "title": "Human Resources",
    "area": "Human Resources",
    "keywords": [
      "hr",
      "human resources",
      "employee",
      "employees",
      "headcount",
      "hiring",
      "onboarding",
      "discipline",
      "separation",
      "termination",
      "certification",
      "license",
      "skills",
      "scorecard",
      "documents",
      "time off",
      "pto",
      "compliance",
      "roster",
      "login accounts",
      "add employee",
      "add from logins"
    ],
    "purpose": "The people module — headcount, a compliance watchdog for expiring certifications and licenses, and the full employee lifecycle from hire to separation. It’s a paid add-on; turn it on in HR Settings.",
    "sections": [
      {
        "h": "The pieces",
        "items": [
          "HR Dashboard — headcount, tracked certifications, and open compliance flags at a glance, with a QuincyAI briefing.",
          "Employees — the people record: contact, role, pay/tax profile, and history.",
          "Job Descriptions, Hiring, and Onboarding — define roles, track applicants, and run new-hire checklists.",
          "Discipline and Separations — document write-ups and offboarding, so there’s a clean record.",
          "Certifications & Licenses and the Skills Matrix — who holds what (EPA 608, NATE, driver’s licenses) and who can do what.",
          "Scorecards, Documents, and Time Off — performance metrics, stored HR files, and PTO requests and balances."
        ]
      },
      {
        "h": "Getting your roster in fast",
        "items": [
          "Employees are separate from login accounts on purpose — a person can be an employee with no login (a seasonal helper), or a login you don't score. Every HR page (Scorecards, Skills, Certifications, Time Off) lists employees, so build the roster first or those pages look empty.",
          "Fastest way: on Employees, click \"+ From login accounts\", check the people who already sign in, and Add selected — each becomes an active employee linked to their login in one step. Accounts already linked are greyed out so you can't double-add.",
          "Or click \"+ New Employee\" to add someone by hand, with an optional login link — use this for staff who don't sign in.",
          "Either way, open the new record's Edit to fill in pay, role, and hire date. The moment an employee exists, they appear everywhere else in HR."
        ]
      },
      {
        "h": "The compliance watchdog",
        "body": "The dashboard flags expiring or expired certifications and licenses and any open compliance items, most urgent first. The same certification records back the EPA-cert check on the Refrigerant Usage Log — so keeping HR current pays off across the app."
      },
      {
        "h": "Good to know",
        "body": "HR is the fuller module and implies Payroll access. Turn it on and set defaults in HR Settings before entering people."
      }
    ]
  },
  {
    "id": "employees",
    "title": "Employees (HR Roster)",
    "area": "Human Resources",
    "keywords": [
      "employees",
      "roster",
      "add employee",
      "login accounts",
      "add from logins",
      "direct deposit",
      "pay",
      "hire date",
      "staff",
      "headcount",
      "ssn"
    ],
    "purpose": "The people roster every HR page draws from — add staff, link them to logins, and hold pay, tax, and direct-deposit details securely.",
    "sections": [
      {
        "h": "Employees are separate from logins",
        "body": "An employee record and a sign-in account are two different things, on purpose: someone can be an employee with no login (a seasonal helper), or a login you don't track as an employee. Every HR page — Scorecards, Skills, Certifications, Time Off — lists employees, so if this roster is empty those pages look blank. Build it first."
      },
      {
        "h": "Two ways to add people",
        "items": [
          "“+ From login accounts” — the fast path. Check everyone who already signs in and add them all at once; each becomes an active employee linked to their login. Accounts already linked are greyed out so you can't double-add.",
          "“+ New Employee” — add someone by hand, with an optional login link. Use this for staff who don't sign in."
        ]
      },
      {
        "h": "Fill in the details (Edit)",
        "body": "Open a record's Edit to set pay type and rate, hire date, role, and — under Secure info (encrypted) — the Direct Deposit routing and account numbers and SSN. Secure fields are stored encrypted; only office roles can save or reveal them, and employees never see them. Deactivating someone keeps their history; use the Show inactive toggle to see past staff."
      }
    ]
  },
  {
    "id": "scorecards",
    "title": "Employee Scorecards",
    "area": "Human Resources",
    "keywords": [
      "scorecard",
      "scorecards",
      "metrics",
      "performance",
      "review",
      "quarter",
      "quarterly",
      "technician",
      "rating",
      "goals",
      "minimum",
      "customer experience",
      "productivity",
      "professionalism",
      "workmanship"
    ],
    "purpose": "Fair, numbers-based quarterly performance scorecards — you define the metrics, record each quarter's values, and get an evidence-grounded review draft. Turn it on in HR Settings.",
    "sections": [
      {
        "h": "Measures by position, and the company average",
        "items": [
          "Manage metrics → \"Which measures apply to each position\": tick the measures that count for each job description. Measures that don't apply are greyed out on that person's scorecard and left out of the count. A position with nothing ticked uses every measure.",
          "Set each employee's position on their Employee File.",
          "The Company avg column shows the average across all employees for that measure this quarter, with ▲ above / ▼ below. Comparisons are always to the team average — never to another individual. Employees see the same comparison in their own records."
        ]
      },
      {
        "h": "What it is for",
        "body": "A quarterly performance record built on real numbers, not opinions. You choose the metrics that matter, record each person's results per quarter, and every quarter is kept as a permanent history. It's built to be fair and defensible: cells that miss the accepted minimum are highlighted, and last quarter shows next to this one so trends are plain."
      },
      {
        "h": "Set up your metrics (Manage metrics)",
        "items": [
          "Click “Manage metrics”. Add a metric with a Category (Customer experience, Productivity, Responsible revenue generation, Professionalism, Workmanship, or your own via “Other”), a name, a unit, and a Goal direction — higher is better, lower is better, or just track the actual value.",
          "Set the Minimum accepted rating where one applies; results under it get flagged.",
          "In a hurry, click “Load starter metrics” to drop in a standard set of 11 you can edit, instead of starting blank. Edit or Archive any metric later.",
          "Or pick from the metric catalog: under Manage metrics, tick the ones you want and click Add. A green “Journey can source” tag means Journey already holds the data (jobs, invoices, estimates, time clock, certifications); a grey “You enter” tag means you supply the number. Automatic value-fill for the sourced metrics is rolling out, so until a metric is wired you still enter its value by hand."
        ]
      },
      {
        "h": "Record a quarter",
        "items": [
          "Pick the Employee, Quarter, and Year, then click “Record / edit [quarter]”, enter each metric's value, and Save.",
          "Cells that miss the minimum are highlighted; the prior quarter shows beside the current one. Nothing is overwritten — use the quarter/year selectors to review any past quarter."
        ]
      },
      {
        "h": "Manager notes & goals — and the fair AI draft",
        "body": "Write a short summary and next-quarter goals; the employee sees these on their scorecard. Click “✦ Draft summary from the metrics” and the assistant writes a balanced summary using ONLY the numbers you recorded — it credits genuine strengths and names shortfalls even-handedly, notes improvement or decline versus last quarter, and never invents a figure or speculates about the person's character, motives, or anything personal. It's a draft: review and edit before saving."
      },
      {
        "h": "Good to know",
        "body": "Scorecards must be turned on in HR Settings, and the page lists people from your Employees roster — add them there first. The whole point is honesty: the review is grounded strictly in recorded numbers, so a scorecard can back up a raise, a coaching conversation, or a hard decision with evidence rather than opinion."
      }
    ]
  },
  {
    "id": "marketing",
    "title": "Marketing",
    "area": "Marketing",
    "keywords": [
      "marketing",
      "campaign",
      "campaigns",
      "channel",
      "channels",
      "content",
      "draft",
      "approval",
      "queue",
      "review",
      "reviews",
      "reputation",
      "leads",
      "demand",
      "social",
      "google"
    ],
    "purpose": "Demand generation and reputation — channels and campaigns, a queue of AI-drafted content awaiting your approval, leads, and customer review requests. It’s a paid add-on.",
    "sections": [
      {
        "h": "The pieces",
        "items": [
          "Marketing Center — the KPIs: channels, active campaigns, drafts awaiting your yes, leads, and review requests.",
          "Approval Queue — AI-drafted posts and messages that wait for your approval before anything goes out. Nothing publishes on its own.",
          "Channels & Assets — the built-in and custom channels you market through, and the brand assets used.",
          "Reviews — review requests and your reputation. Reviews are the top contractor-marketing lever: a request goes out when a job is marked complete."
        ]
      },
      {
        "h": "Good to know",
        "body": "The customer review link a request points to is your per-organization Google review link, set in Settings. Drafts always wait for a person — the Marketing Center leads with anything sitting in the approval queue."
      }
    ]
  },
  {
    "id": "my-portal",
    "title": "My Pay & Benefits",
    "area": "Personal",
    "keywords": [
      "my pay",
      "my benefits",
      "self service",
      "portal",
      "pay stub",
      "paycheck",
      "benefits",
      "tax profile",
      "time off",
      "w-4",
      "direct deposit",
      "personal"
    ],
    "purpose": "Your own self-service page — your pay stubs, benefits, tax and direct-deposit profile, and time off, without going through the office.",
    "sections": [
      {
        "h": "How to use it",
        "body": "Open My Pay & Benefits to see your recent paychecks, your benefits and deductions, your tax/direct-deposit details, and your time-off balance and requests. It shows only your own information."
      }
    ]
  },
  {
    "id": "team-communications",
    "title": "Team Communications",
    "area": "WorkForce",
    "keywords": [
      "team communications",
      "call messages",
      "take a call",
      "take a call for",
      "call for a team member",
      "message",
      "phone message",
      "transfer",
      "forward",
      "appointment",
      "receptionist",
      "notification",
      "desktop notification",
      "badge",
      "mark handled",
      "reopen",
      "text archive",
      "call handling"
    ],
    "purpose": "Team Communications (under WorkForce) is where calls taken for team members are logged and delivered: messages, appointment requests, and notes about transferred or forwarded calls. Each person follows their own call instructions, gets notified, and works their own inbox. The Text Archive lives here too.",
    "sections": [
      {
        "h": "Step 1 — everyone sets how their calls are handled",
        "items": [
          "1. Go to Settings → My Preferences → \"When a call comes in for me\".",
          "2. Choose a First choice and a fallback (\"If that isn’t possible\"): transfer the call, forward it to your cell, take a message, or book an appointment.",
          "3. Enter your cell number if you chose forwarding, add any notes for the receptionist, and click Save.",
          "Admins can set this for the whole team in Settings → WorkForce → \"Call handling for the team\". Anyone not set defaults to \"Take a message\"."
        ]
      },
      {
        "h": "Step 2 — taking a call for someone",
        "items": [
          "1. Click \"📞 Take a call for…\" (top of this page), or \"📞 Call for a team member\" on the Call Console.",
          "2. Pick who the call is for. Their instructions appear: first choice, what to do if that is not possible, any cell number, and their notes.",
          "3. Click what you did: Transfer, Forward to cell, Take a message, or Book appointment. ★ marks their first choice.",
          "4. Enter the caller’s name and phone. For a message, type the message. For an appointment, type what it is about and pick the date and time.",
          "5. Tick Urgent if it cannot wait.",
          "6. Click \"Send message\", \"Book & notify\", \"Log transfer & notify\", or \"Log forward & notify\".",
          "A message or appointment needs the caller’s name or phone; a message also needs the message text."
        ]
      },
      {
        "h": "What the person receives",
        "items": [
          "The 📨 button in their top bar turns red and shows how many of their messages are not yet handled. Clicking it opens this page. The count goes down as they click \"Mark handled\".",
          "A desktop notification pops up for each new message while Journey is open (marked URGENT when ticked). The browser asks for permission the first time you click the 📨 button; allow it to get pop-ups.",
          "New messages are checked about every 30 seconds."
        ]
      },
      {
        "h": "Working your inbox",
        "items": [
          "My call messages: calls taken for you. Everyone: all messages for the whole team (shown to admins, reception, and dispatch).",
          "Each card shows the type (Message, Appointment request, Call transferred, Call forwarded), the caller and a \"call back\" link, when it was taken and by whom, the appointment time (📅), and the message. Urgent cards have a red edge.",
          "1. Handle the call, then click \"Mark handled\". It drops off the list.",
          "2. Tick \"Show handled\" to see handled messages again; click Reopen to put one back on the list.",
          "The Text Archive button opens customer text threads."
        ]
      },
      {
        "h": "Current limits",
        "items": [
          "Transfers and forwards are done on your phone for now. Journey records them and notifies the person; this becomes one click once the phone system is connected.",
          "A booked appointment shows in the person’s messages. It is not added to the Calendar yet."
        ]
      },
      {
        "h": "Good to know",
        "body": "Find it under WorkForce → Team Communications, with Call Messages and Text Archive underneath. Everything is scoped to your organization."
      }
    ]
  },
  {
    "id": "hr-records",
    "title": "Employee Files, Discipline, Separations & Time Off",
    "area": "Human Resources",
    "keywords": [
      "employee file",
      "personnel file",
      "discipline",
      "write-up",
      "rescind",
      "override",
      "separation",
      "termination",
      "reinstate",
      "archive",
      "time off",
      "pto",
      "approve time off",
      "out",
      "dispatch",
      "skills matrix",
      "classification",
      "shared with employee",
      "my records",
      "history",
      "print for signature"
    ],
    "purpose": "How Journey keeps a clean, legally careful record of each employee — one Employee File per person, discipline and separations with a full change history, and time off that dispatch can see.",
    "sections": [
      {
        "h": "Employee File (HR → Employee Files)",
        "items": [
          "One page per employee pulling together their position, discipline, separations, scorecard, certifications and documents.",
          "Set the employee's Position (job description) here — it decides which scorecard measures count for them.",
          "Each discipline record, separation and document has a Shared / Hidden switch. Shared items appear in the employee's own records (My Records → My File / Documents). Scorecards and certifications always show to the employee.",
          "Medical, drug-test and leave (FMLA) records do not belong in the Employee File — keep them in a separate confidential file."
        ]
      },
      {
        "h": "Discipline",
        "items": [
          "Click a record to open it: details, improvement plan, who issued it, and its full history.",
          "Print for signature — a printable notice with an acknowledgment statement and lines for the employee, supervisor and a witness (if the employee declines to sign). Signing confirms receipt, not agreement.",
          "Edit… — change the record; you must give a reason, and the original wording is kept in the history.",
          "Override / rescind… — voids the action with a reason. It stays on file marked Rescinded and stops counting as active discipline (its follow-up no longer flags on the HR Dashboard).",
          "Delete… — with a reason. The record is hidden but kept (marked Deleted) so retention rules are still met; Restore brings it back. Tick Show rescinded & deleted to see them."
        ]
      },
      {
        "h": "Separations",
        "items": [
          "The reason is a single choice from a behavior-only list (resignation, no-call/no-show, attendance, insubordination, policy violation, job abandonment, layoff, not specified). There are deliberately no competency or accusation reasons.",
          "Row buttons: 🖨 print the official record, Archive / Unarchive, Delete… (with a reason, kept as Deleted), and Add to file (share with the employee).",
          "Open a record for Edit… (with reason) and Reinstate employee… (with reason) — reinstating marks the separation Reinstated and makes the employee active again.",
          "Views: Current, Archived, and All (including deleted)."
        ]
      },
      {
        "h": "Time off",
        "items": [
          "Employees request time off in My Records → Time off (in the field app: My Records in the jobs header).",
          "Settings → WorkForce → Time off: turn \"Time-off requests need approval\" on or off. Off = requests are approved automatically.",
          "When approval is on, people with the Approve time off permission (Owners and Supervisors tags and field supervisors by default — change it on Roles & Tags) get each request in their Agent Inbox and approve or deny it on HR → Time Off.",
          "Approved time off shows on the Dispatch Station and the Calendar as 🌴 Out, and Journey warns you if you try to assign a job to someone who's out that day. The record itself stays in HR.",
          "Sending approved time-off hours into payroll arrives with the upcoming Payroll update."
        ]
      },
      {
        "h": "Skills Matrix and job classifications",
        "items": [
          "Skills run down the side and employees across the top. Everyone active on the Team appears — Journey creates a basic HR record for anyone who didn't have one (fill in their pay on Employees).",
          "Job Descriptions: Classification is now a dropdown of common HVAC roles, plus \"+ Add new classification…\" for your own."
        ]
      }
    ]
  },
  {
    "id": "hr-hiring-docs",
    "title": "Hiring, Required Documents, Signing & Recording",
    "area": "Human Resources",
    "keywords": [
      "hiring",
      "application",
      "apply",
      "application link",
      "screening",
      "interview",
      "questions",
      "print",
      "i-9",
      "w-4",
      "e-verify",
      "new hire report",
      "florida",
      "required documents",
      "retention",
      "legal hold",
      "delete",
      "archive",
      "policy",
      "handbook",
      "acknowledge",
      "sign",
      "signature",
      "record meeting",
      "recording",
      "consent",
      "transcript"
    ],
    "purpose": "Hire with job-related forms, keep every required document on file, have employees sign their W-4 and policies in the app, and record discipline meetings — all with the legal guardrails built in.",
    "sections": [
      {
        "h": "Hiring",
        "items": [
          "Online application: HR → Hiring shows your company's application link. Copy it to your website, job posts or a text message. Applicants fill it out on their phone — no login — and it lands in Applied with an Agent Inbox notice to people who manage hiring. Turn \"Accepting applications\" off any time.",
          "The application asks only job-related questions (work authorization, 18+, driver's license, experience, work history, references). It never asks age, date of birth, marital status, religion or other protected information.",
          "Click an applicant's name to open their record: the application, a Phone Screening form and an Interview Evaluation form (structured questions rated 1–5, with a recommendation). Print any form blank or filled.",
          "Manage questions (also in Settings → WorkForce): add your own questions to the application, screening or interview — for every position or just one.",
          "Rejected applicants are kept 1 year after the decision (federal rule), then deleted automatically — unless you tick Legal hold because a claim or charge was filed. Reconsider moves them back to Applied."
        ]
      },
      {
        "h": "Required documents (HR → Documents)",
        "items": [
          "Required documents shows every active employee against every required document — federal plus their work state (Florida now). Click any cell to see what's needed and fix it.",
          "Form I-9: use the official USCIS form, upload the signed copy, and record the Section 2 inspection (who, when, List A or List B + C). Journey doesn't e-sign I-9s — that needs a specially certified system.",
          "Form W-4: employees sign it in My Records; it updates the payroll tax profile. A paper W-4 can be uploaded instead.",
          "Florida: record the E-Verify case number (required at 25+ employees) and the date you filed the Florida New Hire Report (due within 20 days of hire — Journey flags it overdue). Florida has no state withholding form."
        ]
      },
      {
        "h": "Keeping and deleting records",
        "items": [
          "Each document's keep-until date is worked out automatically: the longer of the legal minimum for its category and 3 years after the employee's separation (W-4 and tax records: 4 years). You can set a date yourself instead.",
          "Documents archive automatically 7 days after a separation, and are permanently deleted (file and record) after their keep-until date. Policy and benefit documents are never deleted automatically.",
          "Documents due for deletion in the next 30 days are listed at the top of All documents. Put an employee on Legal hold (Documents or their Employee File) and nothing of theirs is deleted while it's on.",
          "Medical, drug-test and leave records go in the Medical / leave (confidential) category — never shown in the Employee File or to the employee.",
          "Filter by Current / Archived / All, search by name or title, and archive or unarchive everything shown at once."
        ]
      },
      {
        "h": "Policies to sign and electronic signatures",
        "items": [
          "Documents → Policies to sign: publish your handbook, safety, vehicle and other policies (paste the text and/or attach the PDF). Every active employee sees it in My Records → Forms to sign and acknowledges it.",
          "Editing the text creates a new version, and everyone is asked to acknowledge it again. You can see who has signed each one.",
          "Every signature records the typed name, the exact statement agreed to, the time, IP address and device, plus a fingerprint (SHA-256) proving the content didn't change. Print a certificate from Signed forms, the Employee File, or the employee's own records."
        ]
      },
      {
        "h": "Recording a discipline meeting",
        "items": [
          "Open a discipline record → 🎙 Record a meeting. Florida requires everyone present to consent, so list each person and tick that they consent — recording won't start until all have.",
          "Read the consent statement aloud as soon as recording starts, so the consent is on the recording too. If anyone declines, don't record.",
          "Chrome and Edge show a live transcript; you can correct it, then ✦ Summarize for the record. The audio is stored privately; tick \"In employee's file\" to share the summary and transcript with the employee.",
          "Recordings are deleted automatically 3 years after the employee's separation (unless on legal hold)."
        ]
      }
    ]
  },
  {
    "id": "ai-front-office",
    "title": "Texting Receptionist, Missed-Call Text-Back, Website Buttons & QR Codes",
    "area": "Admin",
    "keywords": [
      "text",
      "texting",
      "sms",
      "texting receptionist",
      "text booking",
      "missed call",
      "text back",
      "website",
      "talk to us",
      "text us",
      "widget",
      "clara",
      "web call",
      "qr",
      "qr code",
      "sticker",
      "sign",
      "truck"
    ],
    "purpose": "Four ways for customers to reach you any hour: your AI receptionist answers texts, texts back callers you missed, talks or texts from your website, and a QR code puts your text line on trucks, signs and invoices.",
    "sections": [
      {
        "h": "Where to find it",
        "body": "Settings → AI Agents (owners and admins). These use your company's AI receptionist and your own texting number, so both need to be set up first."
      },
      {
        "h": "Texting receptionist",
        "items": [
          "Turn it on and your AI receptionist answers customer texts the way it answers the phone: it answers questions and helps book service.",
          "Choose After hours only (the office answers during business hours) or Always.",
          "Every conversation is saved in the Text Archive, and the office can step in at any time."
        ]
      },
      {
        "h": "Missed-call text-back",
        "items": [
          "When a caller hangs up before talking, or the call lasts under 20 seconds, Journey texts them right after the call so the job isn't lost.",
          "Write your own message or use the default. \"Reply STOP to opt out.\" is added to the end automatically.",
          "Each number gets at most one text a day, and none if they are already texting with your office. Calls between 9 PM and 8 AM get their text at 8 AM."
        ]
      },
      {
        "h": "Your website: Talk to us and Text us buttons",
        "items": [
          "Turn it on, click Copy website code, and paste the code into your website just before </body> (or send it to whoever manages your site).",
          "Talk to us starts a voice call with your AI receptionist right in the visitor's browser. Text us opens a text to your number on phones.",
          "Built-in limits stop one visitor from running up calls."
        ]
      },
      {
        "h": "Text us QR code for print",
        "items": [
          "Print sign and stickers gives a full-page \"Need service? Text us!\" sign and a sheet of stickers.",
          "Open QR code full size gives a large image for a printer or sign shop — for trucks, yard signs, invoices and unit stickers.",
          "Scanning opens a text to your number already filled in: \"Hi, I'd like to schedule service.\""
        ]
      },
      {
        "h": "Good to know",
        "body": "New callers and texters land on the Lead Board automatically, so every one of these channels feeds your sales pipeline."
      }
    ]
  },
  {
    "id": "customer-app-messages",
    "title": "Customer App Messages (push notifications)",
    "area": "Admin",
    "keywords": [
      "push",
      "notification",
      "customer app",
      "air care home",
      "birthday",
      "weather",
      "christmas",
      "offer",
      "news",
      "optional messages",
      "goodwill",
      "service updates"
    ],
    "purpose": "Send push notifications to your customers' phones through your company's customer app.",
    "sections": [
      {
        "h": "Automatic messages",
        "items": [
          "Service Updates (on-my-way, appointment reminders, invoices) and Goodwill notes (birthday greeting from the technician, weather heads-ups, a Christmas Eve greeting) go out on their own.",
          "Edit the wording of any automatic message, or switch one off."
        ]
      },
      {
        "h": "Sending your own",
        "items": [
          "Use Send a message for Optional Messages: news, seasonal reminders and offers.",
          "Send a test to one customer first to see exactly what arrives.",
          "The log shows everything that was sent and to how many people."
        ]
      },
      {
        "h": "Who receives them",
        "items": [
          "Customers choose in the app which kinds of messages they want. This page only reaches customers who said yes to that kind."
        ]
      }
    ]
  },
  {
    "id": "estimate-app-setup",
    "title": "Estimate App Setup",
    "area": "Admin",
    "keywords": [
      "estimate app",
      "online estimate",
      "what's included",
      "brand logos",
      "price adders",
      "duct cleaning app",
      "system estimate"
    ],
    "purpose": "Set up what your customer-facing online Estimate App shows: what's included in each quote, price adders, brand logos and the Duct Cleaning App.",
    "sections": [
      {
        "h": "What's included in the quote",
        "items": [
          "One list per system group (split systems, package units, gas furnace systems).",
          "These are the same lists System Estimate Setup uses, so a change here shows on both."
        ]
      },
      {
        "h": "Price adders and logos",
        "items": [
          "Price adders set extra charges the app adds to a quote.",
          "Brand logos show on the app's brand pages and on each quote."
        ]
      },
      {
        "h": "Duct Cleaning App",
        "items": [
          "Settings for the stand-alone duct cleaning estimate app live here too."
        ]
      }
    ]
  },
  {
    "id": "financials",
    "title": "Financials dashboard",
    "area": "Financials",
    "keywords": [
      "financials",
      "a/r aging",
      "accounts receivable",
      "collected",
      "billed",
      "money in",
      "money out",
      "chase",
      "past due"
    ],
    "purpose": "Money in and money out at a glance: what you're owed, how old it is, and who to chase first.",
    "sections": [
      {
        "h": "What's on it",
        "items": [
          "A/R aging: what customers owe, split into current (0–30 days), 31–60, 61–90 and 90+ days.",
          "Collected vs billed: how much of what you invoiced actually came in.",
          "Top accounts to chase: the biggest and oldest balances first."
        ]
      },
      {
        "h": "Who can see it",
        "items": [
          "Financials are restricted to people with financial access. Others see a Restricted notice."
        ]
      }
    ]
  },
  {
    "id": "financing-central",
    "title": "Financing Central and Financing Options",
    "area": "Financials",
    "keywords": [
      "financing",
      "lender",
      "loan",
      "application",
      "approved",
      "denied",
      "funded",
      "financing pipeline",
      "join a lender"
    ],
    "purpose": "Track every financed job from application to funding, manage the lenders you work with, and join new ones.",
    "sections": [
      {
        "h": "Financing Central",
        "items": [
          "Your lenders: the financing companies your company is set up with.",
          "Financing pipeline: each financed job moves through the same steps whatever the lender; the approve or deny decision is tracked separately.",
          "Join a lender: lenders from Journey's directory you can enroll with."
        ]
      },
      {
        "h": "Financing Options",
        "items": [
          "Choose which financing options customers are offered on estimates and invoices."
        ]
      }
    ]
  },
  {
    "id": "known-contacts",
    "title": "Known Others (contacts)",
    "area": "Communications",
    "keywords": [
      "known others",
      "contacts",
      "salesman",
      "friends",
      "family",
      "not a customer",
      "caller id"
    ],
    "purpose": "Everyone who isn't a customer, vendor or employee — salesmen, friends and family, and any other named contact you want on file.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Add, edit or deactivate contacts here.",
          "When a known contact calls, the Call Console shows who it is instead of an unknown number."
        ]
      }
    ]
  },
  {
    "id": "mail-inbox",
    "title": "Mail (company inbox)",
    "area": "Communications",
    "keywords": [
      "mail",
      "email",
      "inbox",
      "spam",
      "not spam",
      "company email"
    ],
    "purpose": "Your company's email, received into Journey: a copy of what reaches your real mailbox, filed automatically.",
    "sections": [
      {
        "h": "How mail is filed",
        "items": [
          "Mail from known customers, vendors and subscribers always lands in the Inbox.",
          "Unsolicited sales mail goes to Spam. You can always move it back."
        ]
      },
      {
        "h": "Teaching it",
        "items": [
          "Mark a sender as spam and future mail from them goes to Spam.",
          "Mark a message Not spam and that sender is always let through."
        ]
      }
    ]
  },
  {
    "id": "journey-followups",
    "title": "Journey follow-ups (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "follow-ups",
      "callback",
      "support issue",
      "suggestion",
      "schedule",
      "journey platform"
    ],
    "purpose": "Journey's own to-do list of call-backs, support issues, suggestions to review, info to send, vendor items and important inquiries.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Subscriber support always starts as a follow-up, and Journey schedules the support call.",
          "Schedule turns a follow-up into an appointment on the Journey calendar."
        ]
      }
    ]
  },
  {
    "id": "journey-mail-triage",
    "title": "Quincy's inbox sort (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "mail triage",
      "quincy",
      "inbox sort",
      "draft reply",
      "demo request",
      "pitch"
    ],
    "purpose": "Quincy sorts every email in the Journey inbox into the same types as calls, files the sales pitches, creates follow-ups and demo requests, and drafts replies.",
    "sections": [
      {
        "h": "Approval",
        "items": [
          "Nothing is sent until someone approves it here."
        ]
      }
    ]
  },
  {
    "id": "sales-leads",
    "title": "Sales Leads and Sales Calendar (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "sales leads",
      "demo requests",
      "sales calendar",
      "sign-ups",
      "delete demo",
      "delete booking",
      "test demo",
      "clara",
      "website booking",
      "book a demo"
    ],
    "purpose": "Journey's own sales: demo requests, the sales calendar, and sign-ups.",
    "sections": [
      {
        "h": "What's here",
        "items": [
          "Demo Requests: everyone who asked for a demo — Clara callers who said yes, bookings from journey-hvac.com and journey-hvac.com/book, emails and phone calls.",
          "Sales Calendar: demo calls and blocked time.",
          "Sign-ups / Other calls: sign-ups waiting to become customers, and Clara callers who didn't want a demo."
        ]
      },
      {
        "h": "Deleting a test or duplicate",
        "items": [
          "Every demo request and every booking on the Sales Calendar has a Delete button. You are asked to confirm first, and a deleted one cannot be brought back.",
          "Use it for tests and duplicates. For a real prospect who said no, mark the lead Lost instead so the history is kept."
        ]
      },
      {
        "h": "Who works each lead",
        "items": [
          "New demo requests and sign-ups get an owner automatically. See and change owners, and watch speed to lead, on the Team Desk."
        ]
      },
      {
        "h": "Status",
        "items": [
          "Status moves on its own when a demo is booked, marked done or canceled. Signed up and Lost are set here."
        ]
      },
      {
        "h": "Clara by text on (844) 625-1351",
        "items": [
          "Clara answers texts to Journey's 844 line, not just calls: contractors who scan the text QR code at a trade show or on the website get a real conversation. She answers from the same facts as on the phone, saves them as a lead, and books a call with Lloyd on the sales calendar.",
          "If Clara's texting is ever switched off, an instant auto-reply goes out instead (once per number every 12 hours) so no one feels ignored. STOP and HELP are always honored.",
          "Texts and Clara's replies are kept in the Text Archive (company: Journey). If you text someone yourself, Clara steps back from that conversation."
        ]
      },
      {
        "h": "Same-day follow-up drafts",
        "items": [
          "About 15 minutes after a new lead's conversation ends (call, text or website booking, with an email address), Quincy drafts a short personal follow-up email from Lloyd based on what they actually said, and confirms the booked call time if there is one.",
          "Drafts wait in the Agent Inbox (choose company Journey). Review, edit if you like, and approve; nothing is sent without your approval. Your phone gets a notice when new drafts are ready."
        ]
      },
      {
        "h": "Texting approval watch",
        "items": [
          "Every two hours Journey checks the texting registrations for the 844 line and the demo line (352) 706-4446 with Twilio.",
          "When one is approved, texting turns on for that line by itself and you get a phone notice and an email. If one is rejected, Quincy reads the reason, drafts the fix, puts it in the Agent Inbox and tells you."
        ]
      }
    ]
  },
  {
    "id": "organizations",
    "title": "Organizations (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "organizations",
      "subscribers",
      "companies",
      "time zone",
      "slug",
      "status"
    ],
    "purpose": "Every subscriber company on Journey: name, web slug, status and time zone.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Add a company, or edit its name, slug, status and time zone."
        ]
      }
    ]
  },
  {
    "id": "subscriber-watch",
    "title": "Subscriber Watch (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "subscriber watch",
      "agreement",
      "compliance",
      "alerts",
      "warning",
      "urgent"
    ],
    "purpose": "Watches subscribers' activity against the Subscriber Agreement and flags possible problems early, so you can reach out before they grow.",
    "sections": [
      {
        "h": "How it works",
        "items": [
          "Checks run every 10 minutes. New urgent and warning alerts are pushed to your phone.",
          "Report only: nothing here suspends, restricts or contacts a subscriber."
        ]
      }
    ]
  },
  {
    "id": "website-visitors",
    "title": "Website Visitors (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "website",
      "visitors",
      "analytics",
      "traffic",
      "bookings",
      "funnel",
      "journey-hvac.com",
      "campaign",
      "src"
    ],
    "purpose": "Who comes to journey-hvac.com, where they came from, what they look at, and how many book a demo or sign up. Anonymous: no names, emails or IP addresses.",
    "sections": [
      {
        "h": "Reading it",
        "items": [
          "Pick a time range at the top. Visitors are people (each browser counts once); visits are separate trips to the site.",
          "Booking funnel: visits, then visits that saw a booking page, picked a time, and booked. A big drop at one step tells you which page to improve.",
          "Where visitors came from shows Google, Facebook, YouTube and so on, plus your own tagged links, with how many of each booked.",
          "Videos watched shows plays and how far in people got. Calls and emails shows taps on the phone number or email links.",
          "Latest visits lists each recent visit: time, source, place, device, the pages in order, and whether it ended in a booking."
        ]
      },
      {
        "h": "Tag your links",
        "items": [
          "Add ?src= and a short name to any link you send out, e.g. journey-hvac.com/book?src=dec-email or journey-hvac.com/?src=tradeshow-qr.",
          "Those visits show as \"Tag: dec-email\" in Where visitors came from, so you can see which effort brings bookings."
        ]
      },
      {
        "h": "Leave your own visits out",
        "items": [
          "Open journey-hvac.com/?notrack=1 once on each computer and phone you use. That browser is no longer counted. ?notrack=0 turns counting back on.",
          "Places are approximate (from the internet connection). Phones on cellular data often show a nearby big city."
        ]
      }
    ]
  },
  {
    "id": "website-announcement",
    "title": "Website Announcement (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "website",
      "announcement",
      "banner",
      "journey-hvac.com"
    ],
    "purpose": "The banner across the top of the public journey-hvac.com website.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Turn it on or off and edit the text. The website shows it live only while it's on.",
          "Separate from the in-app Announcements."
        ]
      }
    ]
  },
  {
    "id": "training-manual",
    "title": "Training Manual",
    "area": "Help",
    "keywords": [
      "training",
      "manual",
      "guide",
      "pdf",
      "how to"
    ],
    "purpose": "The Journey operator manual, readable right inside Journey.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Everyone can read it. Print and Download PDF are for Journey Platform only."
        ]
      }
    ]
  },
  {
    "id": "entitlements",
    "title": "Plans & Entitlements (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "entitlements",
      "subscription",
      "packages",
      "trial",
      "territories",
      "requests",
      "signals",
      "pricing"
    ],
    "purpose": "Every subscriber's custom subscription, the package catalog, Estimate App territories, feature requests and what's selling.",
    "sections": [
      {
        "h": "Tabs",
        "items": [
          "Subscribers: Basic plus packages per account — on, trial with end date, comp or house, price, scheduled end, notes, usage and monthly total.",
          "Packages: what each package holds, price, what it requires and usage pricing.",
          "Territories: who holds which counties for the stand-alone Estimate Apps, caps and the waitlist.",
          "Requests: what subscribers asked for.",
          "Signals: what sells, what's used and what's asked for."
        ]
      }
    ]
  },
  {
    "id": "app-feedback",
    "title": "App Feedback and Distribution & Usage (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "app feedback",
      "ratings",
      "customer app",
      "distribution",
      "usage",
      "funnel"
    ],
    "purpose": "How subscribers' customers rate and use the customer app, across all subscribers, without customers' personal details.",
    "sections": [
      {
        "h": "App Feedback",
        "items": [
          "Every subscriber's customer-app feedback in one place: the company, what the customer did, the rating and comments. Never the customer's name, phone or email."
        ]
      },
      {
        "h": "Distribution & Usage",
        "items": [
          "How well each subscriber is getting the app into customers' hands: active customers → portal logins → signed in → store app → choices saved → phones registered.",
          "Counts only, and report only."
        ]
      }
    ]
  },
  {
    "id": "financing-directory",
    "title": "Lender Directory (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "lender directory",
      "lenders",
      "financing companies"
    ],
    "purpose": "Journey's directory of lenders subscribers can enroll with. Every subscriber can read it; only Journey Platform edits it.",
    "sections": [
      {
        "h": "Using it",
        "items": [
          "Add or update lenders here. Subscribers see them under Financing Central → Join a lender."
        ]
      }
    ]
  },
  {
    "id": "journey-platform",
    "title": "The Journey Platform menu (super admin)",
    "area": "Journey Platform",
    "keywords": [
      "journey platform",
      "run journey",
      "platform menu",
      "where is sales",
      "where is team desk",
      "subscribers",
      "journey business"
    ],
    "purpose": "Everything for running Journey itself as a business, in one place. Only super admins see it; subscribers never do.",
    "sections": [
      {
        "h": "Where it is",
        "items": [
          "Click the Journey Platform tab in the top bar, or open Journey Platform at the bottom of the left menu.",
          "Journey Calendar is also under Dispatch Station, right below Calendar, so you can switch between the job calendar and Journey's calendar quickly."
        ]
      },
      {
        "h": "Sales & Scheduling",
        "items": [
          "Journey Calendar: demos, onboarding, follow-ups and private admin appointments.",
          "Demo Requests & Sales: the pipeline of demo requests, sign-ups and Clara calls.",
          "Team Desk: who owns which lead and how fast they were contacted.",
          "Journey Follow-ups: call-backs, info to send, vendor and support to-dos.",
          "Quincy's inbox sort: Quincy sorts mail@journey-hvac.com into follow-ups and drafts replies."
        ]
      },
      {
        "h": "Subscribers",
        "items": [
          "Organizations, Subscriber Watch, Plans & Entitlements, Distribution & Usage, and Announcements to Subscribers (the banner every subscriber sees)."
        ]
      },
      {
        "h": "Website & Marketing",
        "items": [
          "Website Visitors, Website Videos and Website Announcement for journey-hvac.com."
        ]
      },
      {
        "h": "Product",
        "items": [
          "App Feedback, Field App Suggestions and the Lender Directory subscribers choose from."
        ]
      },
      {
        "h": "Shared pages",
        "items": [
          "Customers, Call Console, Call Log, Text Archive, Known Others, Mail and Agent Inbox are the same pages subscribers use. Pick Journey (Platform) as the organization to see Journey's own data."
        ]
      }
    ]
  },
  {
    "id": "journey-calendar",
    "title": "Journey Calendar (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "journey calendar",
      "demo calendar",
      "admin calendar",
      "customer calendar",
      "to schedule",
      "drag and drop",
      "zoom link",
      "in person demo",
      "confirmations",
      "reminders",
      "just tell it",
      "delete test demo"
    ],
    "purpose": "The one place Journey schedules everything: demos, onboarding, follow-ups, support, vendor and other outside appointments.",
    "sections": [
      {
        "h": "Where it is",
        "items": [
          "Journey Platform → Sales & Scheduling → Journey Calendar, or Dispatch Station → Journey Calendar (right below Calendar)."
        ]
      },
      {
        "h": "Two calendars",
        "items": [
          "Customer (teal): anything with a customer or prospect — demos, onboarding, follow-ups, support. Demo calls booked by Clara or on journey-hvac.com show here too.",
          "🔒 Admin (rose): vendor, outside and other administrative appointments. Private: only super admins and listed admin members see it.",
          "New appointments land on the right one by type. Change it with “Goes on” in the form."
        ]
      },
      {
        "h": "To schedule (left column)",
        "items": [
          "Demo requests, sign-ups waiting for onboarding, leads to call back, follow-ups and anything saved as “Not scheduled yet” wait here until booked or closed.",
          "Drag a card onto a time to book it there. If that person is busy, Journey offers whoever is free.",
          "The ✕ on a card asks: Not interested (kept in Sales as Lost) or Delete completely (tests, duplicates)."
        ]
      },
      {
        "h": "Booking",
        "items": [
          "Click an empty spot, use + New, or type a sentence in “Just tell it” and press ✨ Fill it in — Claude fills in the form, you check it and press Book.",
          "Demos and onboarding: choose 🎥 On Zoom or 🤝 In person. In person asks for their office address.",
          "Drag a booked appointment to move it. Open it to change or 🗑 Delete it."
        ]
      },
      {
        "h": "Confirmations and reminders",
        "items": [
          "With the switch on (it is by default), the customer gets a confirmation as soon as it is booked, a reminder the day before and one an hour before — by email, and by text when there is a cell number.",
          "Zoom demos carry the Journey demo Zoom link (set it on the 🎥 Demo Zoom link line). In-person ones give the address.",
          "Nothing is ever sent from the Admin calendar."
        ]
      }
    ]
  },
  {
    "id": "team-desk",
    "title": "Team Desk (Journey Platform)",
    "area": "Journey Platform",
    "keywords": [
      "team desk",
      "assign leads",
      "lead owner",
      "speed to lead",
      "reps"
    ],
    "purpose": "Shows every new lead, who owns it, and how long it has waited for a first contact.",
    "sections": [
      {
        "h": "Where it is",
        "items": [
          "Journey Platform → Sales & Scheduling → Team Desk."
        ]
      },
      {
        "h": "Using it",
        "items": [
          "Assign a lead to a team member from its row. Leads with no owner are flagged as the minutes pass."
        ]
      }
    ]
  }
]

export const ROUTE_HELP = {
  "/team": "team-roles",
  "/roles": "team-roles",
  "/on-call": "on-call",
  "/time-clock": "time-payroll",
  "/payroll": "time-payroll",
  "/session-log": "sign-in-log",
  "/settings": "settings",
  "/announcements": "announcements",
  "/rewards/employees": "employees",
  "/rewards/employee-file": "hr-records",
  "/rewards/job-descriptions": "hr",
  "/rewards/hiring": "hr-hiring-docs",
  "/rewards/onboarding": "hr",
  "/rewards/discipline": "hr-records",
  "/rewards/separations": "hr-records",
  "/rewards/certifications": "hr",
  "/rewards/skills": "hr-records",
  "/rewards/scorecards": "scorecards",
  "/rewards/documents": "hr-hiring-docs",
  "/rewards/time-off": "hr-records",
  "/rewards/settings": "hr",
  "/rewards": "hr",
  "/marketing/queue": "marketing",
  "/marketing/channels": "marketing",
  "/marketing/reviews": "marketing",
  "/marketing": "marketing",
  "/my": "my-portal",
  "/team-communications": "team-communications",
  "/customer-app-messages": "customer-app-messages",
  "/app-customers": "app-customers",
  "/customer-feedback": "customer-feedback",
  "/estimate-app-setup": "estimate-app-setup",
  "/financials": "financials",
  "/financing-central": "financing-central",
  "/financing-options": "financing-central",
  "/payouts": "payouts-financing",
  "/known-contacts": "known-contacts",
  "/mail": "mail-inbox",
  "/journey-followups": "journey-followups",
  "/journey-mail": "journey-mail-triage",
  "/sales-leads": "sales-leads",
  "/organizations": "organizations",
  "/subscriber-watch": "subscriber-watch",
  "/website-announcement": "website-announcement",
  "/website-visitors": "website-visitors",
  "/training": "training-manual",
  "/entitlements": "entitlements",
  "/app-feedback": "app-feedback",
  "/app-usage": "app-feedback",
  "/financing-directory": "financing-directory",
  "/journey-calendar": "journey-calendar",
  "/team-desk": "team-desk",
  "/website-videos": "journey-platform",
  "/pricebook-duct-cleaning": "duct-cleaning",
  "/warranty-registration-links": "warranty-registrations"
}
