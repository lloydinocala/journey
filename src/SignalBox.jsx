import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// Signal Box — the Journey Platform's one-page daily command view (super admins only).
// Layout (Lloyd's Dec 14 mockup): KPI column on the left · signal tiles in the middle · the signal
// banner and Quincy's hourly briefing on the right. A tile with nothing pending (count 0) is PARKED:
// it shrinks to a small chip in the Parked row and comes back as a full tile when its data changes.
// Every tile, KPI, banner and briefing line is clickable and goes straight to the page where that
// work is done; those pages show a "Return to Signal Box" button (see utils/signalBoxLinks.js).
// Lamps: red = act now · amber = waiting on you · green = all clear · blue = information.

const LAMP = {
  red: { c: '#FF4D3D', glow: 'rgba(255,77,61,.6)', band: '#F9A8D4', edge: '#F5B5D8', ink: '#9F2B1C' },
  amber: { c: '#FFB020', glow: 'rgba(255,176,32,.6)', band: '#F2E14C', edge: '#EBDD7A', ink: '#8A5A00' },
  green: { c: '#2FD27A', glow: 'rgba(47,210,122,.55)', band: '#A7E8BF', edge: '#9FDDB6', ink: '#1E6B43' },
  blue: { c: '#4DA3FF', glow: 'rgba(77,163,255,.55)', band: '#7DD3F5', edge: '#7CCBEB', ink: '#1F4F86' },
}

// Short names for the Parked chips.
const SHORT = { demos: 'Demo requests', today: "Today's schedule", followups: 'Follow-ups', replies: 'Email replies', mail: 'Unread mail', texts: 'New texts', calls: 'Calls to return',
  watch: 'Subscriber Watch', gaps: 'Setup gaps', billing: 'Billing', onboarding: 'Onboarding', subs: 'Subscribers', feedback: 'App feedback', suggestions: 'Field suggestions', requests: 'Feature requests', web: 'Website' }
const n = (x) => Number(x || 0)
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`
const timeET = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
const money = (v) => '$' + Math.round(n(v)).toLocaleString('en-US')

// Quincy rewrites on the hour from 7 AM through 11 PM Eastern.
function nextRewrite() {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/New_York' }))
  if (h >= 23 || h < 7) return 'next at 7 AM'
  const x = h + 1
  return `next at ${x === 12 ? '12 PM' : x > 12 ? `${x - 12} PM` : `${x} AM`}`
}

function buildGroups(d, mailUnread) {
  const fuDue = n(d.followups_today) + n(d.followups_overdue)
  const todayCount = n(d.appts_today) + n(d.callbacks_today)
  const gaps = d.setup_gaps || []
  return [
    {
      title: 'Sales & scheduling',
      tiles: [
        { key: 'demos', label: 'Demo requests waiting', count: n(d.demos_waiting), to: '/sales-leads',
          tone: n(d.demos_waiting) ? 'red' : 'green', sub: n(d.demos_waiting) ? 'Not contacted yet' : `${plural(n(d.demos_open), 'lead', 'leads')} in the pipeline` },
        { key: 'today', label: "Today's demos & callbacks", count: todayCount, to: '/journey-calendar',
          tone: todayCount ? 'amber' : 'green', sub: `${plural(n(d.appts_week), 'booking', 'bookings')} this week` },
        { key: 'followups', label: 'Follow-ups due', count: fuDue, to: '/journey-followups',
          tone: n(d.followups_overdue) ? 'red' : fuDue ? 'amber' : 'green',
          sub: n(d.followups_overdue) ? `${n(d.followups_overdue)} overdue` : plural(n(d.followups_open), 'open follow-up', 'open follow-ups') },
        { key: 'replies', label: 'Email replies to approve', count: n(d.replies_pending), to: '/journey-mail',
          tone: n(d.replies_important) ? 'red' : n(d.replies_pending) ? 'amber' : 'green',
          sub: n(d.replies_important) ? `${n(d.replies_important)} marked important` : "Quincy's drafted replies" },
        { key: 'mail', label: 'Unread mail', count: mailUnread, to: '/mail', tone: mailUnread ? 'amber' : 'green', sub: 'Journey inboxes' },
        { key: 'texts', label: 'New texts', count: n(d.texts_new), to: '/text-archive', tone: n(d.texts_new) ? 'amber' : 'green', sub: 'To the Journey number' },
        { key: 'calls', label: 'Calls to return', count: n(d.callbacks_calls), to: '/call-log', tone: n(d.callbacks_calls) ? 'red' : 'green', sub: 'Marked "needs callback"' },
      ],
    },
    {
      title: 'Subscribers',
      tiles: [
        { key: 'watch', label: 'Subscriber Watch alerts', count: n(d.watch_open), to: '/subscriber-watch',
          tone: n(d.watch_urgent) ? 'red' : n(d.watch_open) ? 'amber' : 'green', sub: n(d.watch_urgent) ? `${n(d.watch_urgent)} need a look` : 'Open alerts' },
        { key: 'gaps', label: 'Setup not finished', count: gaps.length, to: '/organizations', tone: gaps.length ? 'amber' : 'green',
          sub: gaps.length ? gaps.slice(0, 2).map((g) => `${g.name}: ${[g.no_stripe && 'Stripe', g.no_texting && 'texting', g.no_email && 'email'].filter(Boolean).join(', ')}`).join(' · ') : 'Stripe, texting & email set' },
        { key: 'billing', label: 'Billing issues', count: n(d.subs_past_due) + n(d.trials_ending), to: '/entitlements',
          tone: n(d.subs_past_due) ? 'red' : n(d.trials_ending) ? 'amber' : 'green',
          sub: n(d.subs_past_due) ? `${n(d.subs_past_due)} past due` : n(d.trials_ending) ? `${plural(n(d.trials_ending), 'trial ends', 'trials end')} this week` : 'Nothing past due' },
        { key: 'onboarding', label: 'Onboarding in progress', count: n(d.onboarding), to: '/team-desk', tone: n(d.onboarding) ? 'amber' : 'blue', sub: 'Signed up, not live yet' },
        { key: 'subs', label: 'Active subscribers', count: n(d.subs_active), to: '/organizations', tone: 'blue', sub: `${plural(n(d.signups_7d), 'sign-up', 'sign-ups')} in 7 days` },
      ],
    },
    {
      title: 'Product & website',
      tiles: [
        { key: 'feedback', label: 'New app feedback', count: n(d.feedback_new), to: '/app-feedback', tone: n(d.feedback_new) ? 'amber' : 'green', sub: 'From homeowners' },
        { key: 'suggestions', label: 'Field app suggestions', count: n(d.suggestions_new), to: '/field-suggestions', tone: n(d.suggestions_new) ? 'amber' : 'green', sub: 'Waiting for a decision' },
        { key: 'requests', label: 'Feature requests', count: n(d.feature_requests_new), to: '/entitlements', tone: n(d.feature_requests_new) ? 'amber' : 'green', sub: 'From subscribers' },
        { key: 'web', label: 'Website visitors today', count: n(d.visitors_today), to: '/website-visitors', tone: 'blue',
          sub: `${n(d.visitors_7d)} this week · ${plural(n(d.bookings_7d), 'booking', 'bookings')}` },
      ],
    },
  ]
}

function Tile({ t, onGo, reduce }) {
  const ref = useRef(null)
  const L = LAMP[t.tone]
  const move = (e) => {
    if (reduce || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    ref.current.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`)
    ref.current.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`)
  }
  const leave = () => { if (!ref.current) return; ['--rx', '--ry'].forEach((p) => ref.current.style.setProperty(p, '0deg')) }
  const clear = t.tone === 'green' && t.count === 0
  return (
    <button ref={ref} type="button" className={`sb-tile sb-${t.tone}`} onMouseMove={move} onMouseLeave={leave} onClick={() => onGo(t.to)}
      style={{ '--band': L.band, '--edge': L.edge, '--lamp': L.c, '--glow': L.glow, '--ink': L.ink }}
      aria-label={`${t.label}: ${t.count}. Open.`} title={`${t.label} — open`}>
      <span className="sb-top"><span className="sb-lamp" /><span className="sb-label">{t.label}</span></span>
      <span className="sb-mid"><span className="sb-count">{clear ? '✓' : t.count}</span><span className="sb-sub">{t.sub}</span></span>
    </button>
  )
}

// ---- KPI column -------------------------------------------------------------------------------
function Kpi({ title, to, onGo, children, foot }) {
  return (
    <button type="button" className="sb-kpi" onClick={() => onGo(to)} title={`${title} — open`}>
      <span className="sb-kpi-title">{title}</span>
      {children}
      {foot && <span className="sb-kpi-foot">{foot}</span>}
    </button>
  )
}

function Funnel({ k }) {
  const rows = [['Requests', n(k.leads_30d), '#94A3B8'], ['Booked', n(k.booked_30d), '#2F79C4'], ['Held', n(k.held_30d), '#7C3AED'], ['Signed up', n(k.signed_30d), '#16A34A']]
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <span className="sb-funnel">
      {rows.map(([l, v, c]) => (
        <span key={l} className="sb-frow">
          <span className="sb-flab">{l}</span>
          <span className="sb-fbar"><span style={{ width: `${Math.max(v ? 8 : 0, (v / max) * 100)}%`, background: c }} /></span>
          <span className="sb-fval">{v}</span>
        </span>
      ))}
    </span>
  )
}

function Spark({ series }) {
  const pts = series || []
  const max = Math.max(1, ...pts.map((p) => n(p.n)))
  return (
    <span className="sb-spark">
      {pts.map((p, i) => (
        <span key={i} className="sb-sbar" title={`${p.day}: ${p.n}`}>
          <span style={{ height: `${Math.max(4, (n(p.n) / max) * 100)}%`, background: i === pts.length - 1 ? '#2F79C4' : '#9CC3EA' }} />
          <i>{String(p.day).slice(0, 2)}</i>
        </span>
      ))}
    </span>
  )
}

function Donut({ good, total }) {
  const t = Math.max(1, total), frac = total ? good / t : 1
  const R = 26, C = 2 * Math.PI * R
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
      <circle cx="34" cy="34" r={R} fill="none" stroke="#F9C0C0" strokeWidth="10" />
      <circle cx="34" cy="34" r={R} fill="none" stroke="#2FB86E" strokeWidth="10" strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 34 34)" strokeLinecap="round" />
      <text x="34" y="39" textAnchor="middle" fontSize="15" fontWeight="800" fill="#10213D">{total ? `${Math.round(frac * 100)}%` : '—'}</text>
    </svg>
  )
}

function KpiColumn({ d, onGo }) {
  const k = d?.kpis || {}
  const conv = n(k.visitors_30d) ? ((n(k.bookings_30d) / n(k.visitors_30d)) * 100) : 0
  const healthy = Math.max(0, n(k.subs_total) - n(k.subs_with_alerts))
  const stl = k.speed_to_lead_min
  const stlText = stl == null ? '—' : n(stl) < 60 ? `${n(stl)} min` : `${(n(stl) / 60).toFixed(1)} hr`
  return (
    <aside className="sb-kpis">
      <h2 className="sb-kpis-h">Key numbers</h2>
      <Kpi title="Demo pipeline · 30 days" to="/sales-leads" onGo={onGo}
        foot={n(k.held_30d) ? `Close rate ${Math.round((n(k.signed_30d) / n(k.held_30d)) * 100)}% of demos held` : 'Close rate shows once demos are held'}>
        <Funnel k={k} />
      </Kpi>
      <Kpi title="Speed to lead" to="/sales-leads" onGo={onGo}
        foot={n(k.uncontacted_over_1h) ? `${plural(n(k.uncontacted_over_1h), 'request', 'requests')} waiting over 1 hour` : 'No request waiting over 1 hour'}>
        <span className="sb-kpi-big">{stlText}</span>
        <span className="sb-kpi-note">Typical time from demo request to first contact</span>
      </Kpi>
      <Kpi title="Subscribers & revenue" to="/organizations" onGo={onGo} foot="Monthly recurring revenue from paying subscribers">
        <span className="sb-kpi-pair">
          <span><b>{n(d?.subs_active)}</b><i>active</i></span>
          <span><b>{money(k.mrr)}</b><i>per month</i></span>
        </span>
      </Kpi>
      <Kpi title="Subscriber health" to="/subscriber-watch" onGo={onGo}
        foot={n(k.subs_with_alerts) ? `${plural(n(k.subs_with_alerts), 'company has', 'companies have')} an open warning` : 'No open warnings'}>
        <span className="sb-kpi-row"><Donut good={healthy} total={n(k.subs_total)} /><span className="sb-kpi-note">{healthy} of {n(k.subs_total)} subscribers with no open warnings</span></span>
      </Kpi>
      <Kpi title="Website · last 7 days" to="/website-visitors" onGo={onGo}
        foot={`${n(k.visitors_30d)} visitors · ${n(k.bookings_30d)} bookings in 30 days (${conv.toFixed(1)}%)`}>
        <Spark series={k.visitors_series} />
      </Kpi>
    </aside>
  )
}

// ── Suggestion Box: Quincy drops fresh ideas in every morning at 7 AM (signal-box-ideas). ──
function BoxArt({ count }) {
  return (
    <svg className="sb-sx-art" viewBox="0 0 120 110" aria-hidden="true">
      <defs>
        <linearGradient id="sbxFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#245E8A" /><stop offset="1" stopColor="#163E5E" /></linearGradient>
        <linearGradient id="sbxSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#174566" /><stop offset="1" stopColor="#0E2C45" /></linearGradient>
        <linearGradient id="sbxTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4C8DBA" /><stop offset="1" stopColor="#2F6E9B" /></linearGradient>
        <linearGradient id="sbxBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6D77A" /><stop offset="1" stopColor="#B98A2C" /></linearGradient>
      </defs>
      <ellipse cx="60" cy="101" rx="44" ry="6" fill="rgba(16,33,61,.18)" />
      {/* box: left (front) face, right face, top */}
      <path d="M14 44 L58 62 L58 100 L14 82 Z" fill="url(#sbxFront)" stroke="#0B2236" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M58 62 L106 42 L106 80 L58 100 Z" fill="url(#sbxSide)" stroke="#0B2236" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M14 44 L62 24 L106 42 L58 62 Z" fill="url(#sbxTop)" stroke="#0B2236" strokeWidth="1.5" strokeLinejoin="round" />
      {/* brass slot in the lid */}
      <path d="M44 41 L66 32 L72 34.6 L50 43.6 Z" fill="url(#sbxBrass)" stroke="#7A5A16" strokeWidth="1" />
      <path d="M48 41 L66 33.6 L68.6 34.7 L50.6 42.1 Z" fill="#0B1424" />
      {/* envelope going into the slot */}
      <g className="sb-sx-env">
        <path d="M50 41.5 L58 6 L80 14 L70 37 Z" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M58 6 L69 20 L80 14" fill="none" stroke="#94A3B8" strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="68.6" cy="19" r="3.2" fill="#E0443A" stroke="#9B2A23" strokeWidth=".8" />
      </g>
      {/* brass plate + bulb on the front face */}
      <path d="M22 64 L50 75.5 L50 86 L22 74.5 Z" fill="url(#sbxBrass)" stroke="#7A5A16" strokeWidth="1" />
      <g transform="translate(36 75) skewY(22)"><circle cx="0" cy="-6" r="4.2" fill="#FFF6C9" stroke="#7A5A16" strokeWidth="1" /><rect x="-2" y="-2.2" width="4" height="3" fill="#7A5A16" /></g>
      {/* rivets */}
      <circle cx="18" cy="50" r="1.3" fill="#8FB4D3" /><circle cx="54" cy="66" r="1.3" fill="#8FB4D3" /><circle cx="102" cy="47" r="1.3" fill="#5D86A8" /><circle cx="62" cy="67" r="1.3" fill="#5D86A8" />
      {count > 0 && (
        <g className="sb-sx-badge"><circle cx="100" cy="22" r="13" fill="#E0443A" stroke="#fff" strokeWidth="2.5" />
          <text x="100" y="27" textAnchor="middle" fontSize="14" fontWeight="900" fill="#fff" fontFamily="inherit">{count > 9 ? '9+' : count}</text></g>
      )}
    </svg>
  )
}

const CAT_LABEL = { 'signal box': 'Signal Box', sales: 'Sales', subscribers: 'Subscribers', product: 'Product', website: 'Website' }
const dayLabel = (iso) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
  if (iso === today) return 'Today'
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
}

function SuggestionBox() {
  const [ideas, setIdeas] = useState([])
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('open') // open = new + read, kept, passed
  const [asking, setAsking] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
    const { data } = await supabase.from('signal_box_ideas').select('*').gte('batch_date', since)
      .order('batch_date', { ascending: false }).order('created_at', { ascending: true }).limit(200)
    setIdeas(data || [])
  }, [])
  useEffect(() => { load(); const t = setInterval(load, 300000); return () => clearInterval(t) }, [load])

  const fresh = ideas.filter((i) => i.status === 'new')
  async function openBox() {
    setOpen(true); setView('open'); setMsg('')
    if (fresh.length) {
      const ids = fresh.map((i) => i.id)
      await supabase.from('signal_box_ideas').update({ status: 'read' }).in('id', ids)
      setIdeas((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, status: 'read', _justIn: true } : x)))
    }
  }
  async function decide(it, status) {
    const next = it.status === status ? 'read' : status
    setIdeas((xs) => xs.map((x) => (x.id === it.id ? { ...x, status: next } : x)))
    await supabase.from('signal_box_ideas').update({ status: next, decided_at: next === 'read' ? null : new Date().toISOString() }).eq('id', it.id)
  }
  async function askMore() {
    setAsking(true); setMsg('')
    const { data, error } = await supabase.functions.invoke('signal-box-ideas', { body: {} })
    if (error || !data?.ideas) setMsg("Quincy couldn't come up with ideas just now. Try again in a minute.")
    else { setMsg(`Quincy added ${plural(data.ideas.length, 'idea', 'ideas')}.`); const ids = data.ideas.map((i) => i.id); await supabase.from('signal_box_ideas').update({ status: 'read' }).in('id', ids); await load(); setIdeas((xs) => xs.map((x) => (ids.includes(x.id) ? { ...x, _justIn: true } : x))); setView('open') }
    setAsking(false)
  }
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const lists = { open: ideas.filter((i) => i.status === 'new' || i.status === 'read'), kept: ideas.filter((i) => i.status === 'liked'), passed: ideas.filter((i) => i.status === 'passed') }
  const shown = lists[view]
  const byDay = shown.reduce((m, i) => { (m[i.batch_date] = m[i.batch_date] || []).push(i); return m }, {})
  const latest = ideas[0]?.batch_date
  const sub = fresh.length ? `${plural(fresh.length, 'new idea', 'new ideas')} from Quincy`
    : latest ? `${plural(lists.open.length, 'idea', 'ideas')} to look over · ${lists.kept.length} kept` : 'Quincy drops fresh ideas in every morning at 7 AM'

  return (
    <>
      <button type="button" className={`sb-sx${fresh.length ? ' sb-sx-hot' : ''}`} onClick={openBox} title="Open the Suggestion Box">
        <BoxArt count={fresh.length} />
        <span className="sb-sx-text">
          <span className="sb-sx-title">Suggestion Box</span>
          <span className="sb-sx-sub">{sub}</span>
        </span>
        <span className="sb-sx-go">Open →</span>
      </button>

      {open && (
        <div className="sb-sx-veil" onClick={() => setOpen(false)}>
          <div className="sb-sx-panel" role="dialog" aria-label="Suggestion Box" onClick={(e) => e.stopPropagation()}>
            <div className="sb-sx-head">
              <BoxArt count={0} />
              <div style={{ flex: 1 }}>
                <div className="sb-sx-ptitle">Suggestion Box</div>
                <div className="sb-sx-pnote">Ideas from Quincy, every morning at 7 AM. Keep the ones worth building and pass on the rest; Quincy learns from both.</div>
              </div>
              <button type="button" className="sb-sx-x" onClick={() => setOpen(false)} aria-label="Close">✕</button>
            </div>
            <div className="sb-sx-bar">
              {[['open', 'To look over'], ['kept', 'Kept'], ['passed', 'Passed']].map(([k, l]) => (
                <button key={k} type="button" className={`sb-sx-tab${view === k ? ' on' : ''}`} onClick={() => setView(k)}>{l} <b>{lists[k].length}</b></button>
              ))}
              <span style={{ flex: 1 }} />
              <button type="button" className="sb-q-btn" onClick={askMore} disabled={asking}>{asking ? 'Quincy is thinking…' : 'Ask Quincy for more'}</button>
            </div>
            {msg && <div className="sb-sx-msg">{msg}</div>}
            <div className="sb-sx-body">
              {!shown.length && <div className="sb-sx-empty">{view === 'open' ? 'Nothing waiting. The next ideas drop in at 7 AM, or ask Quincy for more now.' : view === 'kept' ? 'No kept ideas yet.' : 'Nothing passed.'}</div>}
              {Object.entries(byDay).map(([day, list]) => (
                <section key={day}>
                  <h3 className="sb-sx-day">{dayLabel(day)}</h3>
                  {list.map((it) => (
                    <article key={it.id} className={`sb-sx-card${it._justIn ? ' just' : ''}`}>
                      <div className="sb-sx-ctop">
                        <span className="sb-sx-ctitle">{it.title}</span>
                        {it._justIn && <span className="sb-q-tag">New</span>}
                      </div>
                      <div className="sb-sx-chips">
                        {it.category && <span className="sb-sx-chip">{CAT_LABEL[it.category] || it.category}</span>}
                        {it.agentic && <span className="sb-sx-chip ai">Quincy does the work</span>}
                        {it.effort && <span className="sb-sx-chip">{it.effort} build</span>}
                      </div>
                      <p className="sb-sx-idea">{it.idea}</p>
                      {it.why && <p className="sb-sx-why"><b>Why now:</b> {it.why}</p>}
                      {it.human_step && <p className="sb-sx-why"><b>Human step:</b> {it.human_step}</p>}
                      <div className="sb-sx-acts">
                        <button type="button" className={`sb-sx-keep${it.status === 'liked' ? ' on' : ''}`} onClick={() => decide(it, 'liked')}>{it.status === 'liked' ? '★ Kept' : '☆ Keep'}</button>
                        <button type="button" className={`sb-sx-pass${it.status === 'passed' ? ' on' : ''}`} onClick={() => decide(it, 'passed')}>{it.status === 'passed' ? 'Passed' : 'Pass'}</button>
                      </div>
                    </article>
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default function SignalBox() {
  const nav = useNavigate()
  const [d, setD] = useState(null)
  const [mail, setMail] = useState(0)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [brief, setBrief] = useState(null)
  const [rewriting, setRewriting] = useState(false)
  const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const load = useCallback(async () => {
    setBusy(true)
    const [{ data, error }, m, b] = await Promise.all([
      supabase.rpc('platform_today'),
      supabase.rpc('mail_unread_counts'),
      supabase.from('signal_box_briefs').select('id, created_at, headline, items').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (b?.data) setBrief(b.data)
    if (error) setErr(error.message); else { setErr(''); setD(data) }
    setMail((m?.data || []).reduce((s, x) => s + Number(x.unread || 0), 0))
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus) }
  }, [load])

  async function rewriteNow() {
    setRewriting(true)
    const { data: r, error: e } = await supabase.functions.invoke('signal-box-brief', { body: {} })
    if (!e && r?.brief) setBrief(r.brief)
    setRewriting(false)
  }

  const groups = d ? buildGroups(d, mail) : []
  const all = groups.flatMap((g) => g.tiles)
  const reds = all.filter((t) => t.tone === 'red' && t.count > 0)
  const ambers = all.filter((t) => t.tone === 'amber' && t.count > 0)
  const firstUp = reds[0] || ambers[0]
  const parked = all.filter((t) => t.count === 0)

  return (
    <div className="sb-root">
      <style>{CSS}</style>
      <div className="sb-layout">
        {/* LEFT — key numbers */}
        <KpiColumn d={d} onGo={nav} />

        {/* MIDDLE — signal tiles + parked slots */}
        <main className="sb-middle">
          <div className="sb-toolbar">
            <span className="sb-stamp">{d ? `Updated ${timeET(d.as_of)}` : 'Checking every line…'}{busy && d ? ' · refreshing' : ''}</span>
            <button type="button" className="sb-refresh" onClick={load} disabled={busy}>{busy ? 'Refreshing…' : '↻ Refresh'}</button>
          </div>
          {err && <div className="sb-err">Couldn't load the board: {err}</div>}
          {!d && !err && <div className="sb-loading">Lighting the signals…</div>}
          {groups.map((g) => {
            const live = g.tiles.filter((t) => t.count > 0)
            if (!live.length) return null
            return (
              <section key={g.title} className="sb-group">
                <h2 className="sb-h2">{g.title}</h2>
                <div className="sb-grid">{live.map((t) => <Tile key={t.key} t={t} onGo={nav} reduce={reduce} />)}</div>
              </section>
            )
          })}
          {d && parked.length > 0 && (
            <section className="sb-parked-wrap">
              <h2 className="sb-h2">Parked <span className="sb-h2-hint">nothing pending · a tile comes back up the moment something changes</span></h2>
              <div className="sb-parked">
                {parked.map((t) => (
                  <button key={t.key} type="button" className="sb-park" onClick={() => nav(t.to)} title={`${t.label}: nothing pending. Open.`}>
                    <span className="sb-park-dot" />{SHORT[t.key] || t.label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>

        {/* RIGHT — signal banner + Quincy's briefing */}
        <aside className="sb-right">
          {d && (
            <button type="button" className="sb-banner" onClick={() => firstUp && nav(firstUp.to)} disabled={!firstUp}>
              <span className="sb-banner-text">
                {reds.length ? `${plural(reds.length, 'line is', 'lines are')} at red${ambers.length ? `, ${ambers.length} at amber` : ''}. Start with ${firstUp.label.toLowerCase()}.`
                  : ambers.length ? `${plural(ambers.length, 'line is', 'lines are')} at amber. Next up: ${firstUp.label.toLowerCase()}.`
                    : 'All lines are green. Nothing is waiting on you.'}
              </span>
              {firstUp && <span className="sb-banner-go">Go →</span>}
            </button>
          )}
          <SuggestionBox />
          <section className="sb-quincy">
            <div className="sb-q-head">
              <div>
                <div className="sb-q-title"><span className="sb-q-badge">Q</span>Quincy's briefing</div>
                <div className="sb-q-meta">{brief ? `Rewritten ${timeET(brief.created_at)} · ${nextRewrite()}` : 'Quincy writes on the hour, 7 AM to 11 PM.'}</div>
              </div>
              <button type="button" className="sb-q-btn" onClick={rewriteNow} disabled={rewriting}>{rewriting ? 'Writing…' : 'Rewrite now'}</button>
            </div>
            {brief && (
              <>
                {brief.headline && <div className="sb-q-headline">{brief.headline}</div>}
                <ul className="sb-q-list">
                  {(brief.items || []).map((it, i) => (
                    <li key={i} className={it.changed ? 'sb-q-new' : ''}>
                      {it.link
                        ? <button type="button" className="sb-q-item" onClick={() => nav(it.link)}>{it.changed && <span className="sb-q-tag">New</span>}<span>{it.text}</span><span className="sb-q-arrow">→</span></button>
                        : <span className="sb-q-item sb-q-static">{it.changed && <span className="sb-q-tag">New</span>}<span>{it.text}</span></span>}
                    </li>
                  ))}
                </ul>
                {(brief.items || []).some((x) => x.changed) && <div className="sb-q-key"><span className="sb-q-swatch" /> Red = new or changed since the last briefing. Clears at the next rewrite.</div>}
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}

const CSS = `
.sb-root{min-height:100%;font-family:inherit;padding:18px 18px 40px;background:#DCEAF7;color:#0F1D33}
.sb-layout{display:grid;grid-template-columns:280px minmax(0,1fr) 450px;gap:20px;align-items:stretch;max-width:1700px;margin:0 auto}
.sb-err{margin:10px 0;background:#FBECE8;color:#9F2B1C;border:1px solid #E7B3AA;padding:10px 14px;border-radius:10px}
.sb-loading{margin-top:40px;text-align:center;color:#475569;font-size:15px}

/* KPI column */
.sb-kpis{display:flex;flex-direction:column;gap:14px;padding-top:6px}
.sb-kpis-h{font-family:inherit;margin:4px 0 0;font-size:15px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#10213D}
.sb-kpi{--edge:#7CCBEB;display:flex;flex-direction:column;gap:6px;text-align:left;width:100%;border:1.5px solid var(--edge);border-radius:14px;padding:10px 12px;cursor:pointer;color:#0F1D33;font-family:inherit;
  background:linear-gradient(180deg,#F3F8FE 0%,#EEF4FB 70%,#D6EEFA 100%);
  box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 8px 14px rgba(16,33,61,.16);
  transition:transform .18s ease-out,box-shadow .18s ease-out}
.sb-kpi:hover{transform:translateY(-5px);box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 5px 0 var(--edge),0 6px 0 var(--edge),0 18px 26px rgba(16,33,61,.24)}
.sb-kpi:active{transform:translateY(3px);box-shadow:0 1px 0 var(--edge),0 3px 8px rgba(16,33,61,.2);transition-duration:.06s}
.sb-kpi:focus-visible{outline:3px solid #FFB020;outline-offset:3px}
.sb-kpi-title{font-size:11.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#1B3A6B}
.sb-kpi-foot{font-size:11.5px;color:#64748B;line-height:1.3}
.sb-kpi-big{font-size:30px;font-weight:900;color:#10213D;line-height:1}
.sb-kpi-note{font-size:12px;color:#475569;line-height:1.3}
.sb-kpi-pair{display:flex;gap:16px}
.sb-kpi-pair span{display:flex;flex-direction:column}
.sb-kpi-pair b{font-size:24px;font-weight:900;color:#10213D;line-height:1.05}
.sb-kpi-pair i{font-style:normal;font-size:11.5px;color:#64748B}
.sb-kpi-row{display:flex;align-items:center;gap:10px}
.sb-funnel{display:flex;flex-direction:column;gap:4px}
.sb-frow{display:grid;grid-template-columns:62px 1fr 22px;align-items:center;gap:6px;font-size:11.5px;color:#334155}
.sb-fbar{height:9px;background:#EEF2F7;border-radius:5px;overflow:hidden}
.sb-fbar span{display:block;height:100%;border-radius:5px}
.sb-fval{text-align:right;font-weight:800;color:#10213D}
.sb-spark{display:flex;align-items:flex-end;gap:5px;height:64px;padding-top:4px}
.sb-sbar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:2px}
.sb-sbar span{display:block;width:100%;border-radius:4px 4px 2px 2px}
.sb-sbar i{font-style:normal;font-size:9.5px;color:#64748B}

/* Middle */
.sb-middle{min-width:0}
.sb-toolbar{display:flex;justify-content:flex-end;align-items:center;gap:12px;height:40px}
.sb-stamp{font-size:12.5px;color:#475569}
.sb-refresh{border:1px solid rgba(255,255,255,.18);background:linear-gradient(#2A4673,#1C3256);color:#fff;font-weight:700;font-size:13.5px;padding:8px 16px;border-radius:10px;cursor:pointer;box-shadow:0 4px 0 #0E1C33,0 8px 14px rgba(16,33,61,.25);transition:transform .12s,box-shadow .12s}
.sb-refresh:active{transform:translateY(3px);box-shadow:0 1px 0 #0E1C33}
.sb-group{margin-top:6px}
.sb-h2{font-family:inherit;margin:4px 0 10px;font-size:15px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#10213D}
.sb-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px 18px;perspective:1000px;margin-bottom:14px}
.sb-tile{--rx:0deg;--ry:0deg;position:relative;display:flex;flex-direction:column;justify-content:space-between;text-align:left;min-height:96px;padding:10px 12px 10px;border-radius:14px;cursor:pointer;
  border:1.5px solid var(--edge);color:var(--ink);background:linear-gradient(180deg,#F3F8FE 0%,#EEF4FB 55%,var(--band) 100%);
  transform-style:preserve-3d;transform:rotateX(var(--rx)) rotateY(var(--ry));
  box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 8px 14px rgba(16,33,61,.16);
  transition:transform .18s ease-out,box-shadow .18s ease-out}
.sb-tile:hover{transform:rotateX(var(--rx)) rotateY(var(--ry)) translateY(-5px);box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 5px 0 var(--edge),0 6px 0 var(--edge),0 18px 26px rgba(16,33,61,.24)}
.sb-tile:active{transform:rotateX(var(--rx)) rotateY(var(--ry)) translateY(3px);box-shadow:0 1px 0 var(--edge),0 3px 8px rgba(16,33,61,.2);transition-duration:.06s}
.sb-tile:focus-visible{outline:3px solid #FFB020;outline-offset:3px}
.sb-top{display:flex;align-items:center;gap:8px}
.sb-lamp{flex:none;width:12px;height:12px;border-radius:50%;background:var(--lamp);border:2px solid #0B1424;box-shadow:0 0 0 2px #1B2A44,0 0 10px 2px var(--glow)}
.sb-red .sb-lamp{animation:sbPulse 1.6s ease-in-out infinite}
@keyframes sbPulse{0%,100%{box-shadow:0 0 0 2px #1B2A44,0 0 6px 1px var(--glow)}50%{box-shadow:0 0 0 2px #1B2A44,0 0 16px 5px var(--glow)}}
.sb-label{font-size:13px;font-weight:800;color:#0F1D33;line-height:1.15}
.sb-mid{display:flex;align-items:baseline;gap:10px;margin-top:6px}
.sb-count{font-size:30px;font-weight:900;line-height:1;color:var(--ink)}
.sb-sub{font-size:11.5px;color:#475569;line-height:1.25;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.sb-parked-wrap{margin-top:18px}
.sb-h2-hint{font-size:11.5px;font-weight:600;letter-spacing:0;text-transform:none;color:#64748B;margin-left:8px}
.sb-parked{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px 12px}
.sb-park{display:flex;align-items:center;gap:8px;text-align:left;background:#fff;border:1px solid #D3DCE8;border-radius:7px;padding:7px 9px;font-family:inherit;font-size:11.5px;font-weight:800;letter-spacing:.01em;text-transform:uppercase;color:#1E293B;cursor:pointer;
  box-shadow:0 2px 0 #C7D3E3,0 4px 8px rgba(16,33,61,.10);transition:transform .12s,box-shadow .12s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-park:hover{transform:translateY(-2px);box-shadow:0 3px 0 #BACADF,0 8px 14px rgba(16,33,61,.14)}
.sb-park:active{transform:translateY(1px);box-shadow:0 1px 0 #C7D3E3}
.sb-park-dot{flex:none;width:8px;height:8px;border-radius:50%;background:#2FB86E;box-shadow:0 0 6px rgba(47,184,110,.7)}

/* Right */
.sb-right{display:flex;flex-direction:column;gap:14px;min-width:0}
.sb-banner{display:flex;align-items:center;gap:14px;text-align:left;padding:16px 18px;border-radius:16px;border:2px solid #0E2A4A;cursor:pointer;color:#fff;font-size:15.5px;font-weight:700;line-height:1.35;
  background:linear-gradient(180deg,#1B5F86,#154B6C);box-shadow:0 5px 0 #0B2A42,0 12px 22px rgba(16,33,61,.25);transition:transform .15s,box-shadow .15s}
.sb-banner:hover:not(:disabled){transform:translateY(-2px)}
.sb-banner:active:not(:disabled){transform:translateY(3px);box-shadow:0 2px 0 #0B2A42}
.sb-banner:disabled{cursor:default}
.sb-banner-text{flex:1}
.sb-banner-go{font-size:15px;font-weight:800;white-space:nowrap}
.sb-sx{--edge:#D9B45A;display:flex;align-items:center;gap:12px;text-align:left;width:100%;padding:6px 16px 6px 8px;border-radius:16px;border:1.5px solid var(--edge);cursor:pointer;font-family:inherit;color:#10213D;
  background:linear-gradient(180deg,#FFFDF5 0%,#FBF3DC 70%,#F3E2B0 100%);
  box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 8px 14px rgba(16,33,61,.16);transition:transform .18s ease-out,box-shadow .18s ease-out}
.sb-sx:hover{transform:translateY(-5px);box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 5px 0 var(--edge),0 6px 0 var(--edge),0 18px 26px rgba(16,33,61,.24)}
.sb-sx:active{transform:translateY(3px);box-shadow:0 1px 0 var(--edge),0 3px 8px rgba(16,33,61,.2);transition-duration:.06s}
.sb-sx:focus-visible{outline:3px solid #FFB020;outline-offset:3px}
.sb-sx-art{flex:none;width:92px;height:84px;overflow:visible}
.sb-sx-env{transition:transform .35s ease}
.sb-sx:hover .sb-sx-env{transform:translate(-3px,9px)}
.sb-sx-hot .sb-sx-badge{animation:sbBadge 1.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes sbBadge{0%,100%{transform:scale(1)}50%{transform:scale(1.14)}}
@media (prefers-reduced-motion: reduce){.sb-sx-hot .sb-sx-badge{animation:none}.sb-sx-env{transition:none}}
.sb-sx-text{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}
.sb-sx-title{font-size:15px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#10213D}
.sb-sx-sub{font-size:13px;color:#5B4A1E;font-weight:600}
.sb-sx-go{font-size:14px;font-weight:800;color:#7A5A16;white-space:nowrap}
.sb-sx-veil{position:fixed;inset:0;z-index:1000;background:rgba(10,22,40,.45);display:flex;align-items:flex-start;justify-content:center;padding:5vh 16px}
.sb-sx-panel{width:min(760px,100%);max-height:90vh;display:flex;flex-direction:column;background:#F7FAFE;border-radius:18px;border:1.5px solid #C3D3E8;box-shadow:0 8px 0 #B9C6DC,0 30px 60px rgba(10,22,40,.35);overflow:hidden}
.sb-sx-head{display:flex;align-items:center;gap:12px;padding:12px 18px 6px 10px;background:linear-gradient(180deg,#FFFDF5,#FBF3DC);border-bottom:1px solid #EAD9A8}
.sb-sx-head .sb-sx-art{width:70px;height:64px}
.sb-sx-ptitle{font-size:18px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;color:#10213D}
.sb-sx-pnote{font-size:13px;color:#5B4A1E;margin-top:2px;line-height:1.35}
.sb-sx-x{flex:none;width:34px;height:34px;border-radius:50%;border:1px solid #D3DCE8;background:#fff;cursor:pointer;font-size:15px;color:#334155}
.sb-sx-bar{display:flex;align-items:center;gap:8px;padding:10px 18px;border-bottom:1px solid #E2E8F0;flex-wrap:wrap}
.sb-sx-tab{font-family:inherit;font-size:13px;font-weight:700;padding:6px 12px;border-radius:999px;border:1px solid #D3DCE8;background:#fff;color:#334155;cursor:pointer}
.sb-sx-tab b{margin-left:4px;color:#64748B}
.sb-sx-tab.on{background:#10213D;border-color:#10213D;color:#fff}.sb-sx-tab.on b{color:#CBD5E1}
.sb-sx-msg{padding:8px 18px;font-size:13px;font-weight:600;color:#1F4F86;background:#EAF4FD}
.sb-sx-body{overflow:auto;padding:6px 18px 18px}
.sb-sx-empty{padding:30px 6px;text-align:center;color:#64748B;font-size:14px}
.sb-sx-day{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#64748B;margin:14px 0 8px}
.sb-sx-card{background:#fff;border:1px solid #D7DFEA;border-radius:14px;padding:12px 14px;margin-bottom:10px;box-shadow:0 3px 0 #D3DCE8,0 6px 12px rgba(16,33,61,.06)}
.sb-sx-card.just{border-color:#F2A8A2;box-shadow:0 3px 0 #F6C9C5,0 6px 12px rgba(16,33,61,.06)}
.sb-sx-ctop{display:flex;align-items:center;gap:8px}
.sb-sx-ctitle{font-size:15.5px;font-weight:800;color:#10213D;flex:1}
.sb-sx-chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 4px}
.sb-sx-chip{font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:#EEF2F7;color:#475569;text-transform:capitalize}
.sb-sx-chip.ai{background:#E6F1FC;color:#1F4F86;text-transform:none}
.sb-sx-idea{font-size:14px;color:#1E293B;line-height:1.45;margin:6px 0}
.sb-sx-why{font-size:13px;color:#475569;line-height:1.4;margin:4px 0}
.sb-sx-why b{color:#334155}
.sb-sx-acts{display:flex;gap:8px;margin-top:10px}
.sb-sx-keep,.sb-sx-pass{font-family:inherit;font-size:13px;font-weight:800;padding:6px 14px;border-radius:9px;cursor:pointer;border:1.5px solid}
.sb-sx-keep{background:#FFF8E1;border-color:#D9B45A;color:#7A5A16}.sb-sx-keep.on{background:#F6D77A;border-color:#B98A2C;color:#4A360B}
.sb-sx-pass{background:#fff;border-color:#D3DCE8;color:#64748B}.sb-sx-pass.on{background:#E2E8F0;color:#334155}
.sb-quincy{flex:1;border-radius:16px;padding:14px 16px;background:#fff;border:1px solid #C3D3E8;box-shadow:0 6px 0 #B9C6DC,0 14px 24px rgba(16,33,61,.16)}
.sb-q-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.sb-q-title{display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#1B3A6B}
.sb-q-badge{width:18px;height:18px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(#2C5BA0,#1B3A6B);color:#fff;font-weight:900;letter-spacing:0;font-size:10px}
.sb-q-meta{font-size:12px;color:#64748B;margin-top:2px}
.sb-q-btn{border:1.5px solid #1B3A6B;background:#fff;color:#1B3A6B;font-weight:700;font-size:12.5px;padding:5px 12px;border-radius:8px;cursor:pointer;box-shadow:0 3px 0 #B9C6DC;white-space:nowrap}
.sb-q-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #B9C6DC}
.sb-q-headline{margin-top:14px;font-size:16.5px;font-weight:800;color:#1B4F86;line-height:1.3}
.sb-q-list{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}
.sb-q-item{display:flex;align-items:flex-start;gap:6px;width:100%;text-align:left;background:none;border:none;padding:6px 8px;border-radius:8px;font-size:13.5px;line-height:1.4;color:#1F2D44;cursor:pointer;font-family:inherit}
button.sb-q-item:hover{background:#EEF4FB}
.sb-q-static{cursor:default}
.sb-q-arrow{margin-left:auto;padding-left:6px;color:#1B3A6B;font-weight:800;opacity:.6}
.sb-q-new .sb-q-item{background:#FDE2DE;color:#8E1B0E;box-shadow:inset 4px 0 0 #E53935}
.sb-q-new button.sb-q-item:hover{background:#FBD3CD}
.sb-q-tag{flex:none;margin-top:2px;font-size:10px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;background:#E53935;color:#fff;border-radius:5px;padding:2px 5px}
.sb-q-key{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:11.5px;color:#64748B}
.sb-q-swatch{width:14px;height:14px;border-radius:4px;background:#FDE2DE;box-shadow:inset 3px 0 0 #E53935}

@media (prefers-reduced-motion: reduce){.sb-tile,.sb-tile:hover{transform:none}.sb-red .sb-lamp{animation:none}}
@media (max-width:1400px){.sb-layout{grid-template-columns:250px minmax(0,1fr) 380px}.sb-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.sb-parked{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (max-width:1100px){.sb-layout{grid-template-columns:1fr}.sb-right{order:-1}.sb-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sb-parked{grid-template-columns:repeat(3,minmax(0,1fr))}}
`
