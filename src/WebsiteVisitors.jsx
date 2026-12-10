import { useEffect, useState } from 'react'
import { supabase } from './utils/supabase'
import QuincyBrief from './QuincyBrief'

// Website Visitors — who comes to a website and what they do. Journey Platform (super admin) sees journey-hvac.com
// and every subscriber site; a subscriber's org admins see their own website(s) (org_websites) once Journey builds one:
// visits by day and hour, where they came from (Google, Facebook, tagged links like ?src=dec-email),
// the booking funnel, videos watched, buttons tapped, devices and places, and the latest visits.
// Anonymous by design: no names, emails or IP addresses. Data: site_hits via site_stats(); bookings
// and sign-ups are also counted from the booking system itself (website_events).
// To keep your own visits out, open journey-hvac.com/?notrack=1 once on each of your browsers/phones.

const n = (x) => Number(x || 0).toLocaleString()
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 1000) / 10}%` : '—')
const dur = (s) => { s = Math.round(Number(s || 0)); if (!s) return '—'; const m = Math.floor(s / 60); return m ? `${m}m ${s % 60}s` : `${s}s` }
const hr12 = (h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`
const when = (ts) => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
const PAGE = { '/services': 'Services', '/club': 'Club', '/about': 'About', '/contact': 'Contact', '/aire-azul': 'Spanish home page', '/': 'Home', '/book': 'Book a demo', '/start': 'Start', '/demo': 'Watch the demo', '/signup': 'Plans & pricing / sign-up', '/features': 'Features', '/why': 'Why Journey', '/watch': 'Videos', '/support': 'Support', '/privacy': 'Privacy', '/terms': 'Terms' }
const pageName = (p) => PAGE[p] || p
const BLUE = '#215F9A'

const card = { padding: 16, marginBottom: 16 }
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

export default function WebsiteVisitors({ profile }) {
  const [days, setDays] = useState(30)
  const [d, setD] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const isSuper = profile?.role === 'super_admin'
  const [sites, setSites] = useState(null)        // websites this user may see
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
  useEffect(() => { if (siteId !== undefined) load() }, [days, siteId])
  async function load() {
    setLoading(true); setErr('')
    const { data, error } = await supabase.rpc('site_stats', { p_days: days, p_site: siteId })
    if (error) setErr(error.message); else setD(data)
    setLoading(false)
  }

  if (!isSuper && profile?.role !== 'org_admin') return <div><div className="page-title">Website Visitors</div><p>Ask your company's admin to see website visitors.</p></div>
  if (sites && !sites.length) return <div><div className="page-title">Website Visitors</div><p>No website is connected yet. When Journey builds your website, its visitors show up here: who came, what they looked at, and who called, texted or asked for service.</p></div>
  const site = (sites || []).find((x) => x.id === siteId)
  const sub = !!siteId   // a subscriber's website: goals are calls, texts and service requests instead of demo bookings
  const domain = site?.domain || 'journey-hvac.com'

  const t = d?.totals || {}
  const sys = d?.bookings_system || {}
  const byDay = (() => {   // fill in empty days so the chart is honest
    if (!d) return []
    const map = Object.fromEntries((d.by_day || []).map((x) => [x.d, x]))
    const out = []; const span = Math.min(days, 90)
    for (let i = span - 1; i >= 0; i--) {
      const key = new Date(Date.now() - i * 86400e3).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
      out.push(map[key] || { d: key, visitors: 0, visits: 0, views: 0, booked: 0 })
    }
    return out
  })()
  const byHour = Array.from({ length: 24 }, (_, h) => (d?.by_hour || []).find((x) => x.hr === h) || { hr: h, visits: 0 })
  const calls = (d?.clicks || []).filter((c) => /^(Call|Email):/.test(c.label))
  const otherClicks = (d?.clicks || []).filter((c) => !/^(Call|Email):/.test(c.label))
  // What Quincy reads for the page summary: the same numbers shown on the page, trimmed to the useful parts.
  const top = (rows, k = 8) => (rows || []).slice(0, k)
  const quincyContext = d ? {
    period: days === 1 ? 'last 24 hours' : `last ${days} days`, countingStarted: 'Dec 7, 2026',
    website: domain, ...(sub ? { contactGoals: { visitsThatTappedCall: t.called, visitsThatTappedText: t.texted, visitsThatTappedEmail: t.emailed, serviceOrCallbackRequestsSent: t.booked, visitsThatOpenedTheEstimateApp: t.estimate, visitsThatContactedTheCompanyAnyWay: t.contacted } } : {}),
    likelyAutomatedVisitsLeftOut: d.automated?.visits || 0,
    totals: { visitors: t.visitors, visits: t.visits, pagesViewed: t.views, cameBackMoreThanOnce: t.returning, averageVisit: dur(t.avg_secs), visitsThatTappedCall: t.called },
    ...(sub ? {} : { bookingFunnel: { allVisits: t.visits, sawABookingPage: t.saw_book, pickedATime: t.picked, booked: t.booked },
      signupFunnel: { sawPlansAndPricing: t.saw_signup, sentTheSignupForm: t.signed },
      fromTheBookingSystem_includesBrowsersThatBlockCounting: { demoBookings: sys.demo, signups: sys.signups, setupCalls: sys.onboarding } }),
    sources: top(d.sources), pages: top(d.pages, 10).map((r) => ({ page: pageName(r.path), views: r.views, visitors: r.visitors, avgTime: dur(r.avg_secs), readDownTo: r.avg_scroll })),
    firstPageOfVisit: top(d.landing).map((r) => ({ page: pageName(r.path), visits: r.visits, booked: r.booked })),
    videos: top(d.videos), callAndEmailTaps: calls, otherClicks: top(otherClicks), devices: d.devices, states: top(d.states), cities: top(d.cities),
    visitorsByDay: byDay.filter((x) => x.visits).map((x) => ({ day: x.d, visitors: x.visitors, booked: x.booked })),
    today: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }),
  } : null

  return (
    <div>
      <div className="page-title">Website Visitors</div>
      <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 0 }}>
        Visits to {domain}: how many, when, from where, what they looked at, and how many {sub ? 'called, texted or asked for service' : 'booked'}. Anonymous: no names or email addresses. Email link scanners and bots are left out of the numbers.
        To keep your own visits out, open <b>{domain}/?notrack=1</b> once on each computer and phone you use.
      </p>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14, fontSize: 14 }}>
        {sites && sites.length > 1 && (
          <label>Website&nbsp;
            <select value={siteId ?? ''} onChange={(e) => setSiteId(e.target.value || null)} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)' }}>
              {sites.map((x) => <option key={x.id ?? 'journey'} value={x.id ?? ''}>{x.name}</option>)}
            </select>
          </label>
        )}
        <label>Last&nbsp;
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)' }}>
            {[1, 7, 30, 90, 365].map((x) => <option key={x} value={x}>{x === 1 ? '24 hours' : `${x} days`}</option>)}
          </select>
        </label>
        <button type="button" className="btn" onClick={load}>Refresh</button>
      </div>

      {d && <div style={{ marginBottom: 16 }}>
        <QuincyBrief key={`${days}-${siteId}`} kind={sub ? 'website_sub' : 'website'} context={quincyContext} title="Quincy's summary of these numbers" label="✦ Quincy: explain these numbers for me" textSize={17} />
      </div>}

      {err && <p style={{ color: '#B42318' }}>{err}</p>}
      {loading && !d ? <p>Loading…</p> : d && (<>
        <div className="section-card" style={card}>
          <div style={{ display: 'flex', gap: 26, flexWrap: 'wrap' }}>
            {[[t.visitors, 'visitors'], [t.visits, 'visits'], [t.views, 'pages viewed'], [t.returning, 'came back more than once'], [dur(t.avg_secs), 'average visit'], [t.called, 'visits that tapped Call'], ...(sub ? [[t.texted, 'visits that tapped Text'], [t.booked, 'service requests sent']] : [])].map(([v, l]) => (
              <div key={l}><div style={{ fontSize: 22, fontWeight: 800 }}>{typeof v === 'number' ? n(v) : v}</div><div style={{ fontSize: 12.5, color: 'var(--mist)' }}>{l}</div></div>
            ))}
          </div>
          {d.automated?.visits > 0 && (
            <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 10 }}>
              Not counted: <b>{n(d.automated.visits)}</b> likely automated visit{d.automated.visits === 1 ? '' : 's'} (email link scanners and bots: one page, under 3 seconds, no scrolling or clicks)
              {d.automated.places?.length ? <> from {d.automated.places.map((x) => `${x.place || 'unknown'} (${x.visits})`).join(', ')}</> : null}.
            </div>
          )}
        </div>

        {sub ? (
        <div className="section-card" style={card}>
          <div style={h2}>Who reached out</div>
          <div style={note}>Visits where someone called, texted, emailed, or sent a service or callback request from the website.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            <Step n={t.visits} label="All visits" first />
            <Step n={t.contacted} label="Reached out (any way)" of={t.visits} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginTop: 8 }}>
            <Step n={t.called} label="Tapped Call" first />
            <Step n={t.texted} label="Tapped Text" first />
            <Step n={t.emailed} label="Tapped Email" first />
            <Step n={t.booked} label="Sent a service or callback request" first />
            <Step n={t.estimate} label="Opened the estimate app" first />
          </div>
          <div style={{ fontSize: 13.5, marginTop: 10 }}>Overall: <b>{pct(t.contacted, t.visits)}</b> of visits reached out.</div>
        </div>
        ) : (
        <div className="section-card" style={card}>
          <div style={h2}>Booking funnel</div>
          <div style={note}>Visits that reached a booking page (Book a demo, Start, Watch the demo), picked a time, and booked.</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            <Step n={t.visits} label="All visits" first />
            <Step n={t.saw_book} label="Saw a booking page" of={t.visits} />
            <Step n={t.picked} label="Picked a time" of={t.saw_book} />
            <Step n={t.booked} label="Booked" of={t.picked} />
          </div>
          <div style={{ fontSize: 13.5, marginTop: 10 }}>
            Overall: <b>{pct(t.booked, t.visits)}</b> of visits booked · <b>{pct(t.booked, t.saw_book)}</b> of visits that saw a booking page booked.
          </div>
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>Sign-up funnel</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            <Step n={t.saw_signup} label="Saw Plans & pricing" first />
            <Step n={t.signed} label="Sent the sign-up form" of={t.saw_signup} />
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--mist)', marginTop: 10 }}>
            From the booking system itself (counts people whose browser blocks counting, too; your own test bookings left out): {n(sys.demo)} demo booking{sys.demo === 1 ? '' : 's'}, {n(sys.signups)} sign-up{sys.signups === 1 ? '' : 's'}, {n(sys.onboarding)} setup call{sys.onboarding === 1 ? '' : 's'}.
          </div>
        </div>
        )}

        <div className="section-card" style={card}>
          <div style={h2}>Where visitors came from</div>
          <div style={note}>"Tag" rows come from links you tagged, e.g. {domain}/?src=dec-email. Tag every link you send out to see which effort brings bookings.</div>
          <Table rows={d.sources} cols={[
            ['Source', (r) => <b>{r.source}</b>], ['Visitors', (r) => n(r.visitors), 'right'], ['Visits', (r) => n(r.visits), 'right'],
            ...(sub ? [['Reached out', (r) => n(r.contacted), 'right'], ['Rate', (r) => pct(r.contacted, r.visits), 'right']]
              : [['Saw booking', (r) => n(r.saw_book), 'right'], ['Booked', (r) => n(r.booked), 'right'], ['Booking rate', (r) => pct(r.booked, r.visits), 'right'], ['Signed up', (r) => n(r.signed), 'right']]),
            ['Avg visit', (r) => dur(r.avg_secs), 'right'],
          ]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Visitors by day</div>
          <Bars items={byDay} value={(x) => x.visitors} label={(x) => (byDay.length > 14 ? (Number(x.d.slice(8)) % 5 === 1 ? x.d.slice(5).replace('-', '/') : '') : x.d.slice(5).replace('-', '/'))} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 10 }}>Time of day (Eastern)</div>
          <Bars items={byHour} value={(x) => x.visits} label={(x) => (x.hr % 3 === 0 ? hr12(x.hr) : '')} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Pages</div>
          <Table rows={d.pages} cols={[
            ['Page', (r) => <span><b>{pageName(r.path)}</b> <span style={{ color: 'var(--mist)', fontSize: 12 }}>{r.path}</span></span>],
            ['Views', (r) => n(r.views), 'right'], ['Visitors', (r) => n(r.visitors), 'right'],
            ['Avg time', (r) => dur(r.avg_secs), 'right'], ['Read down to', (r) => (r.avg_scroll == null ? '—' : `${r.avg_scroll}%`), 'right'],
          ]} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>First page of the visit</div>
          <Table rows={d.landing} cols={[['Page', (r) => pageName(r.path)], ['Visits', (r) => n(r.visits), 'right'], sub ? ['Reached out', (r) => n(r.contacted), 'right'] : ['Booked', (r) => n(r.booked), 'right']]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Videos watched</div>
          <div style={note}>Videos someone chose to play (the silent background films aren't counted). "Watched" is how far in they got.</div>
          <Table rows={d.videos} empty="No video plays yet." cols={[
            ['Video', (r) => <b>{r.label}</b>], ['Plays', (r) => n(r.plays), 'right'], ['Avg watched', (r) => dur(r.avg_secs), 'right'],
            ['Avg % watched', (r) => (r.avg_pct == null ? '—' : `${r.avg_pct}%`), 'right'], ['Watched to the end', (r) => n(r.finished), 'right'],
          ]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Calls and emails from the website</div>
          <Table rows={calls} empty="No taps on a phone number or email link yet." cols={[['Tapped', (r) => <b>{r.label}</b>], ['Taps', (r) => n(r.clicks), 'right'], ['Visits', (r) => n(r.visits), 'right']]} />
          <div style={{ ...h2, fontSize: 14.5, marginTop: 14 }}>Buttons and links clicked</div>
          <Table rows={otherClicks} empty="No clicks yet." cols={[['Button or link', (r) => r.label], ['Clicks', (r) => n(r.clicks), 'right'], ['Visits', (r) => n(r.visits), 'right']]} />
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Devices and places</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Device</div>
              <Table rows={d.devices} cols={[['Device', (r) => r.device], ['Visits', (r) => n(r.visits), 'right'], ['Booked', (r) => n(r.booked), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>States (US)</div>
              <Table rows={d.states} cols={[['State', (r) => r.region], ['Visits', (r) => n(r.visits), 'right'], ['Booked', (r) => n(r.booked), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Cities</div>
              <Table rows={d.cities} cols={[['City', (r) => r.city], ['Visits', (r) => n(r.visits), 'right']]} /></div>
            <div><div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>Countries</div>
              <Table rows={d.countries} cols={[['Country', (r) => r.country], ['Visits', (r) => n(r.visits), 'right']]} /></div>
          </div>
          <div style={{ fontSize: 12, color: 'var(--mist)', marginTop: 8 }}>Places are approximate, worked out from the visitor's internet connection; phones on cellular data often show a nearby big city.</div>
        </div>

        <div className="section-card" style={card}>
          <div style={h2}>Latest visits</div>
          <Table rows={d.recent} empty="No visits yet." cols={[
            ['When (ET)', (r) => when(r.started)], ['From', (r) => r.source], ['Place', (r) => r.place || '—'], ['Device', (r) => r.device || '—'],
            ['Pages', (r) => (r.pages || []).map(pageName).join(' → ')], ['Time', (r) => dur(r.secs), 'right'],
            ['Visit #', (r) => (r.visit_no > 1 ? <b>{r.visit_no}</b> : 1), 'right'],
            ['Result', (r) => [r.booked && (sub ? '✅ Sent a request' : '✅ Booked'), r.signed && '📝 Signed up', r.called && '📞 Tapped Call', r.texted && '💬 Tapped Text', r.emailed && '✉️ Tapped Email', r.estimate && '🧮 Estimate app', !r.booked && r.picked && 'Picked a time, didn\'t book'].filter(Boolean).join(' · ') || ''],
          ]} />
        </div>
      </>)}
    </div>
  )
}
