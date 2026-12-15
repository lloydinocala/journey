import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { fetchAllRows } from './utils/csvImport'

// Settings → Vendors & Suppliers.
// The subscriber ticks the equipment brands they install. For each one Journey picks the
// nearest distributor branch that sells it (from Journey's shared Florida list) and adds that
// branch to the company's vendor list as the preferred source for the brand.
// "Change distributor" shows every other branch for the brand, nearest first.

// Research confidence from the shared list (not product or cabinet designations).
// A = the branch itself lists the brand; B = the distributor lists it for its Florida branches.
// A distributor that carries a brand sells its whole line, so A and B are treated the same.
const LEVELS = {
  A: { label: 'Sells this brand', color: '#1E6B3A', bg: '#E7F5EC' },
  B: { label: 'Sells this brand', color: '#1E6B3A', bg: '#E7F5EC' },
  C: { label: 'Not confirmed — call first', color: '#8A6D0B', bg: '#FCF6E9' },
  D: { label: 'Brand not published', color: '#5B6573', bg: '#F1F3F5' },
  P: { label: 'Parts / referral only', color: '#5B6573', bg: '#F1F3F5' },
}
const AUTO = ['A', 'B']
const linkBtn = { background: 'none', border: 'none', color: '#215F9A', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontFamily: 'inherit' }

function miles(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null
  const R = 3958.8, r = (d) => (d * Math.PI) / 180
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
const up = (s) => (s || '').trim().toUpperCase()

function LevelTag({ level }) {
  const l = LEVELS[level]
  if (!l) return null
  return <span style={{ fontSize: 11, fontWeight: 700, color: l.color, background: l.bg, borderRadius: 999, padding: '2px 8px', whiteSpace: 'nowrap' }}>{l.label}</span>
}

export default function DistributorPicker({ orgId }) {
  const [branches, setBranches] = useState([])
  const [origin, setOrigin] = useState(null) // { zip, lat, lng }
  const [noZip, setNoZip] = useState(false)
  const [vendors, setVendors] = useState([])
  const [vbrands, setVbrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [brandSearch, setBrandSearch] = useState('')
  const [openBrand, setOpenBrand] = useState(null)
  const [nameSearch, setNameSearch] = useState('')

  async function loadOrgSide() {
    const [{ data: v }, { data: vb }] = await Promise.all([
      supabase.from('vendors').select('id, name, city, phone, distributor_location_key, is_active').eq('org_id', orgId),
      supabase.from('vendor_brands').select('id, vendor_id, brand, is_preferred').eq('org_id', orgId),
    ])
    setVendors(v || [])
    setVbrands(vb || [])
  }

  useEffect(() => {
    if (!orgId) return
    let live = true
    ;(async () => {
      setLoading(true); setError('')
      try {
        const rows = await fetchAllRows(() => supabase.from('distributor_branches')
          .select('id, brand, distributor_name, street_address, city, zip, county, phone, email, website, ordering_url, evidence_level, evidence_note, location_key, lat, lng')
          .order('id'))
        const { data: org } = await supabase.from('organizations').select('business_zip').eq('id', orgId).maybeSingle()
        const zip = (org?.business_zip || '').trim().slice(0, 5)
        let o = null
        if (zip) {
          const { data: z } = await supabase.from('zip_centroids').select('zip, lat, lng').eq('zip', zip).maybeSingle()
          if (z) o = z
        }
        await loadOrgSide()
        if (!live) return
        setBranches(rows.filter((r) => r.evidence_level !== 'X'))
        setOrigin(o); setNoZip(!o)
      } catch (e) {
        if (live) setError(e.message || String(e))
      }
      if (live) setLoading(false)
    })()
    return () => { live = false }
  }, [orgId])

  const withDist = useMemo(() => branches.map((b) => ({ ...b, dist: miles(origin, b) })), [branches, origin])
  const byDist = (a, b) => (a.dist ?? 9999) - (b.dist ?? 9999)

  // brand name as Journey's list spells it, keyed by uppercase
  const brandNames = useMemo(() => {
    const m = {}
    withDist.forEach((b) => { if (b.brand && !m[up(b.brand)]) m[up(b.brand)] = b.brand })
    return m
  }, [withDist])

  const vendorById = useMemo(() => Object.fromEntries(vendors.map((v) => [v.id, v])), [vendors])
  // brands the company already has a preferred source for
  const preferred = useMemo(() => {
    const m = {}
    vbrands.filter((x) => x.is_preferred).forEach((x) => { m[up(x.brand)] = vendorById[x.vendor_id] })
    return m
  }, [vbrands, vendorById])

  function optionsFor(brandU) {
    return withDist.filter((b) => up(b.brand) === brandU).sort(byDist)
  }
  function bestFor(brandU) {
    const opts = optionsFor(brandU).filter((b) => b.evidence_level !== 'P' && b.evidence_level !== 'D')
    return opts.find((b) => AUTO.includes(b.evidence_level)) || opts[0] || null
  }

  async function vendorForBranch(b) {
    const existing = vendors.find((v) => v.distributor_location_key === b.location_key)
    if (existing) return existing.id
    const { data, error: e } = await supabase.from('vendors').insert({
      org_id: orgId,
      name: `${b.distributor_name}${b.city ? ' — ' + b.city : ''}`,
      phone: b.phone || null,
      email: b.email || null,
      website: b.ordering_url || b.website || null,
      street_address: b.street_address || null,
      city: b.city || null,
      state: 'FL',
      zip: b.zip || null,
      category: 'Parts & Supplies',
      notes: 'Added from the Journey distributor list.',
      distributor_location_key: b.location_key,
    }).select('id').single()
    if (e) throw e
    return data.id
  }

  async function choose(brandU, b) {
    setBusy(brandU); setError('')
    try {
      const vendorId = await vendorForBranch(b)
      const same = vbrands.filter((x) => up(x.brand) === brandU)
      // only one preferred source per brand: clear the old one first
      const prefIds = same.filter((x) => x.is_preferred && x.vendor_id !== vendorId).map((x) => x.id)
      if (prefIds.length) {
        const { error: e } = await supabase.from('vendor_brands').update({ is_preferred: false }).in('id', prefIds)
        if (e) throw e
      }
      const mine = same.find((x) => x.vendor_id === vendorId)
      const { error: e2 } = mine
        ? await supabase.from('vendor_brands').update({ is_preferred: true }).eq('id', mine.id)
        : await supabase.from('vendor_brands').insert({ org_id: orgId, vendor_id: vendorId, brand: brandU, is_preferred: true })
      if (e2) throw e2
      await loadOrgSide()
      setOpenBrand(null)
    } catch (e) {
      setError(e.message || String(e))
    }
    setBusy('')
  }

  async function addBrand(brandU) {
    const b = bestFor(brandU)
    if (!b) { setOpenBrand(brandU); return }
    await choose(brandU, b)
  }

  async function removeBrand(brandU) {
    const name = brandNames[brandU] || brandU
    if (!window.confirm(`Stop ordering ${name}? The vendor stays on your vendor list; it just won't be the preferred source for ${name}.`)) return
    setBusy(brandU); setError('')
    try {
      const rows = vbrands.filter((x) => up(x.brand) === brandU)
      const fromList = rows.filter((x) => vendorById[x.vendor_id]?.distributor_location_key).map((x) => x.id)
      const others = rows.filter((x) => !fromList.includes(x.id) && x.is_preferred).map((x) => x.id)
      if (fromList.length) { const { error: e } = await supabase.from('vendor_brands').delete().in('id', fromList); if (e) throw e }
      if (others.length) { const { error: e } = await supabase.from('vendor_brands').update({ is_preferred: false }).in('id', others); if (e) throw e }
      await loadOrgSide()
    } catch (e) {
      setError(e.message || String(e))
    }
    setBusy('')
  }

  async function addByName(b) {
    setBusy('name:' + b.location_key); setError('')
    try { await vendorForBranch(b); await loadOrgSide() } catch (e) { setError(e.message || String(e)) }
    setBusy('')
  }

  if (loading) return <p style={{ color: 'var(--mist)', fontSize: 14 }}>Loading distributors…</p>

  const myBrands = Object.keys(preferred).sort((a, b) => (brandNames[a] || a).localeCompare(brandNames[b] || b))
  const allBrands = Object.keys(brandNames).sort((a, b) => brandNames[a].localeCompare(brandNames[b]))
  const q = brandSearch.trim().toUpperCase()
  const pickable = allBrands.filter((b) => !preferred[b] && (!q || b.includes(q)))
  const dist = (d) => (d == null ? '' : `${Math.round(d)} mi`)

  const nq = nameSearch.trim().toLowerCase()
  const nameHits = nq.length < 2 ? [] : Object.values(withDist.reduce((m, b) => {
    if ((b.distributor_name || '').toLowerCase().includes(nq) && !m[b.location_key]) m[b.location_key] = b
    return m
  }, {})).sort(byDist).slice(0, 15)

  return (
    <div>
      <p style={{ ...linkBtn, fontSize: 13.5, color: 'var(--mist)', margin: '0 0 12px' }}>
        Tick the equipment brands you install. Journey picks the nearest distributor branch for each one and adds it to your{' '}
        <Link to="/vendors">vendor list</Link> as the preferred source. Use “Change distributor” to pick a different branch.
      </p>
      {noZip && (
        <p style={{ ...linkBtn, fontSize: 13, background: '#FCF6E9', border: '1px solid #EBD9A6', borderRadius: 8, padding: '8px 10px', margin: '0 0 12px' }}>
          <Link to="/settings?section=company">Add your business ZIP code under Company → Business contact info</Link> so Journey can find the branches nearest you.
        </p>
      )}
      {!noZip && origin && <p style={{ fontSize: 12.5, color: 'var(--mist)', margin: '0 0 12px' }}>Distances are straight-line miles from your business ZIP {origin.zip}.</p>}
      {error && <p style={{ color: '#B42318', fontSize: 13 }}>{error}</p>}

      <h3 style={{ fontSize: 16, margin: '4px 0 8px' }}>Your brands ({myBrands.length})</h3>
      {myBrands.length === 0 && <p style={{ ...linkBtn, fontSize: 13.5, color: 'var(--mist)' }}>No brands yet — tick them below.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 18 }}>
        {myBrands.map((bU) => {
          const v = preferred[bU]
          const fromList = v?.distributor_location_key
          const branch = fromList ? withDist.find((b) => b.location_key === v.distributor_location_key && up(b.brand) === bU) || withDist.find((b) => b.location_key === v.distributor_location_key) : null
          const open = openBrand === bU
          return (
            <div key={bU} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', background: '#fff' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ minWidth: 140 }}>{brandNames[bU] || bU}</strong>
                <span style={{ ...linkBtn, fontSize: 13.5, flex: 1, minWidth: 200 }}>
                  {v ? <Link to={`/vendors/${v.id}`}>{v.name}</Link> : '—'}
                  {branch && <span style={{ color: 'var(--mist)' }}> · {branch.phone || ''} {branch.dist != null && `· ${dist(branch.dist)}`}</span>}
                  {!fromList && v && <span style={{ color: 'var(--mist)' }}> · your own vendor</span>}
                </span>
                {branch && <LevelTag level={branch.evidence_level} />}
                <button type="button" disabled={!!busy} onClick={() => setOpenBrand(open ? null : bU)} style={{ ...linkBtn, fontSize: 13 }}>{open ? 'Close' : 'Change distributor'}</button>
                <button type="button" disabled={!!busy} onClick={() => removeBrand(bU)} style={{ ...linkBtn, fontSize: 13, color: '#B42318' }}>Remove</button>
              </div>
              {open && <BranchList options={optionsFor(bU)} currentKey={v?.distributor_location_key} busy={busy === bU} onChoose={(b) => choose(bU, b)} dist={dist} />}
            </div>
          )
        })}
      </div>

      <h3 style={{ fontSize: 16, margin: '4px 0 8px' }}>Add brands</h3>
      <input value={brandSearch} onChange={(e) => setBrandSearch(e.target.value)} placeholder="Search brands…" style={{ maxWidth: 280, marginBottom: 8 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 6, marginBottom: 8 }}>
        {pickable.map((bU) => (
          <label key={bU} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 8, cursor: busy ? 'wait' : 'pointer', background: '#fff' }}>
            <input type="checkbox" checked={false} disabled={!!busy} onChange={() => addBrand(bU)} />
            {busy === bU ? 'Adding…' : brandNames[bU]}
          </label>
        ))}
      </div>
      {openBrand && !preferred[openBrand] && (
        <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', marginBottom: 12, background: '#fff' }}>
          <strong>{brandNames[openBrand]}</strong> — no branch is confirmed for this brand yet. Pick one to call:
          <BranchList options={optionsFor(openBrand)} busy={busy === openBrand} onChoose={(b) => choose(openBrand, b)} dist={dist} />
        </div>
      )}

      <h3 style={{ fontSize: 16, margin: '18px 0 8px' }}>Find a distributor by name</h3>
      <input value={nameSearch} onChange={(e) => setNameSearch(e.target.value)} placeholder="e.g. Johnstone, Winsupply…" style={{ maxWidth: 280, marginBottom: 8 }} />
      {nameHits.map((b) => {
        const have = vendors.some((v) => v.distributor_location_key === b.location_key)
        return (
          <div key={b.location_key} style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 13.5, padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
            <span style={{ flex: 1 }}>{b.distributor_name} — {b.street_address}, {b.city} {b.phone && `· ${b.phone}`}</span>
            <span style={{ color: 'var(--mist)' }}>{dist(b.dist)}</span>
            {have ? <span style={{ fontSize: 12.5, color: '#1E6B3A', fontWeight: 700 }}>On your vendor list</span>
              : <button type="button" disabled={!!busy} onClick={() => addByName(b)} style={{ ...linkBtn, fontSize: 13 }}>{busy === 'name:' + b.location_key ? 'Adding…' : 'Add to vendors'}</button>}
          </div>
        )
      })}
    </div>
  )
}

function BranchList({ options, currentKey, busy, onChoose, dist }) {
  const [showAll, setShowAll] = useState(false)
  const list = showAll ? options : options.slice(0, 8)
  if (options.length === 0) return <p style={{ ...linkBtn, fontSize: 13, color: 'var(--mist)' }}>No branches on file for this brand yet.</p>
  return (
    <div style={{ marginTop: 8 }}>
      {list.map((b) => {
        const current = b.location_key === currentKey
        return (
          <div key={b.id} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: 13.5, padding: '6px 0', borderTop: '1px solid var(--border)' }}>
            <span style={{ width: 52, color: 'var(--mist)' }}>{dist(b.dist)}</span>
            <span style={{ flex: 1, minWidth: 220 }}>
              <strong>{b.distributor_name}</strong> — {b.street_address}, {b.city}
              {b.phone && <span style={{ color: 'var(--mist)' }}> · {b.phone}</span>}
              {b.website && <> · <a href={b.website} target="_blank" rel="noreferrer">website</a></>}
            </span>
            <LevelTag level={b.evidence_level} />
            {current ? <span style={{ fontSize: 12.5, fontWeight: 700, color: '#1E6B3A' }}>Current</span>
              : <button type="button" disabled={busy} onClick={() => onChoose(b)} style={{ ...linkBtn, fontSize: 13 }}>{busy ? 'Saving…' : 'Use this branch'}</button>}
          </div>
        )
      })}
      {options.length > 8 && <button type="button" onClick={() => setShowAll(!showAll)} style={{ ...linkBtn, fontSize: 13, marginTop: 4 }}>{showAll ? 'Show fewer' : `Show all ${options.length} branches`}</button>}
    </div>
  )
}
