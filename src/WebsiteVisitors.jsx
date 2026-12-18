import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './utils/supabase'

// Website Visitors: WHO came to a website, what they read, and what to do next.
// Journey Platform (super admin) sees journey-hvac.com and every subscriber site; a subscriber's org admins see their own.
// Two views: Accumulated (everything since counting began) or one day, midnight to midnight Eastern, every day of the year.
// Quincy's Daily Briefing (website-daily-briefing, written each night just after midnight) shows first.
// Named visitors: prospects who clicked their own email link code, demo bookings, sign-ups and website calls to Clara.
// Possible matches are guesses (same city within 48 hours of a First Contact) and are labeled that way.
// Google searches come from Search Console (gsc-sync, daily). No IP addresses are stored.
// To keep your own visits out, open the site with ?notrack=1 once on each computer and phone you use.

const n = (x) => Number(x || 0).toLocaleString()
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : '—')
const dur = (s) => { s = Math.round(Number(s || 0)); if (!s) return '—'; const m = Math.floor(s / 60); return m ? `${m}m ${s % 60}s` : `${s}s` }
const hr12 = (h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`
const when = (ts) => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
const PAGE = { '/services': 'Services', '/club': 'Club', '/about': 'About', '/contact': 'Contact', '/aire-azul': 'Spanish home page', '/': 'Home', '/book': 'Book a demo', '/start': 'Start', '/demo': 'Watch the demo', '/signup': 'Plans & pricing / sign-up', '/features': 'Features', '/why': 'Why Journey', '/watch': 'Videos', '/support': 'Support', '/privacy': 'Privacy', '/terms': 'Terms' }
const pageName = (p) => PAGE[p] || p
const BLUE = '#1170B8'
const NAVY = '#0F2A44'

const card = { padding: 16, marginBottom: 16, scrollMarginTop: 70 }
const h2 = { fontWeight: 800, fontSize: 16, marginBottom: 4 }
const note = { fontSize: 13, color: 'var(--mist)', marginBottom: 10 }
const th = { textAlign: 'left', fontSize: 12, color: 'var(--mist)', fontWeight: 700, padding: '4px 8px', borderBottom: '1px solid var(--border, #E2E8F0)' }
const td = { padding: '5px 8px', fontSize: 13.5, borderBottom: '1px solid var(--border, #EEF2F7)', verticalAlign: 'top' }

function Table({ cols, rows, empty = 'Nothing yet.' }) {
  if (!rows?.length) return <div style={{ fontSize: 13.5, color: 'var(--mist)' }}>{empty}</div>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead><tr>{cols.map((c) => <th key={c[0]} style={{ ...th, textAlign: c[2] || 'left' }}>{c[0]}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c[0]} style={{ ...td, textAlign: c[2] || 'left' }}>{c[1](r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Bars({ items, label, value, max }) {
  const top = max ?? Math.max(1, ...items.map(value))
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 120, padding: '6px 0' }}>
      {items.map((it, i) => (
        <div key={i} title={`${label(it)}: ${value(it)}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', minWidth: 8 }}>
          <div style={{ fontSize: 10.5, color: 'var(--mist)' }}>{value(it) || ''}</div>
          <div style={{ width: '100%', background: BLUE, borderRadius: '3px 3px 0 0', height: `${(value(it) / top) * 85}%`, minHeight: value(it) ? 2 : 0 }} />
          <div style={{ fontSize: 10, color: 'var(--mist)', marginTop: 2, whiteSpace: 'nowrap' }}>{label(it)}</div>
        </div>
      ))}
    </div>
  )
}

function Step({ n: count, label, of, first }) {
  return (
    <div style={{ background: 'var(--ink, #F4F6FA)', borderRadius: 8, padding: '8px 10px', borderLeft: `4px solid ${first ? '#94A3B8' : BLUE}` }}>
      <div style={{ fontSize: 20, fontWeight: 800 }}>{n(count)}</div>
      <div style={{ fontSize: 12.5, color: 'var(--mist)' }}>{label}</div>
      {of != null && <div style={{ fontSize: 12, color: BLUE, fontWeight: 700 }}>{pct(count, of)} of previous</div>}
    </div>
  )
}

const etDay = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
const shiftDay = (day, k) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10) }
const longDay = (day) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const HOW = { prospect: ['Email link', '#CDEFFA'], demo: ['Booked a demo', '#FFE8C7'], setup: ['Booked setup call', '#FFE8C7'], signup: ['Free trial sign-up', '#DFF5E1'], clara: ['Called Clara', '#EDE3FA'] }
const chip = (bg) => ({ display: 'inline-block', background: bg, color: NAVY, padding: '2px 9px', borderRadius: 99, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' })
const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
const KIND = { view: 'Opened', leave: 'Left', click: 'Clicked', video: 'Watched', pick_time: 'Picked a demo time', booked: 'Booked', signup: 'Signed up' }

function Tile({ value, label, sub, target, strong }) {
  return (
    <button type="button" onClick={() => go(target)} style={{ textAlign: 'left', cursor: 'pointer', border: 0, borderRadius: 10, padding: '14px 16px', background: strong ? BLUE : '#fff', color: strong ? '#fff' : NAVY, boxShadow: `0 4px 0 ${strong ? '#0B4F84' : '#A9C3DD'}`, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span style={{ fontSize: 28, fontWeight: 800 }}>{value}</span>
      <span style={{ fontSize: 13.5, fontWeight: 700 }}>{label}</span>
      <span style={{ fontSize: 12, opacity: 0.85 }}>{sub} →</span>
    </button>
  )
}

export default function WebsiteVisitors({ profile }) {
  const today = etDay(new Date())
  const [mode, setMode] = useState('day')            // 'day' = one day, midnight to midnight (Eastern); 'all' = accumulated
  const [day, setDay] = useState(shiftDay(today, -1)) // opens on yesterday, the last full day
  const [d, setD] = useState(null)        // numbers
  const [v, setV] = useState(null)        // who visited
  const [g, setG] = useState(null)        // Google searches
  const [brief, setBrief] = useState(null)
  const [briefBusy, setBriefBusy] = useState(false)
  const [path, setPath] = useState(null)  // { title, rows }
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const isSuper = profile?.role === 'super_admin'
  const [sites, setSites] = useState(null)
  const [siteId, setSiteId] = useState(undefined) // null = journey-hvac.com (Journey Platform)

  useEffect(() => {
    if (!isSuper && profile?.role !== 'org_admin') return
    supabase.from('org_websites').select('id, name, domain, org_id').eq('active', true).order('name').then(({ data }) => {
      const own = data || []
      const list = isSuper ? [{ id: null, name: 'journey-hvac.com (Journey)', domain: 'journey-hvac.com' }, ...own] : own
      setSites(list); setSiteId(list.length ? list[0].id : undefined)
      if (!list.length) setLoading(false)
    })
  }, [isSuper, profile?.role])
  const pDay = mode === 'all' ? null : day
  const briefDay = mode === 'all' || day >= today ? shiftDay(today, -1) : day
  useEffect(() => { if (siteId !== undefined) load() }, [mode, day, siteId])
  useEffect(() => { if (siteId !== undefined) loadBrief() }, [briefDay, siteId])

  async function load() {
    setLoading(true); setErr(''); setPath(null)
    const [s, w, q] = await Promise.all([
      supabase.rpc('site_stats_day', { p_site: siteId, p_day: pDay }),
      supabase.rpc('site_visitors_day', { p_site: siteId, p_day: pDay }),
      supabase.rpc('site_search_day', { p_site: siteId, p_day: pDay }),
    ])
    const e = s.error || w.error || q.error
    if (e) setErr(e.message); else { setD(s.data); setV(w.data); setG(q.data) }
    setLoading(false)
  }
  async function loadBrief(force) {
    setBrief(null)
    let q = supabase.from('site_daily_briefings').select('body, day, created_at').eq('day', briefDay)
    q = siteId ? q.eq('site_id', siteId) : q.is('site_id', null)
    const { data } = await q.limit(1)
    if (data?.length && !force) { setBrief(data[0]); return }
    setBriefBusy(true)   // not written yet (or asked for a fresh one): Quincy writes it now
    const { data: r, error } = await supabase.functions.invoke('website-daily-briefing', { body: { site: siteId, day: briefDay, force: !!force } })
    setBriefBusy(false)
    const one = r?.done?.[0]
    if (error || one?.error) setBrief({ body: `Quincy couldn't write this briefing: ${error?.message || one.error}`, day: briefDay, failed: true })
    else if (one?.briefing) setBrief(one.briefing)
  }
  async function showPath(vid, title) {
    if (!vid) return
    const { data, error } = await supabase.rpc('site_visitor_path', { p_site: siteId, p_vid: vid })
    setPath({ title, rows: error ? [] : data || [], err: error?.message })
    setTimeout(() => go('wv-path'), 50)
  }

  if (!isSuper && profile?.role !== 'org_admin') return <div><div className="page-title">Website Visitors</div><p>Ask your company's admin to see website visitors.</p></div>
  if (sites && !sites.length) return <div><div className="page-title">Website Visitors</div><p>No website is connected yet. When Journey builds your website, its visitors show up here: who came, what they looked at, and who called, texted or asked for service.</p></div>
  const site = (sites || []).find((x) => x.id === siteId)
  const sub = !!siteId
  const domain = site?.domain || 'journey-hvac.com'
  const t = d?.totals || {}
  const sys = d?.bookings_system || {}
  const named = v?.named || [], maybe = v?.maybe || [], ret = v?.returning || []
  const gt = g?.totals || {}, gOn = !!g?.status?.connected
  const calls = (d?.clicks || []).filter((c) => /^(Call|Email):/.test(c.label))
  const otherClicks = (d?.clicks || []).filter((c) => !/^(Call|Email):/.test(c.label))
  const byHour = Array.from({ length: 24 }, (_, h) => (d?.by_hour || []).find((x) => x.hr === h) || { hr: h, visits: 0 })
  const byDay = (d?.by_day || []).map((x) => ({ ...x, d: String(x.d) }))
  const period = mode === 'all' ? 'since counting began' : day === today ? 'today so far' : `on ${longDay(day)}`
  const btn = (on) => ({ border: 0, padding: '8px 14px', fontSize: 13.5, fontWeight: 700, cursor: 'pointer', background: on ? BLUE : '#fff', color: on ? '#fff' : NAVY })

  return (
    <div>
      <div className="page-title">Website Visitors</div>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 0 }}>
        Who came to {domain}, what they read, and what to do next. Bots and email link scanners are left out. To keep your own visits out, open <b>{domain}/?notrack=1</b> once on each computer and phone you use.
      </p>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14, fontSize: 14 }}>
        {sites && sites.length > 1 && (
          <select value={siteId ?? ''} onChange={(e) => setSiteId(e.target.value || null)} style={{ padding: '7px 9px', borderRadius: 8, border: '1px solid var(--border)' }}>
            {sites.map((x) => <option key={x.id ?? 'journey'} value={x.id ?? ''}>{x.name}</option>)}
          </select>
        )}
        <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden', border: '1px solid #A9C3DD' }}>
          <button type="button" style={btn(mode === 'day')} onClick={() => setMode('day')}>One day</button>
          <button type="button" style={btn(mode === 'all')} onClick={() => setMode('all')}>Accumulated</button>
        </div>
        {mode === 'day' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="btn" onClick={() => setDay(shiftDay(day, -1))} aria-label="Day before">‹</button>
            <input type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)' }} />
            <button type="button" className="btn" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))} aria-label="Day after">›</button>
            <span style={{ color: 'var(--mist)', fontSize: 13 }}>{day === today ? 'Today so far' : day === shiftDay(today, -1) ? 'Yesterday' : ''} · midnight to midnight, Eastern</span>
          </div>
        )}
        <button type="button" className="btn" onClick={load}>Refresh</button>
      </div>

      <div className="section-card" style={{ ...card, background: NAVY, color: '#fff' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
          <div style={{ fontWeight: 800, fontSize: 17 }}>✦ Quincy's Daily Briefing · {longDay(briefDay)}</div>
          <button type="button" onClick={() => loadBrief(true)} disabled={briefBusy} style={{ background: 'transparent', color: '#CDEFFA', border: '1px solid #4C6B8A', borderRadius: 8, padding: '4px 10px', cursor: 'pointer', fontSize: 12.5 }}>Write it again</button>
        </div>
        <div style={{ marginTop: 10, fontSize: 15.5, lineHeight: 1.55, whiteSpace: 'pre-wrap', color: brief?.failed ? '#FFD6D6' : '#fff' }}>
          {briefBusy ? 'Quincy is writing the briefing…' : brief ? brief.body : 'Loading…'}
        </div>
        {mode === 'day' && day === today && <div style={{ fontSize: 12.5, color: '#A9C3DD', marginTop: 8 }}>Today's briefing is written just after midnight. This one covers yesterday.</div>}
      </div>

      {err && <p style={{ color: '#B42318' }}>{err}</p>}
      {loading && !d ? <p>Loading…</p> : d && (<>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 18 }}>
          {!sub && <Tile strong value={n(named.length)} label="Named visitors" sub={period} target="wv-named" />}
          {!sub && <Tile value={n(maybe.length)} label="Possible prospect matches" sub="Check before acting" target="wv-maybe" />}
          <Tile value={n(ret.length)} label="Coming back, not named" sub="Interested, not in touch yet" target="wv-returning" />
          <Tile value={n(t.visitors)} label="Visitors" sub={sub ? `${n(t.contacted)} reached out` : `${n(t.booked)} booked · ${n(t.signed)} signed up`} target="wv-funnel" />
          {!sub && <Tile value={gOn ? n(gt.clicks) : '—'} label="Clicks from Google search" sub={gOn ? `${n(gt.impressions)} times shown` : 'Connect Search Console'} target="wv-search" />}
        </div>

        {!sub && (
        <div id="wv-named" className="section-card" style={{ ...card, background: BLUE }}>
          <div style={{ ...h2, color: '#fff', fontSize: 18 }}>Who visited: named</div>
          <div style={{ ...note, color: '#EAF4FF' }}>Known for certain: they clicked their own link in a Journey email, booked, signed up, or called Clara from the website.</div>
          <div style={{ background: '#fff', borderRadius: 8, padding: 6 }}>
            <Table rows={named} empty={`Nobody named ${period}. People get named when they click the link in a Journey email, book, sign up or call Clara.`} cols={[
              ['How we know', (r) => <span style={chip((HOW[r.how] || ['', '#eee'])[1])}>{(HOW[r.how] || [r.how])[0]}</span>],
              ['Person', (r) => <b>{r.person || (r.how === 'clara' ? 'Website caller' : '—')}</b>],
              ['Company', (r) => <span>{r.company || '—'}{r.place ? <div style={{ fontSize: 12, color: 'var(--mist)' }}>{r.place}{r.fit_score != null ? ` · fit ${Math.round(r.fit_score)}` : ''}</div> : null}</span>],
              ['Visits', (r) => n(r.visits), 'right'],
              ['What they read', (r) => (r.pages || []).map(pageName).join(', ') || '—'],
              ['Last seen', (r) => when(r.last_seen)],
              ['Next step', (r) => <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {r.how === 'prospect' ? <Link to="/marketing/prospecting">Open in Prospecting</Link> : <Link to="/sales-leads">Open in Sales Leads</Link>}
                {r.vid && <button type="button" className="btn" style={{ padding: '2px 8px' }} onClick={() => showPath(r.vid, `${r.person || r.company || 'Visitor'}${r.company && r.person ? `, ${r.company}` : ''}`)}>Path</button>}
              </span>],
            ]} />
          </div>
        </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 16 }}>
          {!sub && (
          <div id="wv-maybe" className="section-card" style={card}>
            <div style={h2}>Possible matches <span style={{ fontWeight: 400, fontSize: 13, color: 'var(--mist)' }}>· a guess, not a fact</span></div>
            <div style={note}>A visit from the same city within 48 hours after a First Contact went to a company there.</div>
            <Table rows={maybe} empty="No possible matches." cols={[
              ['Visit', (r) => when(r.started)], ['Place', (r) => [r.city, r.region].filter(Boolean).join(', ') + (r.device ? ` · ${r.device}` : '')],
              ['Maybe', (r) => (r.candidates || []).map((c) => c.company).join(' or ')],
              ['', (r) => <button type="button" className="btn" style={{ padding: '2px 8px' }} onClick={() => showPath(r.vid, `Visit from ${r.city}`)}>Path</button>],
            ]} />
          </div>
          )}
          <div id="wv-returning" className="section-card" style={card}>
            <div style={h2}>Coming back, not yet named</div>
            <div style={note}>Same browser, 2 or more visits, with a visit {mode === 'all' ? 'at any time' : 'on this day'}.</div>
            <Table rows={ret} empty="Nobody has come back yet." cols={[
              ['Visits', (r) => <b>{n(r.visits)}</b>, 'right'], ['First came from', (r) => r.source || '—'], ['Place', (r) => r.place || '—'],
              ['Read most', (r) => (r.pages || []).map(pageName).join(', ') + (r.saw_book ? ' · looked at booking' : '') + (r.saw_signup ? ' · looked at pricing' : '')],
              ['Last seen', (r) => when(r.last_seen)],
              ['', (r) => <button type="button" className="btn" style={{ padding: '2px 8px' }} onClick={() => showPath(r.vid, `Returning visitor (${r.visits} visits)`)}>Path</button>],
            ]} />
          </div>
        </div>

        {path && (
          <div id="wv-path" className="section-card" style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><div style={h2}>One visitor's path: {path.title}</div><button type="button" className="btn" onClick={() => setPath(null)}>Close</button></div>
            {path.err ? <p style={{ color: '#B42318' }}>{path.err}</p> : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                {path.rows.filter((x) => x.kind !== 'leave' || x.value).map((x, i) => (
                  <div key={i} style={{ background: ['booked', 'signup'].includes(x.kind) ? '#DFF5E1' : '#CDEFFA', borderRadius: 8, padding: '8px 10px', fontSize: 13 }}>
                    <b>{when(x.at)}</b><br />
                    {KIND[x.kind] || x.kind} {x.kind === 'view' ? pageName(x.path) : x.kind === 'leave' ? `${pageName(x.path)} after ${dur(x.value)}${x.pct != null ? `, read ${x.pct}%` : ''}` : x.label || pageName(x.path)}
                    {x.kind === 'video' && x.value ? ` · ${dur(x.value)}` : ''}
                    {x.kind === 'view' && (x.src || x.ref_host) ? <div style={{ fontSize: 11.5, color: 'var(--mist)' }}>from {x.src || x.ref_host}{x.place ? ` · ${x.place}` : ''}</div> : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!sub && (
        <div id="wv-search" className="section-card" style={card}>
          <div style={h2}>Google searches that found you</div>
          {!gOn ? (
            <div style={{ fontSize: 14 }}>
              <p style={{ marginTop: 4 }}><b>Search Console isn't connected yet.</b> Once it is, this shows what people typed into Google before they came, how often {domain} showed up, and how often they clicked. {g?.status?.last_error && <span style={{ color: '#B42318' }}>Last try: {g.status.last_error}</span>}</p>
              <p style={{ color: 'var(--mist)', fontSize: 13 }}>Connecting it is a one-time setup in Google; Claude has the steps.</p>
            </div>
          ) : (<>
            <div style={note}>Google's numbers arrive 2–3 days late and hide rare searches for privacy. Searches only, never the people who made them. Updated {g.status.last_sync_at ? when(g.status.last_sync_at) : '—'}.</div>
            <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', marginBottom: 12 }}>
              {[[n(gt.impressions), 'times shown on Google'], [n(gt.clicks), 'clicks from Google'], [n(gt.brand_impressions), 'searches with "Journey" in them'], [gt.position ?? '—', 'average position']].map(([val, l]) => (
                <div key={l}><div style={{ fontSize: 22, fontWeight: 800 }}>{val}</div><div style={{ fontSize: 12.5, color: 'var(--mist)' }}>{l}</div></div>
              ))}
            </div>
            <Table rows={g.queries} empty={`No Google searches ${period}.`} cols={[
              ['What they searched', (r) => <b>{r.query}</b>], ['Shown', (r) => n(r.impressions), 'right'], ['Clicks', (r) => n(r.clicks), 'right'],
              ['Position', (r) => r.position ?? '—', 'right'], ['Page', (r) => pageName(r.page)],
            ]} />
          </>)}
        </div>
        )}

        <div id="wv-funnel" className="section-card" style={card}>
          <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap', marginBottom: 12 }}>
            {[[t.visitors, 'visitors'], [t.visits, 'visits'], [t.views, 'pages viewed'], [t.returning, 'came back more than once'], [dur(t.avg_secs), 'average visit'], [t.called, 'tapped Call'], ...(sub ? [[t.texted, 'tapped Text'], [t.booked, 'service requests']] : [])].map(([val, l]) => (
              <div key={l}><div style={{ fontSize: 22, fontWeight: 800 }}>{typeof val === 'number' ? n(val) : val}</div><div style={{ fontSize: 12.5, color: 'var(--mist)' }}>{l}</div></div>
            ))}
          </div>
          {sub ? (<>
            <div style={h2}>Who reached out</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              <Step n={t.visits} label="All visits" first /><Step n={t.contacted} label="Reached out (any way)" of={t.visits} />
              <Step n={t.called} label="Tapped Call" first /><Step n={t.texted} label="Tapped Text" first /><Step n={t.emailed} label="Tapped Email" first />
              <Step n={t.booked} label="Sent a service or callback request" first /><Step n={t.estimate} label="Opened the estimate app" first />
            </div>
          </>) : (<>
            <div style={h2}>From visit to customer</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              <Step n={t.visits} label="All visits" first />
              <Step n={t.saw_signup} label="Saw Plans & pricing" of={t.visits} />
              <Step n={t.saw_book} label="Saw a booking page" of={t.visits} />
              <Step n={t.picked} label="Picked a demo time" of={t.saw_book} />
              <Step n={t.booked} label="Booked" of={t.picked} />
              <Step n={t.signed} label="Signed up" of={t.saw_signup} />
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 10 }}>
              From the booking system itself (counts browsers that block counting, too; your own tests left out): {n(sys.demo)} demo booking{sys.demo === 1 ? '' : 's'}, {n(sys.signups)} sign-up{sys.signups === 1 ? '' : 's'}, {n(sys.onboarding)} setup call{sys.onboarding === 1 ? '' : 's'}.
            </div>
          </>)}
          {d.automated?.visits > 0 && <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 8 }}>Not counted: {n(d.automated.visits)} likely automated visit{d.automated.visits === 1 ? '' : 's'} (email link scanners and bots).</div>}
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>{mode === 'all' ? 'Visitors by day' : 'Time of day (Eastern)'}</div>
          {mode === 'all'
            ? <Bars items={byDay} value={(x) => x.visitors} label={(x) => x.d.slice(5).replace('-', '/')} />
            : <Bars items={byHour} value={(x) => x.visits} label={(x) => (x.hr % 3 === 0 ? hr12(x.hr) : '')} />}
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Where they came from</div>
          <div style={note}>Tag links you send out (e.g. {domain}/?src=dec-email) to see which effort brings bookings. Journey emails tag themselves.</div>
          <Table rows={d.sources} cols={[
            ['Source', (r) => <b>{r.source}</b>], ['Visitors', (r) => n(r.visitors), 'right'], ['Visits', (r) => n(r.visits), 'right'],
            ...(sub ? [['Reached out', (r) => n(r.contacted), 'right']] : [['Saw booking', (r) => n(r.saw_book), 'right'], ['Booked', (r) => n(r.booked), 'right'], ['Signed up', (r) => n(r.signed), 'right']]),
            ['Avg visit', (r) => dur(r.avg_secs), 'right'],
          ]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>What they read and watched</div>
          <Table rows={d.pages} cols={[
            ['Page', (r) => <b>{pageName(r.path)}</b>], ['Views', (r) => n(r.views), 'right'], ['Visitors', (r) => n(r.visitors), 'right'],
            ['Avg time', (r) => dur(r.avg_secs), 'right'], ['Read down to', (r) => (r.avg_scroll == null ? '—' : `${r.avg_scroll}%`), 'right'],
          ]} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>First page of the visit</div>
          <Table rows={d.landing} cols={[['Page', (r) => pageName(r.path)], ['Visits', (r) => n(r.visits), 'right'], sub ? ['Reached out', (r) => n(r.contacted), 'right'] : ['Booked', (r) => n(r.booked), 'right']]} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>Videos</div>
          <Table rows={d.videos} empty="No video plays." cols={[
            ['Video', (r) => <b>{r.label}</b>], ['Plays', (r) => n(r.plays), 'right'], ['Avg watched', (r) => dur(r.avg_secs), 'right'],
            ['Avg % watched', (r) => (r.avg_pct == null ? '—' : `${r.avg_pct}%`), 'right'], ['To the end', (r) => n(r.finished), 'right'],
          ]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Calls, emails and clicks</div>
          <Table rows={calls} empty="No taps on a phone number or email link." cols={[['Tapped', (r) => <b>{r.label}</b>], ['Taps', (r) => n(r.clicks), 'right'], ['Visits', (r) => n(r.visits), 'right']]} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>Buttons and links clicked</div>
          <Table rows={otherClicks} empty="No clicks." cols={[['Button or link', (r) => r.label], ['Clicks', (r) => n(r.clicks), 'right'], ['Visits', (r) => n(r.visits), 'right']]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Devices and places</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Device</div><Table rows={d.devices} cols={[['Device', (r) => r.device], ['Visits', (r) => n(r.visits), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>States</div><Table rows={d.states} cols={[['State', (r) => r.region], ['Visits', (r) => n(r.visits), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Cities</div><Table rows={d.cities} cols={[['City', (r) => r.city], ['Visits', (r) => n(r.visits), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Countries</div><Table rows={d.countries} cols={[['Country', (r) => r.country], ['Visits', (r) => n(r.visits), 'right']]} /></div>
          </div>
          <div style={{ fontSize: 12, color: 'var(--mist)', marginTop: 8 }}>Places come from the visitor's internet connection. The state is usually right; the city is often off, especially on phones.</div>
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Every visit {period}</div>
          <Table rows={d.recent} empty="No visits." cols={[
            ['When (ET)', (r) => when(r.started)], ['From', (r) => r.source], ['Place', (r) => r.place || '—'], ['Device', (r) => r.device || '—'],
            ['Pages', (r) => (r.pages || []).map(pageName).join(' → ')], ['Time', (r) => dur(r.secs), 'right'],
            ['Visit #', (r) => (r.visit_no > 1 ? <b>{r.visit_no}</b> : 1), 'right'],
            ['Result', (r) => [r.booked && (sub ? 'Sent a request' : 'Booked'), r.signed && 'Signed up', r.called && 'Tapped Call', r.texted && 'Tapped Text', r.emailed && 'Tapped Email', r.estimate && 'Estimate app', !r.booked && r.picked && 'Picked a time, didn\'t book'].filter(Boolean).join(' · ')],
          ]} />
        </div>
      </>)}
    </div>
  )
}
