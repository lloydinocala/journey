// Help articles — Permitting section. One file per section so edits stay local.
// Shape: export const HELP_ARTICLES (array) + ROUTE_HELP (route -> article id).
// Aggregated by ./HelpArticles.js. Keep article ids unique across ALL section files.

export const HELP_ARTICLES = [
  {
    "id": "warranty-registrations",
    "title": "Warranty Registrations",
    "area": "Permitting",
    "keywords": [
      "warranty",
      "registration",
      "register",
      "new system",
      "retrofit",
      "install",
      "serial",
      "model",
      "manufacturer",
      "30 days",
      "extended warranty",
      "pull from equipment"
    ],
    "purpose": "New systems must be registered with the manufacturer within 30 days of install to secure the extended warranty. This page tracks every new install so none slip past the deadline.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Every new-system (Retrofit) install creates a warranty record here automatically, so there is nothing to remember to add. Your job is to fill in the equipment details, register the system on the manufacturer’s site, and record the date — before the 30-day clock runs out."
      },
      {
        "h": "Working a registration",
        "items": [
          "Use the filter buttons — Unregistered (default), All, Registered — to focus the list.",
          "Each card shows the customer (linked to their file) and the job (linked to the job), with a countdown pill: grey \"N days left\", amber at 7 or fewer, red when overdue, green once registered.",
          "Fill the equipment grid (install date, brand, outdoor/indoor/furnace models and serials), or click \"Pull from Equipment on File\" to auto-fill the blank fields from the property’s equipment record.",
          "Register the system on the manufacturer’s website (outside Journey), then enter that date in \"Registered on\" and click Save. The pill flips to green and the record leaves the Unregistered list."
        ]
      },
      {
        "h": "Good to know",
        "body": "Records are generated from Retrofit jobs — there is no way (and no need) to create one by hand here. Unregistered systems within the window also surface on the Operations Dashboard, most urgent first, and on the customer’s file. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "permits",
    "title": "Permits (Permitting Station)",
    "area": "Permitting",
    "keywords": [
      "permit",
      "permits",
      "permitting",
      "noc",
      "notice of commencement",
      "ahri",
      "inspection",
      "package",
      "authority",
      "application",
      "install",
      "po number",
      "property card",
      "appraiser",
      "quincy fills",
      "print permit"
    ],
    "purpose": "The Permitting Station takes an approved new system from the signed estimate to a passed final inspection. Each install becomes a permit package, worked one step at a time. Quincy fills in as much as it can at every step, so a permit can be filed within minutes of the customer saying yes.",
    "sections": [
      {
        "h": "What it is for",
        "body": "When a System Estimate is approved, the install shows up here ready to start. Open it and work down the steps; each step turns from red to blue when it is complete. \"Needs a hand\" tiles at the top jump straight to the installs waiting on you."
      },
      {
        "h": "The steps",
        "items": [
          "Step 1 — Order Equipment / Verify Availability: the equipment comes from the approved estimate. The PO number is assigned up front so you can place the order; record how it was ordered, the Availability Date, when it was received and the invoice amount, then Mark Ordered.",
          "Step 2 — Job / Verify With Customer: the customer's phone is pulled from their record and dials with Journey Phone. Create the install job (it opens the job form already filled in as an install). Entering the install date schedules the job.",
          "Step 3 — AHRI Verification / Certificate: open the AHRI Directory, record the AHRI number and save the certificate. The certificate also appears in the customer's app.",
          "Step 4 — Property Appraiser / Property Card: the property appraiser for the install address's county opens from here (with a backup web search). Quincy reads the property card and saves the owner, parcel and legal description right away. The owner on the property card is what goes on the permit, even when the owner is not the customer (landlords, trusts, estates).",
          "Step 5 — Apply for Permit: the building authority chosen on the sales visit or estimate is already filled in; otherwise pick it from the authorities on file, or use the backup web search. Online filers submit on the authority's website. For a paper form, open the saved blank PDF and Quincy fills in everything it knows; finish the rest by hand, then email or print it.",
          "Step 6 — Apply for Notice of Commencement: required when the job total meets your NOC threshold or the authority requires one. Quincy fills the county's saved blank NOC the same way. Record the date notarized and when it was sent to the recorder.",
          "Step 7 — Receive & Record Permit: enter the date filed, date received and permit number, and save the permit.",
          "Step 8 — Print Permit & AHRI for the Job: print both for the installer and mark the install complete.",
          "Step 9 — Inspections: pick the inspection date, then mark Pass or Fail. Passing closes the package."
        ]
      },
      {
        "h": "What Quincy never fills",
        "body": "HVAC change-outs don't change how a property is used, so Quincy always leaves the use-of-property and building-code sections of a permit application blank."
      },
      {
        "h": "Good to know",
        "body": "Saved blank forms live on Permit & NOC Forms; offices, counties and the NOC threshold live on Building Authorities; appraiser links live on Property Appraisers. Finished packages move to Completed and also show on the customer's profile under Permits. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "sales-visit",
    "title": "New System Sales Visit",
    "area": "Permitting",
    "keywords": [
      "sales visit",
      "new system",
      "system sales",
      "sales appointment",
      "salesperson",
      "comfort advisor",
      "replacement",
      "quote",
      "approve",
      "decline",
      "deposit",
      "financing",
      "permitting authority",
      "guided estimate"
    ],
    "purpose": "The New System Sales Visit is the job card a salesperson works at the customer's home. It builds the System Estimate, records the customer's decision, takes the deposit or starts financing, and starts permitting the moment the customer approves.",
    "sections": [
      {
        "h": "Creating one",
        "items": [
          "Office: + New → New System Sales Visit, from the Calendar, Call Console, Jobs or anywhere the + New menu appears. Pick the customer, date, time and salesperson; the building authority can be chosen now or on the card.",
          "Field app: Call Console → +Add → New System Sales Visit, or New Job → switch to New System Sales Visit at the top.",
          "After it's created, Journey opens the sales visit card. On the Calendar, clicking a sales visit shows its permitting authority, estimate and an Open Sales Visit Card button."
        ]
      },
      {
        "h": "The card",
        "items": [
          "Permitting Authority — choose the county, then the building authority. It carries to the estimate and to Step 5 of the permit.",
          "Start Here — equipment on file (scan or manual), pre-work photos and air filters.",
          "Start guided estimate — walk the customer through real options and prices; View & Send Estimate emails it.",
          "If the customer is deciding now, tap Approve or Decline. Approving creates the install job and starts the permit in the Permitting Station.",
          "Collect Deposit / Email Receipt and Apply For Financing record how the customer is paying.",
          "Each section turns from red to blue when it's done. The card is complete when Start Here is done, the authority is chosen and the customer has decided."
        ]
      },
      {
        "h": "Good to know",
        "body": "Everything on the visit is saved to the System Estimates table, including deposit method and financing. Google Reviews and the Customer Portal QR code sit at the bottom of the card for the end of the visit."
      }
    ]
  },
  {
    "id": "building-authorities",
    "title": "Building Authorities",
    "area": "Permitting",
    "keywords": [
      "building authority",
      "authorities",
      "ahj",
      "building department",
      "county",
      "noc threshold",
      "notice of commencement",
      "recorder",
      "inspection scheduling",
      "permit settings",
      "who handles",
      "private company",
      "outsourced"
    ],
    "purpose": "Building Authorities holds every office you pull permits from, grouped by county, plus your Notice of Commencement threshold. The permit steps and the sales visit card read from it.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Each authority record holds the office's contact details, its online application link or blank application PDF, its NOC form, and how to schedule inspections. Pick an authority once on the sales visit and it carries to the estimate and the permit."
      },
      {
        "h": "Who handles what",
        "body": "Unless the record says otherwise, everything — applications, plan review and inspections — goes to the same permitting office. The \"Who handles what\" boxes are only filled in when a town sends part of the work elsewhere, for example to the county or to a private plan-review or inspection company. Leave a box empty when the office does that step itself. This information is kept on the record for when it's needed; it isn't flagged on the list."
      },
      {
        "h": "Managing authorities",
        "items": [
          "The list is grouped by county; use the county filter and search to find an office.",
          "+ Add authority to enter a new office: contact details, county, online application link and/or blank application PDF, inspection scheduling link or phone, and whether it requires a Notice of Commencement.",
          "Each card has quick links (Website, Online form, NOC form, Blank PDF) plus Edit and Archive/Restore.",
          "NOC threshold — the dollar amount at or above which a Notice of Commencement is required (Florida's is $15,000). It turns on Step 6 of the permit workflow."
        ]
      },
      {
        "h": "Good to know",
        "body": "Blank forms are kept on Permit & NOC Forms, and county appraiser links on Property Appraisers. The AHRI Directory link at the top is for looking up certificate numbers. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "permit-forms",
    "title": "Permit & NOC Forms",
    "area": "Permitting",
    "keywords": [
      "permit form",
      "blank form",
      "application pdf",
      "noc form",
      "notice of commencement",
      "fillable",
      "scanned",
      "quincy fills",
      "print",
      "email"
    ],
    "purpose": "Save each blank form once — one permit application per building authority and one Notice of Commencement per county — and every permit package uses it from here.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Many offices still use a paper or PDF application. Save the blank here once; from then on, Step 5 (permit) and Step 6 (NOC) open it and Quincy fills in everything Journey knows: customer, property-card owner, parcel and legal description, contractor, equipment and AHRI numbers. Fillable PDFs and scanned forms both work."
      },
      {
        "h": "How to use it",
        "items": [
          "Permit applications — one blank per building authority. Add new authorities on the Building Authorities page.",
          "Notice of Commencement — one blank per county, since NOCs are recorded with the county.",
          "After Quincy fills a form, finish anything it couldn't fill by hand, then email or print it straight from the form."
        ]
      },
      {
        "h": "Good to know",
        "body": "Quincy always leaves the use-of-property and building-code sections blank on HVAC permits. Offices that file online don't need a blank here — the online application link on the authority is used instead."
      }
    ]
  },
  {
    "id": "property-appraisers",
    "title": "Property Appraisers",
    "area": "Permitting",
    "keywords": [
      "property appraiser",
      "property card",
      "parcel",
      "legal description",
      "owner",
      "county",
      "tax collector",
      "property search"
    ],
    "purpose": "One property search link per county you work in. Step 4 of each permit opens the right one for the install address automatically.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Every county has a property appraiser where the property card (owner, parcel number and legal description) is found. Permits need that card. Journey matches the install address to its county and opens the right appraiser, with a backup web search link in case the county's site is down."
      },
      {
        "h": "Good to know",
        "body": "The property card always shows the real owner and the owner's mailing address, which may not be the install address (landlords, out-of-state owners, trusts, estates). Whatever the property card says is what goes on the permit. Add or edit counties' links here."
      }
    ]
  },
  {
    "id": "refrigerant-dashboard",
    "title": "Refrigerant Dashboard (608 Compliance)",
    "area": "608 Compliance",
    "keywords": [
      "refrigerant",
      "freon",
      "epa",
      "608",
      "section 608",
      "aim act",
      "leak",
      "compliance",
      "dashboard",
      "covered",
      "exempt",
      "cylinder",
      "reclaim"
    ],
    "purpose": "The landing page for EPA Section 608 / AIM Act refrigerant compliance — added and recovered pounds, covered systems over their leak threshold (with the 30-day repair clock), cylinders on hand, and what is awaiting reclaim or disposal.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Open this first for an at-a-glance compliance read. It rolls up your refrigerant activity and, most importantly, flags any covered system that has exceeded its leak-rate limit and is now on a 30-day repair clock. The QuincyAI briefing leads with those deadlines, then cylinders to ship, then the added-vs-recovered balance."
      },
      {
        "h": "What it shows",
        "items": [
          "KPI tiles: Over leak threshold (→ Systems), Added and Recovered in the last 90 days (→ Usage Log), and Cylinders on hand with total pounds (→ Cylinders).",
          "A red panel lists each covered system over threshold — its estimated leak rate vs. limit — with a \"Record a repair →\" link to the Usage Log.",
          "Navigation cards to Usage Log, Systems, and Cylinders round out the page."
        ]
      },
      {
        "h": "The two rule layers",
        "body": "Section 608 of the Clean Air Act applies to ALL refrigerant work — certified techs only, no venting, recover before opening a system, keep records. The AIM Act leak-repair rules (leak-rate thresholds and the 30-day repair clock) apply only to COVERED systems: 15 lb or more of refrigerant and not a residential/light-commercial AC or heat pump. Each system’s sector, set on the Systems page, decides which it is."
      },
      {
        "h": "Good to know",
        "body": "The leak rate shown is a trailing-12-month estimate: refrigerant added divided by the system’s full charge, compared strictly against the sector limit. It flags where to look; the formal determination is yours to make. Read-only rollup — you act on the Log, Systems, and Cylinders pages. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "refrigerant-log",
    "title": "Refrigerant Usage Log",
    "area": "608 Compliance",
    "keywords": [
      "refrigerant",
      "log",
      "usage",
      "added",
      "charged",
      "recovered",
      "topoff",
      "repair",
      "record",
      "technician",
      "cert",
      "608",
      "cylinder",
      "location",
      "filter"
    ],
    "purpose": "The Usage Log records every pound of refrigerant added or recovered on a job — tied to a system, a technician, a cert, and the cylinder it came from or went into. It is the record the whole compliance program is built on.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Whenever a tech charges or recovers refrigerant, log it here. Those pounds feed each covered system’s trailing-12-month leak rate, so keeping this current is what surfaces a leak before it becomes a violation — and gives you the records Section 608 requires."
      },
      {
        "h": "Recording an event",
        "items": [
          "Click \"+ Record event\". Pick the Date and the System (which auto-fills its property and refrigerant), the Technician and cert type, pounds Added and/or Recovered, and optionally the Cylinder.",
          "Choose a Reason: top-off / leak add, repair (post-fix charge), new install charge, recovery, retirement/disposal recovery, or other; add notes (leak location, repair made).",
          "The tech’s EPA cert is checked against your HR records — a warning shows if none is on file or it has expired. This is a reminder, not a hard stop: Section 608 requires a certified tech, so heed it.",
          "Picking a cylinder moves refrigerant in or out of it automatically — pick the correct one, since the log doesn’t verify the cylinder’s type or kind matches."
        ]
      },
      {
        "h": "History and leak rate",
        "items": [
          "The covered-systems summary shows each covered system’s pounds added vs. full charge and its leak rate, green within limit or red \"over — repair within 30 days\".",
          "The history table lists every event and filters by location and by refrigerant. To close a leak flagged on the dashboard, log a \"Repair (post-fix charge)\" event."
        ]
      },
      {
        "h": "Good to know",
        "body": "Edit or delete an event with the row actions — the cylinder’s on-hand pounds are reversed automatically. Export CSV pulls the filtered log for your records (keep refrigerant records at least three years). Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "refrigerant-systems",
    "title": "Refrigerant Systems",
    "area": "608 Compliance",
    "keywords": [
      "refrigerant",
      "system",
      "systems",
      "charge",
      "full charge",
      "sector",
      "subsector",
      "covered",
      "exempt",
      "threshold",
      "type",
      "r-410a",
      "r-454b",
      "comfort cooling",
      "commercial refrigeration"
    ],
    "purpose": "Give each installed system its refrigerant profile — refrigerant type, full charge in pounds, and sector. This single setup is what drives the covered-vs-exempt flag and the leak-rate math everywhere else.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Compliance tracking only works if each system knows what it holds and what rules apply. Systems come from each property’s equipment on file — you don’t add or retire them here, you profile them. Getting the charge and sector right is the one control that turns AIM Act leak tracking on for a system."
      },
      {
        "h": "Profiling a system",
        "items": [
          "Click Edit on a system and set its Refrigerant, Full charge (lb), and Sector (Residential/light-commercial, Comfort cooling, Commercial refrigeration, or Industrial process).",
          "A system becomes COVERED (leak rules apply) when its full charge is 15 lb or more AND its sector is not residential/light-commercial. Everything else is Exempt — a simple usage log with no 30-day clock.",
          "The status column shows Covered, Exempt, or a red \"Over T% · repair\" badge, plus the estimated annual leak rate. Use the \"Only systems with a refrigerant on file\" filter to review what’s configured."
        ]
      },
      {
        "h": "The thresholds",
        "body": "Once covered, the leak-rate limit that forces a repair depends on the sector: 10% for comfort cooling, 20% for commercial refrigeration, 30% for industrial process refrigeration. Set the sector correctly and the dashboard, log, and 30-day clock all follow. Platform owners get an organization picker."
      }
    ]
  },
  {
    "id": "refrigerant-cylinders",
    "title": "Refrigerant Cylinders",
    "area": "608 Compliance",
    "keywords": [
      "cylinder",
      "cylinders",
      "virgin",
      "recovered",
      "reclaim",
      "disposal",
      "cradle to grave",
      "on hand",
      "ship",
      "manifest",
      "doc reference"
    ],
    "purpose": "Track each cylinder cradle-to-grave — virgin refrigerant purchased and put in service, recovered refrigerant accumulating on hand, then shipped to a certified reclaimer or disposal facility.",
    "sections": [
      {
        "h": "What it is for",
        "body": "Section 608 expects refrigerant to be accounted for from purchase to final disposition. This page is that chain: virgin cylinders you buy, recovery cylinders that collect what you pull out, and the record of sending full recovery cylinders to a reclaimer or disposal."
      },
      {
        "h": "Managing cylinders",
        "items": [
          "Click \"+ Add cylinder\" and set Kind (Virgin purchased or Recovered), refrigerant, size, currently-on-hand pounds, vendor, acquired date, and notes (cylinder ID/serial).",
          "On-hand pounds move on their own from the Usage Log — charging a system draws down a virgin cylinder, recovering credits a recovered one.",
          "When a recovered cylinder is full, click \"Send out\", choose Certified reclaimer or Certified disposal, enter the recipient facility and a document reference (manifest / ticket / invoice #), and Record shipment — that captures the pounds shipped, zeroes the cylinder, and closes the chain.",
          "Use \"Show cylinders sent to reclaim / disposal\" to pull the closed-cylinder audit history (shipped weight and disposition are shown)."
        ]
      },
      {
        "h": "Good to know",
        "body": "Recovered cylinders with refrigerant sitting on hand are counted on the dashboard as \"awaiting reclaim\", so nothing lingers unshipped. Export CSV downloads the full cylinder log. Platform owners get an organization picker."
      }
    ]
  }
]

export const ROUTE_HELP = {
  "/permits": "permits",
  "/building-authorities": "building-authorities",
  "/warranty-registrations": "warranty-registrations",
  "/refrigerant/log": "refrigerant-log",
  "/refrigerant/systems": "refrigerant-systems",
  "/refrigerant/cylinders": "refrigerant-cylinders",
  "/refrigerant": "refrigerant-dashboard",
  "/permit-forms": "permit-forms",
  "/property-appraisers": "property-appraisers"
}
