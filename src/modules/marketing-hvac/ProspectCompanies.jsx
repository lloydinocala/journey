// ProspectCompanies — the on-screen list of Journey's prospect companies (super admins only).
// View all of Florida or one county, all companies or only researched ones, filter by what's missing,
// search, page through, download exactly what's shown (all pages) to Excel, and fill in or correct
// any business detail by hand. Hand edits are logged and Quincy's research never overwrites them.
// Data comes from marketing_prospect_company_rows (one fast server call); edits go through
// marketing_prospect_manual_set. Nothing is ever deleted: a wrong email is marked wrong, not removed.
import { Fragment, useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { supabase } from '../../utils/supabase'

const PAGE = 100
const STATUS = { found: 'Operating', no_web_presence: 'No web presence', closed: 'Closed', not_hvac: 'Not HVAC', error: 'Research failed' }
const fmt = (n) => (n ?? 0).toLocaleString()
const phoneFmt = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (p || '') }
const day = (ts) => (ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return 'link' } }
const th = { textAlign: 'left', padding: '8px 8px', fontSize: 11.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.02em', borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap', background: '#fff' }
const td = { padding: '6px 8px', fontSize: 13, borderBottom: '1px solid var(--line-2)', verticalAlign: 'top' }
const input = { padding: '7px 10px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 13.5 }
const cellInput = { width: '100%', padding: '4px 6px', border: '1px solid var(--azure)', borderRadius: 6, fontSize: 13 }

// One editable cell: shows the value (or a faint "add"), click to type, Enter/blur saves, Esc cancels.
function EditCell({ value, display, placeholder = 'add', manual, onSave, width }) {
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState(value || '')
  const [saving, setSaving] = useState(false)
  useEffect(() => { if (!editing) setV(value || '') }, [value, editing])
  async function save() {
    if ((v || '') === (value || '')) { setEditing(false); return }
    setSaving(true)
    const ok = await onSave(v)
    setSaving(false)
    if (ok) setEditing(false)
  }
  if (editing) {
    return (
      <input autoFocus style={{ ...cellInput, minWidth: width || 120 }} value={v} disabled={saving} placeholder={placeholder}
        onChange={(e) => setV(e.target.value)} onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setV(value || ''); setEditing(false) } }} />
    )
  }
  return (
    <div onClick={() => setEditing(true)} title="Click to edit" style={{ cursor: 'text', minHeight: 20, minWidth: width ? width / 2 : 40 }}>
      {value ? (display || value) : <span style={{ color: 'var(--ink-4, #b3bdc8)' }}>{placeholder}</span>}
      {manual && <span title="Entered by hand; Quincy won't change it" style={{ marginLeft: 4, fontSize: 10, color: 'var(--azure)' }}>✎</span>}
    </div>
  )
}

const HEAD = ['Company', 'Advertises as', 'City', 'ZIP', 'County', 'Sole proprietor', 'License holders', 'Licenses', 'Status', 'Business phone', 'Website',
  'Website contact form', 'Facebook page', 'Google listing', 'Business emails', 'Other listings', 'Fit (0-100)', 'Why', 'Research note', 'Researched', 'Second look done', 'Your note']
function toRow(c) {
  return [c.name, c.trade_name || '', c.city || '', c.zip || '', c.county_name || '', c.is_sole_proprietor ? 'Yes' : '',
    [...new Set((c.licenses || []).map((l) => l.holder))].join('; '), (c.licenses || []).map((l) => `${l.key}${l.class ? ' ' + l.class : ''}`).join('; '),
    c.researched_at ? (STATUS[c.research_status] || c.research_status || '') : 'Not yet researched',
    phoneFmt(c.business_phone), c.website || '', c.contact_form_url || '', c.facebook_url || '', c.google_business_url || '',
    (c.emails || []).filter((e) => !e.bad).map((e) => e.email).join('; '), (c.listing_urls || []).map((l) => `${l.site}: ${l.url}`).join(' | '),
    c.fit_score ?? '', c.fit_reason || '', c.research_note || '', day(c.last_research_at || c.researched_at), c.research_pass >= 2 ? 'Yes' : '', c.target_notes || '']
}

export default function ProspectCompanies({ counties, county, setCounty, onChanged, actions, reloadKey }) {
  const [onlyResearched, setOnlyResearched] = useState(true)
  const [missing, setMissing] = useState('')
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)
  const [openRow, setOpenRow] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState('')
  const [newEmail, setNewEmail] = useState({})

  const args = () => ({ p_county: county ?? null, p_researched_only: onlyResearched, p_search: term || null, p_missing: missing || null })

  async function load(p = page) {
    const { data: d, error } = await supabase.rpc('marketing_prospect_company_rows', { ...args(), p_limit: PAGE, p_offset: p * PAGE })
    if (error) { setMsg('Could not load companies: ' + error.message); setData({ total: 0, rows: [] }); return }
    setData(d || { total: 0, rows: [] })
  }
  useEffect(() => { setPage(0); setOpenRow(null); load(0) }, [county, onlyResearched, missing, term])  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (reloadKey) load(page) }, [reloadKey])  // eslint-disable-line react-hooks/exhaustive-deps

  async function setField(c, field, value, extra) {
    const { error } = await supabase.rpc('marketing_prospect_manual_set', { p_company: c.id, p_field: field, p_value: value, p_extra: extra ?? null })
    if (error) { setMsg(error.message); return false }
    setMsg('')
    await load(page)
    onChanged?.()
    return true
  }

  async function download() {
    setBusy('download')
    const all = []
    for (let off = 0; ; off += 1000) {
      const { data: d, error } = await supabase.rpc('marketing_prospect_company_rows', { ...args(), p_limit: 1000, p_offset: off })
      if (error) { setMsg('Download failed: ' + error.message); setBusy(''); return }
      all.push(...(d?.rows || []))
      if (!d?.rows || d.rows.length < 1000) break
    }
    const ws = XLSX.utils.aoa_to_sheet([HEAD, ...all.map(toRow)])
    ws['!cols'] = HEAD.map((h) => ({ wch: Math.max(12, Math.min(40, h.length + 6)) }))
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: all.length, c: HEAD.length - 1 } }) }
    const wb = XLSX.utils.book_new()
    const where = county == null ? 'Florida' : (counties.find((c) => c.code === county)?.name || 'County')
    XLSX.utils.book_append_sheet(wb, ws, where.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 30) || 'Companies')
    XLSX.writeFile(wb, `Journey Prospecting - ${where.replace(/[:/\\?*[\]]/g, '')} - ${onlyResearched ? 'researched' : 'all'} companies.xlsx`)
    setBusy('')
  }

  const total = data?.total ?? 0
  const rows = data?.rows || []
  const pages = Math.max(1, Math.ceil(total / PAGE))

  return (
    <div className="card mb16" id="prospect-companies">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Companies</h3>
        <span className="sub">{data ? `${fmt(total)} ${onlyResearched ? 'researched' : ''} companies${missing ? ' missing ' + (missing === 'any' ? 'something' : 'a ' + missing) : ''}` : 'Loading…'} · click a cell to fill in or correct it</span>
        <div className="spacer" />
        {actions}
        <button className="btn" onClick={download} disabled={busy === 'download' || !total}>{busy === 'download' ? 'Preparing…' : `Download these ${fmt(total)} (Excel)`}</button>
      </div>
      <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', paddingBottom: 6 }}>
        <select style={input} value={county == null ? '' : 'c' + county} onChange={(e) => setCounty(e.target.value === '' ? null : e.target.value.slice(1))}>
          <option value="">All of Florida</option>
          {counties.map((c) => <option key={c.code} value={'c' + c.code}>{c.name} ({fmt(c.total)})</option>)}
        </select>
        <select style={input} value={onlyResearched ? 'r' : 'a'} onChange={(e) => setOnlyResearched(e.target.value === 'r')}>
          <option value="r">Researched only (newest first)</option>
          <option value="a">All companies</option>
        </select>
        <select style={input} value={missing} onChange={(e) => setMissing(e.target.value)}>
          <option value="">Missing: show all</option>
          <option value="any">Missing a phone, website or email</option>
          <option value="phone">Missing a phone</option>
          <option value="website">Missing a website</option>
          <option value="email">Missing an email</option>
        </select>
        <form onSubmit={(e) => { e.preventDefault(); setTerm(search.trim()) }} style={{ display: 'flex', gap: 6 }}>
          <input style={{ ...input, width: 230 }} placeholder="Name, city or license holder" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn">Search</button>
          {term && <button type="button" className="btn ghost" onClick={() => { setSearch(''); setTerm('') }}>Clear</button>}
        </form>
      </div>
      {msg && <div className="card-body" style={{ color: 'var(--red)', paddingTop: 0 }}>{msg}</div>}
      <div style={{ maxHeight: 640, overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
            <tr>
              <th style={th}>Company</th><th style={th}>City</th><th style={th}>Status</th><th style={th}>Phone</th><th style={th}>Website</th>
              <th style={th}>Contact form</th><th style={th}>Facebook</th><th style={th}>Emails</th><th style={{ ...th, textAlign: 'right' }}>Fit</th><th style={th}>Researched</th>
            </tr>
          </thead>
          <tbody>
            {data && !rows.length && <tr><td style={td} colSpan={10}>No companies match.</td></tr>}
            {rows.map((c) => {
              const open = openRow === c.id
              const mf = c.manual_fields || []
              const fitColor = c.fit_score >= 70 ? 'var(--green)' : c.fit_score >= 40 ? 'var(--amber)' : 'var(--ink-3)'
              return (
                <Fragment key={c.id}>
                  <tr style={{ background: open ? 'var(--azure-soft)' : undefined }}>
                    <td style={{ ...td, minWidth: 220 }}>
                      <span onClick={() => setOpenRow(open ? null : c.id)} style={{ cursor: 'pointer' }}>
                        <b>{c.name}</b> <span className="muted">{open ? '▾' : '▸'}</span>
                      </span>
                      <div className="muted" style={{ fontSize: 12 }}>
                        <EditCell value={c.trade_name} placeholder="advertises as…" manual={mf.includes('trade_name')} width={200}
                          onSave={(v) => setField(c, 'trade_name', v)} />
                      </div>
                      {county == null && <div className="muted" style={{ fontSize: 11.5 }}>{c.county_name}</div>}
                    </td>
                    <td style={td}>{c.city}</td>
                    <td style={td}>
                      {c.researched_at ? (
                        <select value={c.research_status === 'error' ? 'found' : c.research_status} style={{ ...input, padding: '3px 6px', fontSize: 12.5 }}
                          onChange={(e) => setField(c, 'research_status', e.target.value)}>
                          {Object.entries(STATUS).filter(([k]) => k !== 'error').map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </select>
                      ) : <span className="muted">Not yet</span>}
                    </td>
                    <td style={{ ...td, whiteSpace: 'nowrap' }}>
                      <EditCell value={c.business_phone} display={phoneFmt(c.business_phone)} manual={mf.includes('business_phone')} width={130}
                        onSave={(v) => setField(c, 'business_phone', v)} />
                    </td>
                    <td style={td}>
                      <EditCell value={c.website} display={<a href={c.website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{host(c.website)}</a>}
                        manual={mf.includes('website')} width={200} onSave={(v) => setField(c, 'website', v)} />
                    </td>
                    <td style={td}>
                      <EditCell value={c.contact_form_url} display={<a href={c.contact_form_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Form</a>}
                        manual={mf.includes('contact_form_url')} width={200} onSave={(v) => setField(c, 'contact_form_url', v)} />
                    </td>
                    <td style={td}>
                      <EditCell value={c.facebook_url} display={<a href={c.facebook_url} target="_blank" rel="noreferrer" title="Opening their page records the visit (used for the first email)"
                        onClick={(e) => { e.stopPropagation(); supabase.rpc('marketing_prospect_facebook_visited', { p_company: c.id }) }}>Facebook</a>}
                        manual={mf.includes('facebook_url')} width={200} onSave={(v) => setField(c, 'facebook_url', v)} />
                    </td>
                    <td style={{ ...td, minWidth: 180 }}>
                      {(c.emails || []).map((e) => (
                        <div key={e.email} style={{ textDecoration: e.bad ? 'line-through' : 'none', color: e.bad ? 'var(--ink-3)' : undefined }}>
                          {e.email}{e.source === 'manual' && <span title="Added by hand" style={{ marginLeft: 4, fontSize: 10, color: 'var(--azure)' }}>✎</span>}
                          {e.bad
                            ? <button className="btn ghost" style={{ padding: '0 6px', fontSize: 11, marginLeft: 4 }} onClick={() => setField(c, 'email_add', e.email)}>restore</button>
                            : <button className="btn ghost" title="Mark this address as wrong (it is kept on record, never used)" style={{ padding: '0 6px', fontSize: 11, marginLeft: 4 }}
                                onClick={() => window.confirm(`Mark ${e.email} as wrong? It stays on record but will never be emailed.`) && setField(c, 'email_wrong', e.email)}>wrong</button>}
                        </div>
                      ))}
                      <EditCell value={newEmail[c.id] || ''} placeholder="add email" width={180}
                        onSave={async (v) => { if (!v.trim()) return true; const ok = await setField(c, 'email_add', v); if (ok) setNewEmail({ ...newEmail, [c.id]: '' }); return ok }} />
                    </td>
                    <td style={{ ...td, textAlign: 'right', fontFamily: 'var(--mono)', color: fitColor, fontWeight: 600 }}>{c.fit_score ?? ''}</td>
                    <td style={{ ...td, whiteSpace: 'nowrap' }} className="muted">{day(c.last_research_at || c.researched_at)}{c.research_pass >= 2 ? ' · 2nd' : ''}</td>
                  </tr>
                  {open && (
                    <tr><td colSpan={10} style={{ ...td, background: 'var(--azure-soft)', padding: '10px 14px 14px' }}>
                      <div style={{ fontSize: 13, lineHeight: 1.55, display: 'grid', gap: 6 }}>
                        <div><b>Licenses:</b> {(c.licenses || []).map((l) => `${l.key}${l.class ? ' (Class ' + l.class + ')' : ''} · ${l.holder}${l.exp ? ' · expires ' + day(l.exp) : ''}`).join('; ') || '—'}{c.is_sole_proprietor ? ' · sole proprietor' : ''}</div>
                        {c.fit_reason && <div><b>Why this fit:</b> {c.fit_reason}</div>}
                        {c.research_note && <div style={{ whiteSpace: 'pre-wrap' }}><b>Quincy's research:</b> {c.research_note}</div>}
                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><b>Google listing:</b>
                          <EditCell value={c.google_business_url} display={<a href={c.google_business_url} target="_blank" rel="noreferrer">open</a>}
                            manual={mf.includes('google_business_url')} width={320} onSave={(v) => setField(c, 'google_business_url', v)} />
                        </div>
                        {(c.listing_urls || []).length > 0 && <div><b>Other listings:</b> {(c.listing_urls || []).map((l, i) => <a key={i} href={l.url} target="_blank" rel="noreferrer" style={{ marginRight: 10 }}>{l.site || host(l.url)}</a>)}</div>}
                        {(c.research_sources || []).length > 0 && <div><b>Sources:</b> {(c.research_sources || []).map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer" style={{ marginRight: 10 }}>{host(u)}</a>)}</div>}
                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}><b>Your note:</b>
                          <EditCell value={c.target_notes} placeholder="add a note" width={420} onSave={(v) => setField(c, 'note', v)} />
                        </div>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {c.researched_at ? `Researched ${day(c.researched_at)}${c.research_pass >= 2 ? `, second look ${day(c.last_research_at)}` : ''} from public web pages.` : 'Not researched yet.'} ✎ marks a value you entered by hand; Quincy never changes those.
                        </div>
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {total > PAGE && (
        <div className="card-body" style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'flex-end' }}>
          <button className="btn ghost" disabled={page === 0} onClick={() => { setPage(page - 1); load(page - 1) }}>‹ Previous</button>
          <span className="muted">Page {page + 1} of {fmt(pages)}</span>
          <button className="btn ghost" disabled={page + 1 >= pages} onClick={() => { setPage(page + 1); load(page + 1) }}>Next ›</button>
        </div>
      )}
    </div>
  )
}
