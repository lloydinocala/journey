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
