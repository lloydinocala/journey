// ProspectVisits — "Who visited from your emails" on the Prospecting page (super admins only).
// Every prospecting email links to journey-hvac.com with that company's own code (?src=p1a2b3c4), so a visit
// can be matched to the company that was emailed. Inbox security scanners open links by themselves; those
// 1-page, under-3-second visits are counted separately and never as a person.
import { useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'

const fmt = (n) => (n ?? 0).toLocaleString()
const when = (ts) => (ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—')
const mins = (s) => { s = Number(s) || 0; if (s < 60) return `${s}s`; const m = Math.floor(s / 60); return `${m}m ${s % 60}s` }
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 11.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.02em', borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap' }
const td = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid var(--line-2)', verticalAlign: 'top' }
const chip = (bg, color) => ({ display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11.5, fontWeight: 600, background: bg, color, marginRight: 4, marginBottom: 3, whiteSpace: 'nowrap' })
const PAGE = { '/': 'Home', '/watch': 'Videos', '/why': 'Why Journey', '/features': 'Features', '/book': 'Booking', '/start': 'Start', '/demo': 'Demo', '/signup': 'Sign-up' }

function did(r) {
  const out = []
  if (r.signed) out.push(['Signed up', 'var(--green-soft)', 'var(--green)'])
  if (r.booked) out.push(['Booked a demo', 'var(--green-soft)', 'var(--green)'])
  if (r.saw_signup && !r.signed) out.push(['Opened sign-up', 'var(--amber-soft)', 'var(--amber)'])
  if (r.saw_book && !r.booked) out.push(['Looked at booking', 'var(--amber-soft)', 'var(--amber)'])
  if (r.video) out.push(['Watched a video', '#e8f0fb', '#1d4f8f'])
  if (r.visits > 1) out.push([`Came back (${r.visits} visits)`, '#e8f0fb', '#1d4f8f'])
  return out
}

export default function ProspectVisits() {
  const [days, setDays] = useState(30)
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [showScanners, setShowScanners] = useState(false)

  useEffect(() => {
    let live = true
    setD(null); setErr('')
    supabase.rpc('marketing_prospect_site_visits', { p_days: days }).then(({ data, error }) => {
      if (!live) return
      if (error) setErr(error.message); else setD(data)
    })
    return () => { live = false }
  }, [days])

  const rows = d?.rows || []
  const people = rows.filter((r) => r.visits > 0)
  const scanners = rows.filter((r) => !(r.visits > 0))
  const rate = d?.emailed ? Math.round((100 * (d.visited || 0)) / d.emailed) : null

  return (
    <div className="card mb16" id="email-visits">
      <div className="card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3>Who visited from your emails</h3>
        <span className="sub">Each email's website link carries that company's own code, so a visit shows who came and what they looked at.</span>
        <div className="spacer" />
        {[7, 30, 90].map((n) => (
          <button key={n} className={'btn' + (days === n ? ' approve' : ' ghost')} style={{ padding: '4px 12px' }} onClick={() => setDays(n)}>{n} days</button>
        ))}
      </div>
      <div className="card-body">
        {err && <div style={{ color: 'var(--red, #b42318)' }}>{err}</div>}
        {!d && !err && <div className="muted">Loading…</div>}
        {d && (
          <>
            <div style={{ fontSize: 15, marginBottom: 12 }}>
              <b>{fmt(d.emailed)}</b> companies emailed · <b>{fmt(d.visited)}</b> visited the website{rate != null && d.emailed > 0 ? ` (${rate}%)` : ''}
              {' '}· <b>{fmt(d.booked)}</b> booked a demo · <b>{fmt(d.signed)}</b> signed up
            </div>
            {!people.length && (
              <div className="muted">No visits from your emails yet. They show up here as soon as someone clicks the link.</div>
            )}
            {!!people.length && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr><th style={th}>Company</th><th style={th}>What they did</th><th style={th}>Pages</th><th style={th}>Time on site</th><th style={th}>Last visit</th></tr>
                  </thead>
                  <tbody>
                    {people.map((r) => (
                      <tr key={r.target_id}>
                        <td style={td}><b>{r.company}</b><div className="muted" style={{ fontSize: 12 }}>{[r.city && r.city.charAt(0) + r.city.slice(1).toLowerCase(), r.county && `${r.county} County`].filter(Boolean).join(' · ')}{r.place ? ` · visited from ${r.place}` : ''}</div></td>
                        <td style={td}>{did(r).length ? did(r).map(([l, bg, c]) => <span key={l} style={chip(bg, c)}>{l}</span>) : <span className="muted">Looked around</span>}</td>
                        <td style={td}>{(r.pages || []).map((p) => PAGE[p] || p).join(', ') || '—'}</td>
                        <td style={td}>{mins(r.secs)}</td>
                        <td style={td}>{when(r.last_visit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {!!scanners.length && (
              <div style={{ marginTop: 12, fontSize: 13 }} className="muted">
                {fmt(scanners.length)} {scanners.length === 1 ? "company's" : "companies'"} inbox security scanner opened the link automatically (not counted as a visit).{' '}
                <button className="btn ghost" style={{ padding: '2px 10px', fontSize: 12 }} onClick={() => setShowScanners(!showScanners)}>{showScanners ? 'Hide' : 'Show'}</button>
                {showScanners && <div style={{ marginTop: 6 }}>{scanners.map((r) => r.company).join(' · ')}</div>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
