import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// Signal Box — the Journey Platform's one-page daily command view (super admins only).
// On a railway, the signal box is where the signalman watches every line and throws the
// levers. Here every tile is a line of the business: its lamp shows red (act now),
// amber (waiting on you), green (all clear) or blue (just information), and clicking a
// tile goes straight to the page where that work is done. Counts come from one
// server call, platform_today(), plus the unread-mail counter; it refreshes every minute.

const LAMP = {
  red: { c: '#FF4D3D', glow: 'rgba(255,77,61,.65)', face: '#FFF1EE', edge: '#E7B3AA', ink: '#9F2B1C' },
  amber: { c: '#FFB020', glow: 'rgba(255,176,32,.6)', face: '#FFF7E6', edge: '#E9CF96', ink: '#8A5A00' },
  green: { c: '#2FD27A', glow: 'rgba(47,210,122,.55)', face: '#EEFAF3', edge: '#AFDDC2', ink: '#1E6B43' },
  blue: { c: '#4DA3FF', glow: 'rgba(77,163,255,.55)', face: '#EEF5FF', edge: '#B3CDEB', ink: '#1F4F86' },
}

const n = (x) => Number(x || 0)
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`
// Quincy rewrites on the hour from 7 AM through 11 PM Eastern.
function nextRewrite() {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/New_York' }))
  if (h >= 23 || h < 7) return 'next at 7 AM'
  const n = h + 1
  return `next at ${n === 12 ? '12 PM' : n > 12 ? `${n - 12} PM` : `${n} AM`}`
}
const timeET = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })

function buildGroups(d, mailUnread) {
  const fuDue = n(d.followups_today) + n(d.followups_overdue)
  const todayCount = n(d.appts_today) + n(d.callbacks_today)
  const gaps = d.setup_gaps || []
  return [
    {
      title: 'Sales & scheduling',
      tiles: [
        { key: 'demos', label: 'Demo requests waiting', count: n(d.demos_waiting), to: '/sales-leads',
          tone: n(d.demos_waiting) ? 'red' : 'green',
          sub: n(d.demos_waiting) ? 'Not contacted yet' : `${plural(n(d.demos_open), 'lead', 'leads')} in the pipeline` },
        { key: 'today', label: "Today's demos & callbacks", count: todayCount, to: '/journey-calendar',
          tone: todayCount ? 'amber' : 'green', sub: `${plural(n(d.appts_week), 'booking', 'bookings')} this week` },
        { key: 'followups', label: 'Follow-ups due', count: fuDue, to: '/journey-followups',
          tone: n(d.followups_overdue) ? 'red' : fuDue ? 'amber' : 'green',
          sub: n(d.followups_overdue) ? `${n(d.followups_overdue)} overdue` : `${plural(n(d.followups_open), 'open follow-up', 'open follow-ups')}` },
        { key: 'replies', label: 'Email replies to approve', count: n(d.replies_pending), to: '/journey-mail',
          tone: n(d.replies_important) ? 'red' : n(d.replies_pending) ? 'amber' : 'green',
          sub: n(d.replies_important) ? `${n(d.replies_important)} marked important` : "Quincy's drafted replies" },
        { key: 'mail', label: 'Unread mail', count: mailUnread, to: '/mail',
          tone: mailUnread ? 'amber' : 'green', sub: 'Journey inboxes' },
        { key: 'texts', label: 'New texts', count: n(d.texts_new), to: '/text-archive',
          tone: n(d.texts_new) ? 'amber' : 'green', sub: 'To the Journey number' },
        { key: 'calls', label: 'Calls to return', count: n(d.callbacks_calls), to: '/call-log',
          tone: n(d.callbacks_calls) ? 'red' : 'green', sub: 'Marked "needs callback"' },
      ],
    },
    {
      title: 'Subscribers',
      tiles: [
        { key: 'watch', label: 'Subscriber Watch alerts', count: n(d.watch_open), to: '/subscriber-watch',
          tone: n(d.watch_urgent) ? 'red' : n(d.watch_open) ? 'amber' : 'green',
          sub: n(d.watch_urgent) ? `${n(d.watch_urgent)} need a look` : 'Open alerts' },
        { key: 'gaps', label: 'Setup not finished', count: gaps.length, to: '/organizations',
          tone: gaps.length ? 'amber' : 'green',
          sub: gaps.length ? gaps.slice(0, 2).map((g) => `${g.name}: ${[g.no_stripe && 'Stripe', g.no_texting && 'texting', g.no_email && 'email'].filter(Boolean).join(', ')}`).join(' · ') : 'Stripe, texting and email all set' },
        { key: 'billing', label: 'Billing issues', count: n(d.subs_past_due) + n(d.trials_ending), to: '/entitlements',
          tone: n(d.subs_past_due) ? 'red' : n(d.trials_ending) ? 'amber' : 'green',
          sub: n(d.subs_past_due) ? `${n(d.subs_past_due)} past due` : n(d.trials_ending) ? `${plural(n(d.trials_ending), 'trial ends', 'trials end')} this week` : 'Nothing past due' },
        { key: 'onboarding', label: 'Onboarding in progress', count: n(d.onboarding), to: '/team-desk',
          tone: n(d.onboarding) ? 'amber' : 'blue', sub: 'Signed up, not live yet' },
        { key: 'subs', label: 'Active subscribers', count: n(d.subs_active), to: '/organizations',
          tone: 'blue', sub: `${plural(n(d.signups_7d), 'sign-up', 'sign-ups')} in the last 7 days` },
      ],
    },
    {
      title: 'Product & website',
      tiles: [
        { key: 'feedback', label: 'New app feedback', count: n(d.feedback_new), to: '/app-feedback',
          tone: n(d.feedback_new) ? 'amber' : 'green', sub: 'From homeowners' },
        { key: 'suggestions', label: 'Field app suggestions', count: n(d.suggestions_new), to: '/field-suggestions',
          tone: n(d.suggestions_new) ? 'amber' : 'green', sub: 'Waiting for a decision' },
        { key: 'requests', label: 'Feature requests', count: n(d.feature_requests_new), to: '/entitlements',
          tone: n(d.feature_requests_new) ? 'amber' : 'green', sub: 'From subscribers' },
        { key: 'web', label: 'Website visitors today', count: n(d.visitors_today), to: '/website-visitors',
          tone: 'blue', sub: `${n(d.visitors_7d)} this week · ${plural(n(d.bookings_7d), 'booking', 'bookings')} · ${plural(n(d.web_calls_7d), 'web call', 'web calls')}` },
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
    ref.current.style.setProperty('--rx', `${(-y * 14).toFixed(2)}deg`)
    ref.current.style.setProperty('--ry', `${(x * 16).toFixed(2)}deg`)
    ref.current.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    ref.current.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  const leave = () => { if (!ref.current) return; ['--rx', '--ry'].forEach((p) => ref.current.style.setProperty(p, '0deg')) }
  return (
    <button ref={ref} type="button" className={`sb-tile sb-${t.tone}`} onMouseMove={move} onMouseLeave={leave} onClick={() => onGo(t.to)}
      style={{ '--face': L.face, '--edge': L.edge, '--lamp': L.c, '--glow': L.glow, '--ink': L.ink }}
      aria-label={`${t.label}: ${t.count}. Open.`}>
      <span className="sb-shine" />
      <span className="sb-top">
        <span className="sb-lamp" />
        <span className="sb-label">{t.label}</span>
      </span>
      <span className="sb-count">{t.tone === 'green' && t.count === 0 ? '✓' : t.count}</span>
      <span className="sb-sub">{t.tone === 'green' && t.count === 0 ? (t.sub || 'All clear') : t.sub}</span>
      <span className="sb-go">Open →</span>
    </button>
  )
}

export default function SignalBox({ profile }) {
  const nav = useNavigate()
  const [d, setD] = useState(null)
  const [mail, setMail] = useState(0)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [brief, setBrief] = useState(null)
  const [rewriting, setRewriting] = useState(false)
  const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const first = (profile?.full_name || '').trim().split(' ')[0] || 'there'

  const load = useCallback(async () => {
    setBusy(true)
    const [{ data, error }, m, b] = await Promise.all([
      supabase.rpc('platform_today'),
      supabase.rpc('mail_unread_counts'),
      supabase.from('signal_box_briefs').select('id, created_at, headline, items').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (b?.data) setBrief(b.data)
    if (error) setErr(error.message); else { setErr(''); setD(data) }
    setMail((m?.data || []).reduce((s, b) => s + Number(b.unread || 0), 0))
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
  const agenda = d?.agenda || []

  return (
    <div className="sb-root">
      <style>{CSS}</style>
      <div className="sb-floor" aria-hidden="true" />
      <div className="sb-wrap">
        <header className="sb-head">
          <div>
            <div className="sb-kicker"><span className="sb-mark" />SIGNAL BOX · JOURNEY PLATFORM</div>
            <h1 className="sb-h1">Hi {first}.</h1>
            <div className="sb-stamp">{d ? `Updated ${timeET(d.as_of)}` : 'Checking every line…'}{busy && d ? ' · refreshing' : ''}</div>
          </div>
          <button type="button" className="sb-refresh" onClick={load} disabled={busy}>{busy ? 'Refreshing…' : '↻ Refresh'}</button>
        </header>

        {err && <div className="sb-err">Couldn't load the board: {err}</div>}

        {d && (
          <button type="button" className={`sb-banner ${reds.length ? 'sb-b-red' : ambers.length ? 'sb-b-amber' : 'sb-b-green'}`}
            onClick={() => firstUp && nav(firstUp.to)} disabled={!firstUp}>
            <span className="sb-banner-lamps"><i className={reds.length ? 'on r' : ''} /><i className={!reds.length && ambers.length ? 'on a' : ''} /><i className={!reds.length && !ambers.length ? 'on g' : ''} /></span>
            <span className="sb-banner-text">
              {reds.length ? `${plural(reds.length, 'line is', 'lines are')} at red${ambers.length ? `, ${ambers.length} at amber` : ''}. Start with ${firstUp.label.toLowerCase()}.`
                : ambers.length ? `${plural(ambers.length, 'line is', 'lines are')} at amber. Next up: ${firstUp.label.toLowerCase()}.`
                  : 'All lines are green. Nothing is waiting on you.'}
            </span>
            {firstUp && <span className="sb-banner-go">Go →</span>}
          </button>
        )}

        {d && (
          <section className="sb-quincy">
            <div className="sb-q-head">
              <div className="sb-q-title"><span className="sb-q-badge">Q</span>Quincy's briefing</div>
              <div className="sb-q-meta">
                {brief ? `Rewritten ${timeET(brief.created_at)} · ${nextRewrite(brief.created_at)}` : 'First briefing comes at the top of the next hour (7 AM to 11 PM).'}
                <button type="button" className="sb-q-btn" onClick={rewriteNow} disabled={rewriting}>{rewriting ? 'Quincy is writing…' : 'Rewrite now'}</button>
              </div>
            </div>
            {brief && (
              <>
                {brief.headline && <div className="sb-q-headline">{brief.headline}</div>}
                <ul className="sb-q-list">
                  {(brief.items || []).map((it, i) => (
                    <li key={i} className={it.changed ? 'sb-q-new' : ''}>
                      {it.link
                        ? <button type="button" className="sb-q-item" onClick={() => nav(it.link)}>{it.changed && <span className="sb-q-tag">New</span>}{it.text}<span className="sb-q-arrow">→</span></button>
                        : <span className="sb-q-item sb-q-static">{it.changed && <span className="sb-q-tag">New</span>}{it.text}</span>}
                    </li>
                  ))}
                </ul>
                {(brief.items || []).some((x) => x.changed) && <div className="sb-q-key"><span className="sb-q-swatch" /> Red = new or changed since Quincy's last briefing. Clears at the next rewrite.</div>}
              </>
            )}
          </section>
        )}

        {d && (
          <button type="button" className="sb-agenda" onClick={() => nav('/journey-calendar')}>
            <div className="sb-agenda-title">Today's line</div>
            {agenda.length ? (
              <div className="sb-track">
                {agenda.map((a) => (
                  <div key={a.kind + a.id} className="sb-stop">
                    <span className="sb-stop-dot" />
                    <span className="sb-stop-time">{timeET(a.starts_at)}</span>
                    <span className="sb-stop-what">{a.kind === 'callback' ? 'Callback' : (a.type ? a.type.charAt(0).toUpperCase() + a.type.slice(1) : 'Appointment')}</span>
                    <span className="sb-stop-who">{[a.name, a.company].filter(Boolean).join(' · ')}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sb-empty">Nothing on the calendar today.{d.next_appt ? ` Next: ${new Date(d.next_appt.starts_at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })}${d.next_appt.name ? ` · ${d.next_appt.name}` : ''}` : ''}</div>
            )}
            <span className="sb-agenda-go">Open Journey Calendar →</span>
          </button>
        )}

        {!d && !err && <div className="sb-loading">Lighting the signals…</div>}

        {groups.map((g) => (
          <section key={g.title} className="sb-group">
            <h2 className="sb-h2">{g.title}</h2>
            <div className="sb-grid">
              {g.tiles.map((t) => <Tile key={t.key} t={t} onGo={nav} reduce={reduce} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

const CSS = `
.sb-root{position:relative;min-height:100%;font-family:inherit;padding:26px 26px 80px;background:#DCEAF7;color:#0F1D33;overflow:hidden}
.sb-floor{position:absolute;left:-20%;right:-20%;bottom:-140px;height:520px;pointer-events:none;
  background-image:linear-gradient(rgba(27,58,107,.10) 1px,transparent 1px),linear-gradient(90deg,rgba(27,58,107,.10) 1px,transparent 1px);
  background-size:56px 56px;transform:perspective(700px) rotateX(64deg);transform-origin:center top;mask-image:linear-gradient(to bottom,transparent,#000 40%)}
.sb-wrap{position:relative;max-width:1180px;margin:0 auto}
.sb-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}
.sb-kicker{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:800;letter-spacing:.14em;color:#B8720A}
.sb-mark{width:10px;height:10px;border-radius:50%;background:#2FD27A;box-shadow:0 0 10px 2px rgba(47,210,122,.7)}
.sb-h1{font-family:inherit;margin:6px 0 2px;font-size:32px;font-weight:800;letter-spacing:-.6px;color:#10213D;text-shadow:0 2px 0 #fff,0 6px 14px rgba(27,58,107,.18)}
.sb-stamp{font-size:13px;color:#475569}
.sb-refresh{border:1px solid rgba(255,255,255,.18);background:linear-gradient(#2A4673,#1C3256);color:#fff;font-weight:700;font-size:13.5px;padding:9px 16px;border-radius:10px;cursor:pointer;box-shadow:0 4px 0 #0E1C33,0 8px 16px rgba(0,0,0,.3);transition:transform .12s,box-shadow .12s}
.sb-refresh:active{transform:translateY(3px);box-shadow:0 1px 0 #0E1C33,0 3px 8px rgba(0,0,0,.3)}
.sb-err{margin-top:14px;background:#FBECE8;color:#9F2B1C;border:1px solid #E7B3AA;padding:10px 14px;border-radius:10px}
.sb-loading{margin-top:40px;text-align:center;color:#475569;font-size:15px}
.sb-banner{width:100%;margin-top:18px;display:flex;align-items:center;gap:14px;text-align:left;padding:14px 18px;border-radius:14px;border:1px solid rgba(255,255,255,.12);cursor:pointer;color:#fff;font-size:15.5px;font-weight:700;
  background:linear-gradient(180deg,#1E3A66,#132A4D);box-shadow:0 6px 0 #0B1A31,0 14px 26px rgba(16,33,61,.28);transition:transform .15s,box-shadow .15s}
.sb-banner:hover:not(:disabled){transform:translateY(-2px)}
.sb-banner:active:not(:disabled){transform:translateY(4px);box-shadow:0 2px 0 #0B1A31,0 6px 12px rgba(16,33,61,.25)}
.sb-banner:disabled{cursor:default}
.sb-b-red{border-color:rgba(255,77,61,.45)}.sb-b-amber{border-color:rgba(255,176,32,.45)}.sb-b-green{border-color:rgba(47,210,122,.4)}
.sb-banner-lamps{display:flex;flex-direction:column;gap:4px;padding:6px 5px;background:#070D18;border-radius:8px;border:1px solid #23314A}
.sb-banner-lamps i{width:11px;height:11px;border-radius:50%;background:#1E2A3E;display:block}
.sb-banner-lamps i.on.r{background:#FF4D3D;box-shadow:0 0 10px 2px rgba(255,77,61,.8)}
.sb-banner-lamps i.on.a{background:#FFB020;box-shadow:0 0 10px 2px rgba(255,176,32,.8)}
.sb-banner-lamps i.on.g{background:#2FD27A;box-shadow:0 0 10px 2px rgba(47,210,122,.8)}
.sb-banner-text{flex:1}
.sb-banner-go{font-size:13.5px;color:#FFD27A;white-space:nowrap}
.sb-agenda{width:100%;margin-top:18px;text-align:left;cursor:pointer;border-radius:16px;padding:16px 18px 14px;color:#0F1D33;border:none;
  background:linear-gradient(180deg,#FFFFFF,#EEF3FB);box-shadow:0 7px 0 #B9C6DC,0 9px 0 #8FA0BD,0 18px 30px rgba(16,33,61,.22);transition:transform .15s,box-shadow .15s}
.sb-agenda:hover{transform:translateY(-3px)}
.sb-agenda:active{transform:translateY(5px);box-shadow:0 2px 0 #B9C6DC,0 3px 0 #8FA0BD,0 8px 16px rgba(0,0,0,.35)}
.sb-agenda-title{font-size:12px;font-weight:800;letter-spacing:.12em;color:#1B3A6B;text-transform:uppercase;margin-bottom:10px}
.sb-track{position:relative;display:flex;gap:14px;overflow-x:auto;padding:4px 2px 8px}
.sb-track:before{content:'';position:absolute;left:0;right:0;top:13px;height:4px;border-radius:2px;background:repeating-linear-gradient(90deg,#1B3A6B 0 14px,#C9D4E6 14px 22px)}
.sb-stop{position:relative;min-width:180px;display:flex;flex-direction:column;gap:2px;padding-top:34px}
.sb-stop-dot{position:absolute;top:6px;left:0;width:18px;height:18px;border-radius:50%;background:#FFB020;border:3px solid #fff;box-shadow:0 0 0 2px #1B3A6B,0 0 12px rgba(255,176,32,.7)}
.sb-stop-time{font-weight:800;font-size:16px;color:#1B3A6B}
.sb-stop-what{font-size:12.5px;font-weight:700;color:#8A5A00;text-transform:uppercase;letter-spacing:.04em}
.sb-stop-who{font-size:13.5px;color:#334155}
.sb-empty{font-size:14.5px;color:#475569}
.sb-agenda-go{display:block;margin-top:8px;font-size:12.5px;font-weight:700;color:#1B3A6B}
.sb-group{margin-top:30px}
.sb-h2{font-family:inherit;margin:0 0 14px;font-size:13px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#1B3A6B}
.sb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px;perspective:1100px}
.sb-tile{--rx:0deg;--ry:0deg;--gx:50%;--gy:0%;position:relative;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:4px;min-height:150px;padding:16px 16px 14px;border-radius:16px;cursor:pointer;
  border:1px solid var(--edge);color:var(--ink);background:linear-gradient(180deg,#fff 0%,var(--face) 100%);
  transform-style:preserve-3d;transform:rotateX(var(--rx)) rotateY(var(--ry)) translateZ(0);
  box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 5px 0 var(--edge),0 6px 0 var(--edge),0 8px 0 rgba(16,33,61,.12),0 18px 28px rgba(16,33,61,.22);
  transition:transform .18s ease-out,box-shadow .18s ease-out}
.sb-tile:hover{transform:rotateX(var(--rx)) rotateY(var(--ry)) translateY(-6px) translateZ(20px);
  box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 3px 0 var(--edge),0 4px 0 var(--edge),0 5px 0 var(--edge),0 6px 0 var(--edge),0 7px 0 var(--edge),0 8px 0 var(--edge),0 12px 0 rgba(16,33,61,.10),0 30px 40px rgba(16,33,61,.28)}
.sb-tile:active{transform:rotateX(var(--rx)) rotateY(var(--ry)) translateY(5px);box-shadow:0 1px 0 var(--edge),0 2px 0 var(--edge),0 4px 10px rgba(16,33,61,.25);transition-duration:.06s}
.sb-tile:focus-visible{outline:3px solid #FFB020;outline-offset:4px}
.sb-shine{position:absolute;inset:0;border-radius:16px;pointer-events:none;background:radial-gradient(240px 160px at var(--gx) var(--gy),rgba(255,255,255,.75),transparent 60%);opacity:0;transition:opacity .2s}
.sb-tile:hover .sb-shine{opacity:.55}
.sb-top{display:flex;align-items:center;gap:10px;}
.sb-lamp{flex:none;width:16px;height:16px;border-radius:50%;background:var(--lamp);border:2px solid #0B1424;box-shadow:0 0 0 3px #1B2A44,0 0 14px 3px var(--glow)}
.sb-red .sb-lamp{animation:sbPulse 1.6s ease-in-out infinite}
@keyframes sbPulse{0%,100%{box-shadow:0 0 0 3px #1B2A44,0 0 8px 1px var(--glow)}50%{box-shadow:0 0 0 3px #1B2A44,0 0 20px 6px var(--glow)}}
.sb-label{font-size:14px;font-weight:800;color:#0F1D33;line-height:1.2}
.sb-count{font-size:44px;font-weight:900;line-height:1;margin-top:8px;color:var(--ink);text-shadow:0 2px 0 rgba(255,255,255,.9),0 6px 12px rgba(0,0,0,.12)}
.sb-sub{font-size:12.5px;color:#475569;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.sb-go{margin-top:auto;padding-top:6px;font-size:12px;font-weight:800;color:var(--ink);opacity:.8}
.sb-quincy{margin-top:18px;border-radius:16px;padding:16px 18px 14px;background:linear-gradient(180deg,#FFFFFF,#F4F8FD);border:1px solid #C3D3E8;box-shadow:0 6px 0 #B9C6DC,0 8px 0 #9DAECB,0 16px 28px rgba(16,33,61,.18)}
.sb-q-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.sb-q-title{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#1B3A6B}
.sb-q-badge{width:26px;height:26px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:linear-gradient(#2C5BA0,#1B3A6B);color:#fff;font-weight:900;letter-spacing:0;font-size:13px;box-shadow:0 3px 0 #0E2244}
.sb-q-meta{display:flex;align-items:center;gap:12px;font-size:12.5px;color:#64748B}
.sb-q-btn{border:1px solid #B9C6DC;background:#fff;color:#1B3A6B;font-weight:700;font-size:12.5px;padding:6px 12px;border-radius:8px;cursor:pointer;box-shadow:0 3px 0 #B9C6DC}
.sb-q-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #B9C6DC}
.sb-q-headline{margin-top:10px;font-size:18px;font-weight:800;color:#10213D}
.sb-q-list{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.sb-q-item{display:flex;align-items:flex-start;gap:8px;width:100%;text-align:left;background:none;border:none;padding:7px 10px;border-radius:9px;font-size:14.5px;line-height:1.45;color:#1F2D44;cursor:pointer}
button.sb-q-item:hover{background:#EEF4FB}
.sb-q-static{cursor:default}
.sb-q-arrow{margin-left:auto;padding-left:8px;color:#1B3A6B;font-weight:800;opacity:.55}
.sb-q-new .sb-q-item{background:#FDE2DE;color:#8E1B0E;box-shadow:inset 4px 0 0 #E53935}
.sb-q-new button.sb-q-item:hover{background:#FBD3CD}
.sb-q-tag{flex:none;margin-top:2px;font-size:10.5px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;background:#E53935;color:#fff;border-radius:5px;padding:2px 6px}
.sb-q-key{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px;color:#64748B}
.sb-q-swatch{width:14px;height:14px;border-radius:4px;background:#FDE2DE;box-shadow:inset 3px 0 0 #E53935}
@media (prefers-reduced-motion: reduce){.sb-tile,.sb-tile:hover{transform:none}.sb-red .sb-lamp{animation:none}}
@media (max-width:640px){.sb-root{padding:18px 14px 60px}.sb-h1{font-size:26px}.sb-grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:16px}.sb-count{font-size:36px}}
`
