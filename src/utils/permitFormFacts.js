// Permit form "facts": everything Journey knows about a permit, by name, so a blank form's boxes can
// be filled from a simple map: { "<box name on the PDF>": "text with {facts}" | true }.
// The same names are offered to Quincy when it sets up a new form.

export const FACTS = [
  ['today', 'Today’s date'],
  ['owner_name', 'Property owner name'], ['owner_address', 'Owner street address'], ['owner_city', 'Owner city'],
  ['owner_state', 'Owner state'], ['owner_zip', 'Owner zip'], ['owner_csz', 'Owner city, state zip'],
  ['owner_email', 'Owner email'], ['owner_phone', 'Owner phone'],
  ['customer_name', 'Customer name'],
  ['company_name', 'Your company name'], ['qualifier_name', 'License holder (qualifier)'], ['license_number', 'License #'],
  ['company_address', 'Company street address'], ['company_city', 'Company city'], ['company_state', 'Company state'],
  ['company_zip', 'Company zip'], ['company_csz', 'Company city, state zip'], ['company_email', 'Company email'], ['company_phone', 'Company phone'],
  ['project_name', 'Project name'], ['job_address', 'Job site street address'], ['job_city', 'Job site city'],
  ['job_state', 'Job site state'], ['job_zip', 'Job site zip'], ['job_full_address', 'Job site full address'], ['unit', 'Unit'],
  ['parcel', 'Parcel ID'], ['prime_key', 'Prime key'], ['subdivision', 'Subdivision'], ['lot', 'Lot'], ['block', 'Block'],
  ['section', 'Section'], ['township', 'Township'], ['range', 'Range'], ['plat_book', 'Plat book'], ['plat_page', 'Plat page'],
  ['legal_description', 'Legal description'], ['year_built', 'Year built'], ['heated_sqft', 'Heated sq ft'],
  // (No use-of-property facts: an HVAC change-out never changes a building's use, so those sections stay blank.)
  ['work_value', 'Total work value'], ['scope', 'Scope of work'], ['scope_line1', 'Scope of work (line 1)'], ['scope_line2', 'Scope of work (line 2)'],
  ['brand', 'Equipment brand'], ['condenser_model', 'Condensing unit model'], ['ahu_model', 'Air handler / coil model'],
  ['furnace_model', 'Furnace / package unit model'], ['ahri', 'AHRI #'], ['permit_type', 'Permit type'],
]

const clean = (v) => (v == null ? '' : String(v).trim())
// "OCALA FL 34472" or "Ocala, FL 34472" → { city, state, zip }
function splitCsz(s) {
  const m = clean(s).match(/^(.*?)[,\s]+([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)$/)
  return m ? { city: m[1].trim(), state: m[2].toUpperCase(), zip: m[3] } : { city: clean(s), state: '', zip: '' }
}
// Break a long scope into two lines at a word boundary (forms often have two short scope lines).
function twoLines(s, max = 95) {
  if (s.length <= max) return [s, '']
  // never split "AHRI # 12345" across the two lines
  const ahriAt = s.lastIndexOf(' AHRI #')
  let cut = s.lastIndexOf(' ', max)
  if (ahriAt > 40 && ahriAt <= max && cut > ahriAt) cut = ahriAt
  return [s.slice(0, cut > 40 ? cut : max).trim(), s.slice(cut > 40 ? cut : max).trim()]
}

export function buildFacts({ customer, property, org, estimate, permit }) {
  const p = property || {}, o = org || {}, c = customer || {}, pm = permit || {}
  const ownerIsOther = !!clean(p.appraiser_owner_name)
  // Is the owner on the property card the same person as the customer? (any shared last name counts)
  const words = (x) => new Set(clean(x).toUpperCase().split(/[^A-Z]+/).filter((w) => w.length > 2))
  const custWords = words(c.display_name)
  const ownerIsCustomer = !ownerIsOther || [...words(p.appraiser_owner_name)].some((w) => custWords.has(w))
  const ownerCsz = ownerIsOther && clean(p.appraiser_owner_csz) ? splitCsz(p.appraiser_owner_csz) : { city: clean(p.city), state: clean(p.state), zip: clean(p.zip) }
  const brand = clean(pm.req_brand)
  const cond = clean(pm.act_condenser_model || pm.req_condenser_model)
  const ahu = clean(pm.act_ahu_model || pm.req_ahu_model)
  const furn = clean(pm.act_furnace_model || pm.req_furnace_model)
  const ahri = clean(pm.act_ahri || pm.req_ahri)
  const equip = [cond && `condensing unit ${cond}`, ahu && `air handler/coil ${ahu}`, furn && `furnace/pkg ${furn}`].filter(Boolean).join(', ')
  const scope = `HVAC changeout${brand ? ` — ${brand}` : ''}${equip ? `: ${equip}` : ''}.${ahri ? ` AHRI # ${ahri}` : ''}`
  const [s1, s2] = twoLines(scope)
  const lu = clean(p.land_use)
  const use = !lu || /single|1\s*family|01 family|sfr|family resid/i.test(lu) ? 'Single Family Residence'
    : /mobile|manufactured/i.test(lu) ? 'Mobile / Manufactured Home'
    : /condo/i.test(lu) ? 'Condominium'
    : /multi|duplex|triplex/i.test(lu) ? 'Multi-Family Residence' : lu
  const value = Number(estimate?.job_total || 0)
  const name = clean(c.display_name)
  const f = {
    today: new Date().toLocaleDateString('en-US'),
    owner_name: ownerIsOther ? clean(p.appraiser_owner_name) : name,
    owner_address: ownerIsOther && clean(p.appraiser_owner_address) ? clean(p.appraiser_owner_address) : clean(p.street_address),
    owner_city: ownerCsz.city, owner_state: ownerCsz.state, owner_zip: ownerCsz.zip,
    // When the property owner isn't the customer, never put the customer's phone/email in the owner boxes.
    owner_email: clean(p.appraiser_owner_email) || (ownerIsCustomer ? clean(c.email) : ''),
    owner_phone: clean(p.appraiser_owner_phone) || (ownerIsCustomer ? clean(c.primary_phone) : ''),
    customer_name: name,
    company_name: clean(o.dba_name) || clean(o.name), qualifier_name: clean(o.qualifier_name), license_number: clean(o.license_number),
    company_address: clean(o.business_street), company_city: clean(o.business_city), company_state: clean(o.business_state), company_zip: clean(o.business_zip),
    company_email: clean(o.business_email), company_phone: clean(o.business_phone),
    project_name: name ? `${name} — HVAC Changeout` : 'HVAC Changeout',
    job_address: clean(p.street_address), job_city: clean(p.city), job_state: clean(p.state), job_zip: clean(p.zip), unit: clean(p.unit),
    parcel: clean(p.parcel_number), prime_key: clean(p.prime_key), subdivision: clean(p.subdivision), lot: clean(p.legal_lot), block: clean(p.legal_blk),
    section: clean(p.legal_sec), township: clean(p.legal_twp), range: clean(p.legal_rge), plat_book: clean(p.plat_book), plat_page: clean(p.plat_page),
    legal_description: clean(p.legal_description), year_built: clean(p.year_built), heated_sqft: clean(p.heated_sqft),
    current_use: use, proposed_use: use,
    work_value: value ? '$' + value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '',
    scope, scope_line1: s1, scope_line2: s2,
    brand, condenser_model: cond, ahu_model: ahu, furnace_model: furn, ahri, permit_type: 'Mechanical',
  }
  f.owner_csz = [f.owner_city, [f.owner_state, f.owner_zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  f.company_csz = [f.company_city, [f.company_state, f.company_zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  f.job_full_address = [f.job_address, f.job_city, [f.job_state, f.job_zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  return f
}

// Map value → what goes in the box. Text with {facts}; true/false for check boxes.
export function resolve(val, facts) {
  if (val === true || val === false) return val
  return String(val ?? '').replace(/\{(\w+)\}/g, (_, k) => facts[k] ?? '')
}
