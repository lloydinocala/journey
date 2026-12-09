// Prospecting — Journey Platform's own outbound pipeline (super admins only).
// Florida HVAC contractors come from public DBPR license records, refreshed weekly by the
// prospect-import edge function. Nothing here is ever deleted: the database refuses deletes,
// keeps every change of license holder, and blocks any send to an opted-out address.
import { useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { supabase } from '../../utils/supabase'
import './marketing.css'

const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
const STAGES = [
  ['found', 'Found'], ['researched', 'Researched'], ['contacted', 'Emailed'], ['replied', 'Replied'],
  ['interested', 'Interested'], ['demo_booked', 'Demo booked'], ['subscribed', 'Subscribed'],
]
const fmt = (n) => (n ?? 0).toLocaleString()
const day = (ts) => (ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 11.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.02em', borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap' }
const td = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid var(--line-2)' }
const num = { ...td, textAlign: 'right', fontFamily: 'var(--mono)' }
const input = { padding: '8px 11px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14 }

function saveXlsx(rows, sheet, filename) {
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = rows[0].map((h) => ({ wch: Math.max(12, String(h).length + 4) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheet)
  XLSX.writeFile(wb, filename)
}

export default function Prospecting({ profile }) {
  const isSuper = profile?.role === 'super_admin'
  const [summary, setSummary] = useState(null)
  const [settings, setSettings] = useState(null)
  const [runs, setRuns] = useState([])
  const [counts, setCounts] = useState({})
  const [optouts, setOptouts] = useState([])
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [form, setForm] = useState({ email: '', person: '', kind: 'personal' })
  const [county, setCounty] = useState(null)        // { code, name }
  const [countyRows, setCountyRows] = useState(null)
  const [countyFilter, setCountyFilter] = useState('')

  async function load() {
    const [{ data: s }, { data: st }, { data: r }, { data: o }] = await Promise.all([
      supabase.rpc('marketing_outreach_pipeline_summary', { p_org: JOURNEY_ORG }),
      supabase.from('marketing_outreach_settings').select('*').eq('org_id', JOURNEY_ORG).maybeSingle(),
      supabase.from('marketing_prospect_import_runs').select('id, state, status, rows_total, rows_kept, companies_new, licenses_new, licenses_changed, licenses_missing, error, started_at, finished_at')
        .order('started_at', { ascending: false }).limit(6),
      supabase.from('marketing_outreach_suppression').select('id, email, person_name, email_kind, reason, status, created_at')
        .eq('org_id', JOURNEY_ORG).order('created_at', { ascending: false }).limit(200),
    ])
    setSummary(s || [])
    setSettings(st || null)
    setRuns(r || [])
    setOptouts(o || [])
    const c = async (t, f) => { let x = supabase.from(t).select('*', { count: 'exact', head: true }); x = f ? f(x) : x; return (await x).count || 0 }
    setCounts({
      active: await c('marketing_prospect_companies', (x) => x.eq('status', 'active')),
      licenses: await c('marketing_prospect_licenses', (x) => x.eq('is_active', true)),
      changes: await c('marketing_prospect_license_history'),
      contacts: await c('marketing_prospect_contacts'),
    })
  }
  useEffect(() => { if (isSuper) load() }, [isSuper])

  // County rollup: one row per county, a column per stage
  const counties = useMemo(() => {
    const m = {}
    for (const r of summary || []) {
      const k = r.county_code || '?'
      m[k] = m[k] || { code: k, name: r.county_name, total: 0 }
      m[k][r.stage] = (m[k][r.stage] || 0) + Number(r.companies)
      m[k].total += Number(r.companies)
    }
    return Object.values(m).sort((a, b) => String(a.name).localeCompare(String(b.name)))
  }, [summary])
  const excluded = new Set(settings?.exclude_counties || [])
  const inPipeline = counties.reduce((t, c) => t + c.total, 0)
  const reachable = counties.filter((c) => !excluded.has(c.code)).reduce((t, c) => t + c.total, 0)

  async function search(e) {
    e?.preventDefault()
    if (q.trim().length < 2) return
    setBusy('search')
    const { data } = await supabase.from('marketing_prospect_companies')
      .select('id, name, city, county_name, status, is_sole_proprietor, marketing_prospect_licenses(license_key, occupation, license_class, licensee_name, is_active), marketing_outreach_targets(stage, org_id)')
      .ilike('name', `%${q.trim()}%`).order('name').limit(50)
    setResults(data || [])
    setBusy('')
  }

  async function runImport() {
    setBusy('import'); setNote('')
    const { data, error } = await supabase.functions.invoke('prospect-import', { body: { state: 'FL' } })
    setBusy('')
    if (error) { setNote('The check failed: ' + error.message); return }
    setNote(data?.skipped ? 'Florida has not published new license data since the last import.'
      : `Imported: ${fmt(data?.result?.companies_new)} new companies, ${fmt(data?.result?.licenses_changed)} license changes, ${fmt(data?.new_pipeline_entries)} added to the pipeline.`)
    load()
  }

  async function saveSetting(patch) {
    const { error } = await supabase.from('marketing_outreach_settings').update({ ...patch, updated_by: profile?.id }).eq('org_id', JOURNEY_ORG)
    if (error) { setNote(error.message); return }
    setSettings({ ...settings, ...patch })
  }

  function toggleCounty(code) {
    const next = excluded.has(code) ? [...excluded].filter((c) => c !== code) : [...excluded, code]
    saveSetting({ exclude_counties: next })
  }

  async function addOptout(e) {
    e.preventDefault()
    const email = form.email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setNote('Enter a valid email address.'); return }
    const { error } = await supabase.from('marketing_outreach_suppression').insert({
      org_id: JOURNEY_ORG, email, person_name: form.person.trim() || null, email_kind: form.kind, reason: 'manual', created_by: profile?.id,
    })
    if (error) { setNote(error.message); return }
    setForm({ email: '', person: '', kind: 'personal' }); setNote(`${email} is on the do-not-contact list.`)
    load()
  }

  async function exportCounties() {
    const head = ['County', 'Companies', ...STAGES.map((s) => s[1]), 'Excluded from first campaign']
    const rows = counties.map((c) => [c.name, c.total, ...STAGES.map((s) => c[s[0]] || 0), excluded.has(c.code) ? 'Yes' : ''])
    saveXlsx([head, ...rows], 'Counties', 'Journey Prospecting - Florida counties.xlsx')
  }

  const LIST_SELECT = 'id, name, city, zip, county_name, status, is_sole_proprietor, marketing_prospect_licenses(license_key, occupation, license_class, licensee_name, is_active, expiration_date), marketing_outreach_targets(stage, org_id)'

  async function openCounty(c) {
    if (county?.code === c.code) { setCounty(null); setCountyRows(null); return }
    setCounty({ code: c.code, name: c.name }); setCountyRows(null); setCountyFilter('')
    const all = []
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from('marketing_prospect_companies').select(LIST_SELECT)
        .eq('state', 'FL').eq('county_code', c.code).eq('status', 'active').order('name').range(from, from + 999)
      all.push(...(data || []))
      if (!data || data.length < 1000) break
    }
    setCountyRows(all)
    setTimeout(() => document.getElementById('county-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  function companyRows(list) {
    return list.map((c) => {
      const lic = (c.marketing_prospect_licenses || []).filter((l) => l.is_active)
      const exp = lic.map((l) => l.expiration_date).filter(Boolean).sort()[0] || ''
      return [c.name, c.city, c.zip, c.county_name, c.is_sole_proprietor ? 'Yes' : '', lic.length,
        [...new Set(lic.map((l) => l.licensee_name))].join('; '),
        [...new Set(lic.map((l) => `${l.occupation}${l.license_class ? ' ' + l.license_class : ''}`))].join('; '), exp]
    })
  }
  const COMPANY_HEAD = ['Company', 'City', 'ZIP', 'County', 'Sole proprietor', 'Active licenses', 'License holders', 'License classes', 'Earliest expiration']

  function exportCounty() {
    saveXlsx([COMPANY_HEAD, ...companyRows(countyRows || [])], county.name.slice(0, 30), `Journey Prospecting - ${county.name} County HVAC companies.xlsx`)
  }

  async function exportCompanies() {
    setBusy('export')
    const all = []
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase.from('marketing_prospect_companies')
        .select('name, city, zip, county_name, status, is_sole_proprietor, marketing_prospect_licenses(license_key, occupation, license_class, licensee_name, is_active, expiration_date)')
        .eq('state', 'FL').eq('status', 'active').order('county_name').order('name').range(from, from + 999)
      all.push(...(data || []))
      if (!data || data.length < 1000) break
    }
    const head = COMPANY_HEAD
    const rows = companyRows(all)
    saveXlsx([head, ...rows], 'Florida HVAC', 'Journey Prospecting - Florida HVAC companies.xlsx')
    setBusy('')
  }

  if (!isSuper) {
    return <div className="mkt"><div className="view-head"><h2>Prospecting</h2><p>This page is for Journey Platform administrators.</p></div></div>
  }

  const last = runs.find((r) => r.status === 'imported')
  return (
    <div className="mkt">
      <div className="view-head">
        <h2>Prospecting</h2>
        <p>Every licensed HVAC contractor in Florida, from the state's public license records, refreshed every week. Quincy researches each one and drafts an email; nothing is sent until you approve it. Records are never deleted, and anyone who opts out is never emailed again.</p>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="label">Active FL HVAC companies</div><div className="val">{fmt(counts.active)}</div><div className="sub">{fmt(counts.licenses)} active licenses</div></div>
        <div className="kpi"><div className="label">In Journey's pipeline</div><div className="val">{fmt(inPipeline)}</div><div className="sub">{fmt(reachable)} outside excluded counties</div></div>
        <div className="kpi"><div className="label">Researched</div><div className="val">{fmt(counts.contacts)}</div><div className="sub">contacts found so far</div></div>
        <div className="kpi"><div className="label">License changes logged</div><div className="val">{fmt(counts.changes)}</div><div className="sub">new holders, status, class</div></div>
        <div className="kpi"><div className="label">Do not contact</div><div className="val">{fmt(optouts.filter((o) => o.status === 'active').length)}</div><div className="sub">permanent</div></div>
      </div>

      {note && <div className="card mb16"><div className="card-body" style={{ padding: '12px 18px' }}>{note}</div></div>}

      <div className="card mb16">
        <div className="card-head">
          <h3>Sending</h3>
          <span className="tag" style={settings?.sending_paused ? { background: 'var(--amber-soft)', color: 'var(--amber)' } : { background: 'var(--green-soft)', color: 'var(--green)' }}>
            {settings?.sending_paused ? 'Paused' : 'On'}
          </span>
          <div className="spacer" />
          <label className="muted" style={{ fontSize: 13 }}>Daily limit&nbsp;
            <input type="number" min="0" max="60" value={settings?.daily_cap ?? 20} style={{ ...input, width: 80 }}
              onChange={(e) => setSettings({ ...settings, daily_cap: e.target.value })}
              onBlur={(e) => saveSetting({ daily_cap: Math.max(0, Math.min(60, Number(e.target.value) || 0)) })} />
          </label>
        </div>
        <div className="card-body">
          <p className="muted" style={{ margin: 0 }}>
            Sending stays paused until the outreach mailboxes are warmed and the first emails are approved. The database itself refuses to send anything while this is paused, or to any address that has opted out.
          </p>
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Florida by county</h3>
          <span className="sub">Click a county's name to see its companies</span>
          <div className="spacer" />
          <button className="btn" onClick={exportCounties} disabled={!counties.length}>Download counties (Excel)</button>
          <button className="btn" onClick={exportCompanies} disabled={busy === 'export'}>{busy === 'export' ? 'Preparing…' : 'Download all companies (Excel)'}</button>
        </div>
        <div style={{ maxHeight: 460, overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#fff' }}>
              <tr><th style={th}>County</th><th style={{ ...th, textAlign: 'right' }}>Companies</th>
                {STAGES.slice(1).map((s) => <th key={s[0]} style={{ ...th, textAlign: 'right' }}>{s[1]}</th>)}
                <th style={th}>First campaign</th></tr>
            </thead>
            <tbody>
              {summary === null && <tr><td style={td} colSpan={9}>Loading…</td></tr>}
              {counties.map((c) => (
                <tr key={c.code} style={excluded.has(c.code) ? { color: 'var(--ink-3)' } : null}>
                  <td style={td}>
                    <button onClick={() => openCounty(c)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--azure)', fontWeight: county?.code === c.code ? 700 : 500, fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}>{c.name}</button>
                  </td>
                  <td style={num}>{fmt(c.total)}</td>
                  {STAGES.slice(1).map((s) => <td key={s[0]} style={num}>{c[s[0]] ? fmt(c[s[0]]) : ''}</td>)}
                  <td style={td}>
                    <button className={'btn' + (excluded.has(c.code) ? ' reject' : ' ghost')} style={{ padding: '3px 10px' }} onClick={() => toggleCounty(c.code)}>
                      {excluded.has(c.code) ? 'Excluded' : 'Included'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {county && (
        <div className="card mb16" id="county-list">
          <div className="card-head">
            <h3>{county.name} County</h3>
            <span className="sub">{countyRows ? `${fmt(countyRows.length)} active HVAC companies` : 'Loading…'}</span>
            <div className="spacer" />
            <input style={{ ...input, width: 220, padding: '6px 10px' }} placeholder="Filter by name, city or holder" value={countyFilter} onChange={(e) => setCountyFilter(e.target.value)} />
            <button className="btn" onClick={exportCounty} disabled={!countyRows?.length}>Download (Excel)</button>
            <button className="btn ghost" onClick={() => { setCounty(null); setCountyRows(null) }}>Close</button>
          </div>
          <div style={{ maxHeight: 520, overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ position: 'sticky', top: 0, background: '#fff' }}>
                <tr><th style={th}>Company</th><th style={th}>City</th><th style={th}>Licenses (holder)</th><th style={th}>Expires</th><th style={th}>Stage</th></tr>
              </thead>
              <tbody>
                {(countyRows || []).filter((c) => {
                  const f = countyFilter.trim().toLowerCase()
                  if (!f) return true
                  return [c.name, c.city, ...(c.marketing_prospect_licenses || []).map((l) => l.licensee_name)].join(' ').toLowerCase().includes(f)
                }).map((c) => {
                  const lic = (c.marketing_prospect_licenses || []).filter((l) => l.is_active)
                  const stage = (c.marketing_outreach_targets || []).find((t) => t.org_id === JOURNEY_ORG)?.stage
                  const exp = lic.map((l) => l.expiration_date).filter(Boolean).sort()[0]
                  return (
                    <tr key={c.id}>
                      <td style={td}><b>{c.name}</b>{c.is_sole_proprietor && <span className="muted"> · sole proprietor</span>}</td>
                      <td style={td}>{c.city}</td>
                      <td style={td}>{lic.map((l) => (
                        <div key={l.license_key}>{l.license_key}{l.license_class ? ` (Class ${l.license_class})` : ''} · {l.licensee_name}</div>))}</td>
                      <td style={td}>{exp ? day(exp + 'T12:00:00') : '—'}</td>
                      <td style={td}>{(STAGES.find((s) => s[0] === stage) || [stage, stage || '—'])[1]}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card mb16">
        <div className="card-head"><h3>Find a company</h3></div>
        <div className="card-body">
          <form onSubmit={search} style={{ display: 'flex', gap: 10 }}>
            <input style={{ ...input, flex: 1 }} placeholder="Company name, e.g. Absolute Air" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn" disabled={busy === 'search'}>Search</button>
          </form>
          {results && (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 14 }}>
              <thead><tr><th style={th}>Company</th><th style={th}>City</th><th style={th}>County</th><th style={th}>Licenses (holder)</th><th style={th}>Stage</th></tr></thead>
              <tbody>
                {!results.length && <tr><td style={td} colSpan={5}>No matching companies.</td></tr>}
                {results.map((c) => {
                  const stage = (c.marketing_outreach_targets || []).find((t) => t.org_id === JOURNEY_ORG)?.stage
                  return (
                    <tr key={c.id}>
                      <td style={td}><b>{c.name}</b>{c.status !== 'active' && <span className="muted"> · {c.status}</span>}</td>
                      <td style={td}>{c.city}</td>
                      <td style={td}>{c.county_name}</td>
                      <td style={td}>{(c.marketing_prospect_licenses || []).map((l) => (
                        <div key={l.license_key} style={l.is_active ? null : { color: 'var(--ink-3)' }}>
                          {l.license_key}{l.license_class ? ` (Class ${l.license_class})` : ''} · {l.licensee_name}{l.is_active ? '' : ' · inactive'}
                        </div>))}</td>
                      <td style={td}>{(STAGES.find((s) => s[0] === stage) || [stage, stage || '—'])[1]}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Do not contact</h3>
          <span className="sub">Opt-outs are permanent and cannot be removed</span>
        </div>
        <div className="card-body">
          <form onSubmit={addOptout} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <input style={{ ...input, flex: 2, minWidth: 220 }} placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input style={{ ...input, flex: 2, minWidth: 180 }} placeholder="Person's name (if known)" value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} />
            <select style={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="personal">Personal address (bob@…)</option>
              <option value="shared">Shared address (office@…)</option>
            </select>
            <button className="btn reject">Add to do-not-contact</button>
          </form>
          {!optouts.length ? <p className="muted" style={{ margin: 0 }}>No opt-outs yet.</p> : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>Email</th><th style={th}>Person</th><th style={th}>Address type</th><th style={th}>Reason</th><th style={th}>Added</th><th style={th}>Status</th></tr></thead>
              <tbody>{optouts.map((o) => (
                <tr key={o.id}><td style={td}>{o.email}</td><td style={td}>{o.person_name || '—'}</td><td style={td}>{o.email_kind}</td>
                  <td style={td}>{o.reason.replace(/_/g, ' ')}</td><td style={td}>{day(o.created_at)}</td>
                  <td style={td}>{o.status === 'active' ? 'Do not contact' : 'License holder changed'}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>State data</h3>
          <span className="sub">Florida DBPR construction licensees · checked every Monday · last import {day(last?.finished_at)}</span>
          <div className="spacer" />
          <button className="btn" onClick={runImport} disabled={busy === 'import'}>{busy === 'import' ? 'Checking…' : 'Check for new data now'}</button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Started</th><th style={th}>Result</th><th style={{ ...th, textAlign: 'right' }}>HVAC licenses</th><th style={{ ...th, textAlign: 'right' }}>New companies</th><th style={{ ...th, textAlign: 'right' }}>License changes</th><th style={{ ...th, textAlign: 'right' }}>No longer listed</th></tr></thead>
          <tbody>{runs.map((r) => (
            <tr key={r.id}><td style={td}>{day(r.started_at)}</td>
              <td style={td}>{r.status === 'imported' ? 'Imported' : r.status === 'failed' ? <span style={{ color: 'var(--red)' }} title={r.error || ''}>Failed</span> : 'Loading'}</td>
              <td style={num}>{fmt(r.rows_kept)}</td><td style={num}>{fmt(r.companies_new)}</td><td style={num}>{fmt(r.licenses_changed)}</td><td style={num}>{fmt(r.licenses_missing)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
