// Serial number decoder — reads the manufacture date out of a serial by brand.
//
// The rules live in the shared serial_decoders table (Journey keeps it up to date for every
// subscriber). A copy of the rules is built in below, so decoding works instantly and offline;
// loadSerialRules() swaps in the table's current rules once the app is signed in.
//
// decodeSerialDate(brand, serial) → { year, month, week, method, confidence, note, rule } or null
//   null           = no rule family covers this brand
//   year null      = the brand is known but its serial can't be read (note says what to do)
import { supabase } from './utils/supabase'

const BUILT_IN = [
  { brand_family: 'Carrier', brands: ['Carrier', 'Bryant', 'Payne', 'Day & Night'], pattern: '^(\\d{2})(\\d{2})[A-Z]\\d{5}$', year_group: '2', year_rule: 'yy', period_group: '1', period_type: 'week', confidence: 'high', priority: 1, how_to_read: 'Digits 1-2 are the week, digits 3-4 are the year, then a plant letter.' },
  { brand_family: 'Goodman', brands: ['Goodman', 'Amana', 'Daikin', 'Janitrol'], pattern: '^(\\d{2})(\\d{2})\\d{6}$', year_group: '1', year_rule: 'yy', period_group: '2', period_type: 'month', confidence: 'high', priority: 1, how_to_read: 'Digits 1-2 are the year, digits 3-4 are the month.' },
  { brand_family: 'Lennox', brands: ['Lennox', 'Armstrong Air', 'AirEase', 'Ducane', 'Concord', 'Allied', 'MagicPak'], pattern: '^\\d{2}(\\d{2})([A-HJ-M])\\d{5}$', year_group: '1', year_rule: 'yy', period_group: '2', period_type: 'month_letter', confidence: 'high', priority: 1, how_to_read: 'Digits 3-4 are the year, the 5th character is the month letter (A=Jan … M=Dec, no I).' },
  { brand_family: 'Trane', brands: ['Trane', 'American Standard', 'Ameristar', 'RunTru', 'OxBox'], pattern: '^(\\d{2})(\\d{2})[0-9A-Z]{6}$', year_group: '1', year_rule: 'yy', period_group: '2', period_type: 'week', confidence: 'high', priority: 1, how_to_read: 'Digits 1-2 are the year, digits 3-4 are the week.' },
  { brand_family: 'Trane', brands: ['Trane', 'American Standard'], pattern: '^(\\d)(\\d{2})[0-9A-Z]{6}$', year_group: '1', year_rule: 'y_2000s', period_group: '2', period_type: 'week', confidence: 'high', priority: 2, how_to_read: 'First digit is the year (2002-2009), next two are the week.' },
  { brand_family: 'Rheem', brands: ['Rheem', 'Ruud', 'WeatherKing', 'Sure Comfort'], pattern: '^[A-Z](\\d{2})(\\d{2})\\d{5,6}$', year_group: '2', year_rule: 'yy', period_group: '1', period_type: 'week', confidence: 'medium', priority: 1, how_to_read: 'A plant letter, then the week (digits 2-3), then the year (digits 4-5).' },
  { brand_family: 'Rheem', brands: ['Rheem', 'Ruud', 'WeatherKing', 'Sure Comfort'], pattern: '^(\\d{2})(\\d{2})[A-Z]\\d{5}$', year_group: '2', year_rule: 'yy', period_group: '1', period_type: 'month', confidence: 'medium', priority: 2, how_to_read: 'Digits 1-2 are the month, digits 3-4 are the year, then a plant letter.' },
  { brand_family: 'York', brands: ['York', 'Coleman', 'Luxaire', 'Champion', 'Fraser-Johnston', 'Guardian', 'Evcon'], pattern: '^[A-Z](\\d)([A-HJ-M])(\\d)\\d{6}$', year_group: '1+3', year_rule: 'concat_pos2_pos4', period_group: '2', period_type: 'month_letter', confidence: 'medium', priority: 1, how_to_read: 'Year is the 2nd and 4th digits together; the 3rd character is the month letter.' },
  { brand_family: 'York', brands: ['York', 'Coleman', 'Luxaire', 'Evcon'], pattern: '^(\\d{2})(\\d{2})\\d{4,6}$', year_group: '1', year_rule: 'yy', period_group: '2', period_type: 'month', confidence: 'medium', priority: 2, how_to_read: 'Digits 1-2 are the year, digits 3-4 are the month.' },
  { brand_family: 'Nortek', brands: ['Frigidaire', 'Maytag', 'Gibson', 'Intertherm', 'Miller', 'Broan', 'Westinghouse', 'Tappan', 'Airtemp'], pattern: '^[A-Z]{3}(\\d{2})(\\d{2})\\d+$', year_group: '1', year_rule: 'yy', period_group: '2', period_type: 'week', confidence: 'medium', priority: 1, how_to_read: 'After the first three letters, the next two digits are the year.' },
  { brand_family: 'ICP', brands: ['Heil', 'Tempstar', 'Comfortmaker', 'Arcoaire', 'KeepRite', 'AirQuest', 'ICP Commercial'], pattern: null, confidence: 'low', priority: 1, how_to_read: 'Formats vary by plant — read the MFG date on the data plate.' },
  { brand_family: 'Mitsubishi', brands: ['Mitsubishi'], pattern: null, confidence: 'low', priority: 1, how_to_read: 'The serial only shows the last digit of the year — read the MFG date on the data plate.' },
  { brand_family: 'Ductless imports', brands: ['Fujitsu', 'LG', 'Samsung', 'Gree', 'Midea', 'MrCool', 'Bosch', 'Hitachi', 'Panasonic', 'Cooper & Hunter', 'Pioneer', 'Blueridge'], pattern: null, confidence: 'low', priority: 1, how_to_read: 'No reliable serial format — read the MFG date on the data plate.' },
]

let RULES = BUILT_IN
let loading = null

// Pull the current rules from the shared table (once per session). Safe to call anywhere.
export function loadSerialRules() {
  if (!loading) {
    loading = supabase.from('serial_decoders').select('brand_family, brands, pattern, year_group, year_rule, period_group, period_type, confidence, priority, how_to_read')
      .then(({ data }) => { if (data && data.length) RULES = data })
      .catch(() => { /* keep the built-in rules */ })
  }
  return loading
}

const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const thisYear = () => new Date().getFullYear()
const MONTH_LETTERS = 'ABCDEFGHJKLM' // no I
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function fullYear(n) {
  const curYY = thisYear() % 100
  return n > curYY + 1 ? 1900 + n : 2000 + n
}
const plausible = (y) => y >= 1975 && y <= thisYear() + 1
const monthFromWeek = (year, week) => new Date(year, 0, (week - 1) * 7 + 1).getMonth() + 1

// The rules that cover this brand, best first.
function rulesFor(brand) {
  const b = norm(brand)
  if (!b) return []
  return RULES
    .filter((r) => (r.brands || []).some((x) => { const n = norm(x); return n && (b === n || b.startsWith(n) || n.startsWith(b)) }))
    .sort((a, b2) => (a.priority || 99) - (b2.priority || 99))
}

export function decodeSerialDate(brand, serial) {
  const rules = rulesFor(brand)
  if (!rules.length) return null
  const s = (serial || '').toUpperCase().replace(/[\s-]/g, '')
  const plateOnly = rules.find((r) => !r.pattern)
  if (!s) return null

  for (const r of rules) {
    if (!r.pattern) continue
    let m
    try { m = s.match(new RegExp(r.pattern)) } catch { continue }
    if (!m) continue
    const g = (i) => m[parseInt(i, 10)]
    let year = null
    if (r.year_rule === 'yy') year = fullYear(parseInt(g(r.year_group), 10))
    else if (r.year_rule === 'y_2000s') year = 2000 + parseInt(g(r.year_group), 10)
    else if (r.year_rule === 'concat_pos2_pos4') {
      const [a, b] = String(r.year_group).split('+')
      year = fullYear(parseInt(g(a) + g(b), 10))
    }
    if (!year || !plausible(year)) continue
    let month = null, week = null
    const p = g(r.period_group)
    if (r.period_type === 'month') { month = parseInt(p, 10); if (month < 1 || month > 12) continue }
    else if (r.period_type === 'week') { week = parseInt(p, 10); if (week < 1 || week > 53) continue; month = monthFromWeek(year, week) }
    else if (r.period_type === 'month_letter') { const i = MONTH_LETTERS.indexOf(p); if (i < 0) continue; month = i + 1 }
    return { year, month, week, method: r.period_type === 'week' ? 'week' : 'month', confidence: r.confidence || 'medium', note: null, rule: r.brand_family, how: r.how_to_read }
  }
  return {
    year: null, month: null, week: null, method: plateOnly ? 'nameplate' : 'unknown', confidence: null, rule: rules[0].brand_family,
    note: plateOnly ? plateOnly.how_to_read : `This ${rules[0].brand_family} serial doesn't match a known format — read the MFG date on the data plate.`,
  }
}

// One-line label for screens: "Built: March 2014 (from serial)".
export function builtLabel(brand, serial) {
  const d = decodeSerialDate(brand, serial)
  if (!d) return null
  if (!d.year) return { text: d.note, ok: false, decoded: d }
  const when = d.month ? `${MONTHS[d.month - 1]} ${d.year}` : String(d.year)
  return { text: `Built: ${when} (from serial${d.confidence === 'medium' ? ' — check the data plate' : ''})`, ok: true, decoded: d }
}
