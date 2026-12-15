// Building-authority dropdown helpers. A state can hold hundreds of jurisdictions, so the
// <option>s are grouped by county. Load authorities with:
//   .select('id, name, is_active, county_id, counties(name)')
export const AUTHORITY_SELECT = 'id, name, is_active, county_id, needs_verification, counties(name)'

export function AuthorityOptions({ authorities, firstCountyName }) {
  const groups = {}
  for (const a of authorities || []) {
    const c = a.counties?.name || 'No county'
    ;(groups[c] = groups[c] || []).push(a)
  }
  const names = Object.keys(groups).sort((x, y) => {
    if (firstCountyName) {
      const fx = x.toLowerCase().startsWith(firstCountyName.toLowerCase())
      const fy = y.toLowerCase().startsWith(firstCountyName.toLowerCase())
      if (fx !== fy) return fx ? -1 : 1
    }
    return x.localeCompare(y)
  })
  return names.map((c) => (
    <optgroup key={c} label={c}>
      {groups[c].sort((x, y) => x.name.localeCompare(y.name)).map((a) => (
        <option key={a.id} value={a.id}>{a.name}{a.needs_verification ? ' (verify)' : ''}</option>
      ))}
    </optgroup>
  ))
}

// Who does what for a jurisdiction, in one line. Empty when the office handles everything itself.
export function routeSummary(a) {
  if (!a) return ''
  if (a.permitting_route === 'unconfirmed') return 'Who issues permits here is not confirmed. Check the parcel and call the local office.'
  const self = a.jurisdiction || a.name
  const parts = []
  if (a.applications_by && a.applications_by !== self) parts.push(`Applications: ${a.applications_by}`)
  if (a.plan_review_by && a.plan_review_by !== self) parts.push(`Plan review: ${a.plan_review_by}`)
  if (a.inspections_by && a.inspections_by !== self) parts.push(`Inspections: ${a.inspections_by}`)
  return parts.join('  ·  ')
}
