// Reads the equipment off an approved System Estimate's line items, one entry per system.
// Each equipment line looks like:
//   OUTDOOR UNIT — MAIN HOUSE        (header; the part after the dash names the system)
//   GOODMAN 4 TON AIR CONDITIONER    (brand is the first word)
//   Model # GLXT7CA4810A*
//   AHRI# 218331835
// A packaged unit goes in the "Furnace or Pkg Unit" slot, since it has no separate condenser.

export const EQUIP_CATEGORIES = ['OUTDOOR_UNIT', 'INDOOR_UNIT', 'FURNACE', 'PACKAGED_UNIT']

const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

export function parseEstimateSystems(lines) {
  const items = (lines || []).filter((l) => EQUIP_CATEGORIES.includes(l.category) && l.description)
  const systems = []
  const byKey = {}
  items.forEach((l) => {
    const rows = String(l.description).split('\n').map((x) => x.trim())
    const header = rows[0] || ''
    const named = header.split(/\s+[—–-]\s+/)[1] || ''
    const key = named.toUpperCase()
    let sys = byKey[key]
    if (!sys) {
      sys = byKey[key] = { name: named ? titleCase(named) : '', brand: '', condenser: '', ahu: '', furnace: '', ahri: '' }
      systems.push(sys)
    }
    const model = (l.description.match(/Model\s*#\s*([^\n]+)/i)?.[1] || '').trim()
    const ahri = (l.description.match(/AHRI\s*#?\s*([0-9][^\n]*)/i)?.[1] || '').trim()
    const brand = ((rows[1] || '').split(/\s+/)[0] || '').trim()
    const packaged = l.category === 'PACKAGED_UNIT' || /PACKAGE/i.test(header) || /PACKAGED/i.test(rows[1] || '')
    if (brand && !sys.brand) sys.brand = brand
    if (ahri && !sys.ahri) sys.ahri = ahri
    if (packaged || l.category === 'FURNACE') { if (model && !sys.furnace) sys.furnace = model }
    else if (l.category === 'OUTDOOR_UNIT') { if (model && !sys.condenser) sys.condenser = model }
    else if (l.category === 'INDOOR_UNIT') { if (model && !sys.ahu) sys.ahu = model }
  })
  return systems
    .filter((s) => s.brand || s.condenser || s.ahu || s.furnace || s.ahri)
    .map((s, i) => ({ ...s, label: s.name || `System ${i + 1}` }))
}
