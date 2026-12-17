import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// GlassNav — Journey's desktop menu. A slim floating strip of icons that opens into a
// frosted-glass panel over the page. Groups fold open in place (no drill-down), a search box finds
// any page, badges show where something is waiting, and the panel can be pinned open.
// Desktop only: tablets and phones keep the classic drawer, and the Field App never uses this.

export const NAV_STYLE_KEY = 'journey:navStyle' // 'glass' | 'classic' | '' (default)
const PIN_KEY = 'journey:navPinned'
const NAV_EVENT = 'journey-nav-style'

// Nothing saved yet = the default for that login (glass for super admins, classic for everyone else).
const readStyle = () => { try { return localStorage.getItem(NAV_STYLE_KEY) || '' } catch { return '' } }
export function setNavStyle(v) {
  try { localStorage.setItem(NAV_STYLE_KEY, v) } catch { /* private mode */ }
  window.dispatchEvent(new Event(NAV_EVENT))
}
export function useNavStyle() {
  const [s, setS] = useState(readStyle)
  useEffect(() => {
    const on = () => setS(readStyle())
    window.addEventListener(NAV_EVENT, on)
    window.addEventListener('storage', on)
    return () => { window.removeEventListener(NAV_EVENT, on); window.removeEventListener('storage', on) }
  }, [])
  return s
}
export function useNavPinned() {
  const [p, setP] = useState(() => { try { return localStorage.getItem(PIN_KEY) === '1' } catch { return false } })
  const set = (v) => { setP(v); try { localStorage.setItem(PIN_KEY, v ? '1' : '0') } catch { /* ignore */ } }
  return [p, set]
}

// ── tree helpers ──
const holds = (n, p) => !!p && (n.path === p || n.dash === p || (n.children || []).some((c) => holds(c, p)))
function ancestorsOf(nodes, p, trail = []) {
  for (const n of nodes) {
    if (n.children) {
      if (n.dash === p) return [...trail, n.key]
      const hit = ancestorsOf(n.children, p, [...trail, n.key])
      if (hit) return hit
    } else if (n.path === p) return trail
  }
  return null
}
function flatten(nodes, visible, trail = [], out = []) {
  for (const n of nodes) {
    if (n.header || !visible(n)) continue
    if (n.children) {
      if (n.dash) out.push({ label: n.label, path: n.dash, trail })
      flatten(n.children, visible, [...trail, n.label], out)
    } else if (n.path) out.push({ label: n.label, path: n.path, trail })
  }
  return out
}
function sumBadges(n, badges) {
  if (!n.children) return badges[n.path] || 0
  return (n.dash ? badges[n.dash] || 0 : 0) + n.children.reduce((s, c) => s + sumBadges(c, badges), 0)
}

// Waiting-work counts for the badges (super admin: the Journey Platform side, from Signal Box's data).
function useBadges(isSuperAdmin) {
  const [b, setB] = useState({})
  useEffect(() => {
    if (!isSuperAdmin) return
    let live = true
    const load = async () => {
      const { data: d } = await supabase.rpc('platform_today')
      if (!live || !d) return
      const n = (x) => Number(x || 0)
      setB({
        '/sales-leads': n(d.demos_waiting),
        '/journey-followups': n(d.followups_today) + n(d.followups_overdue),
        '/journey-mail': n(d.replies_pending),
        '/subscriber-watch': n(d.watch_urgent),
        '/app-feedback': n(d.feedback_new),
        '/field-suggestions': n(d.suggestions_new),
        '/text-archive': n(d.texts_new),
      })
    }
    load()
    const t = setInterval(load, 60000)
    return () => { live = false; clearInterval(t) }
  }, [isSuperAdmin])
  return b
}

const ICO = {
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
  open: 'M9 6l6 6-6 6',
  close: 'M15 6l-6 6 6 6',
  pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
  chev: 'M6 9l6 6 6-6',
}
// Contractor icon set: everyday trade pictures (toolbox, hard hat, service van, wrench, snowflake…) so the
// icon strip reads at a glance. Looked up by section/station key, then by page path; anything not listed
// keeps the classic menu's icon.
const OWN_ICON = {
  // sections
  home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  'signal-box': 'M9 2h6a2 2 0 012 2v12a2 2 0 01-2 2H9a2 2 0 01-2-2V4a2 2 0 012-2zM12 18v4M9 22h6M12 6h.01M12 10h.01M12 14h.01',
  'train-station': 'M3 9h18v11H3zM8 9V6a1 1 0 011-1h6a1 1 0 011 1v3M3 14h18M10 13v3h4v-3',
  'journey-desk': 'M4 15v-3a8 8 0 0116 0v3M4 14h3v5H5a1 1 0 01-1-1zM20 14h-3v5h2a1 1 0 001-1zM17 19a3 3 0 01-3 2h-2',
  'inventory-central': 'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10',
  workforce: 'M3 18a9 8.5 0 0118 0M1.5 18h21v2h-21zM12 9.5V18M8.5 10.6l1 7.4M15.5 10.6l-1 7.4',
  'command-center': 'M3 11v3a1 1 0 001 1h2l7 4V6l-7 4H4a1 1 0 00-1 1zM16.5 9a4 4 0 010 6M19 7a7.5 7.5 0 010 10',
  financials: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15 9.5C14.5 8.6 13.4 8 12 8c-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.6-3-1.5M12 6.5v11',
  admin: 'M12 8a4 4 0 100 8 4 4 0 000-8zM19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 00-1.7-1L14.5 2h-5l-.4 2.6a7 7 0 00-1.7 1l-2.3-1-2 3.4L3 11a7 7 0 000 2l-2 1.5 2 3.4 2.3-1a7 7 0 001.7 1l.4 2.6h5l.4-2.6a7 7 0 001.7-1l2.3 1 2-3.4-2-1.5a7 7 0 00.1-1z',
  'journey-platform': 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  training: 'M3 5h6a3 3 0 013 3v12a2 2 0 00-2-2H3zM21 5h-6a3 3 0 00-3 3v12a2 2 0 012-2h7z',
  // Train Station
  work: 'M9 3h6v3H9zM9 4.5H6V21h12V4.5h-3M9 13.5l2 2 4-4',
  dispatch: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  maintenance: 'M7 4.5a4 4 0 100 8 4 4 0 000-8zM17 4.5a4 4 0 100 8 4 4 0 000-8zM7 8.5l1.8-1.8M17 8.5l-1.8-1.8M3.5 14h17v3h-17zM7 12.5V14M17 12.5V14M7 17v4M12 17v4M17 17v4',
  permitting: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h4',
  refrigerant: 'M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9.5 3.5L12 5l2.5-1.5M9.5 20.5L12 19l2.5 1.5',
  import: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  projects: 'M3 4h14l4 4v12H3zM7 9h7M7 13h10M7 17h6',
  // Inventory Central
  'stock-purchasing': 'M3 4h2l2.4 11h11l2-8H6.3M9 20.5a1 1 0 100-2 1 1 0 000 2zM18 20.5a1 1 0 100-2 1 1 0 000 2z',
  'insights-planning': 'M4 20v-6M10 20V6M16 20v-9M3 20h18',
  fleet: 'M1 6h13v10H1zM14 9h4l3 3.5V16h-7M5.5 19.5a2 2 0 100-4 2 2 0 000 4zM17.5 19.5a2 2 0 100-4 2 2 0 000 4z',
  supplies: 'M5 9h14l-1.5 11h-11zM4 9a8 4 0 0116 0',
  tools: 'M3 6h12a2 2 0 012 2v2a2 2 0 01-2 2H3zM17 7.5h2v3h-2zM19 9h3M6.5 12l-1 6h5.5l1-6M4.5 18h8.5v3H4.5zM11.5 12.5v2.5',
  // WorkForce
  '/team': 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20a6 6 0 0112 0M17 11a3 3 0 003-3 3 3 0 00-3-3M16 20a6 6 0 018-4',
  '/roles': 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  '/time-clock': 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v5l3 2',
  '/payroll': 'M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6M6 9h.01M18 15h.01',
  '/session-log': 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  'team-comms': 'M4 5h16v11H9l-5 4z',
  rewards: 'M3 5h18v14H3zM7 10a2 2 0 104 0 2 2 0 00-4 0M6 16a3 3 0 016 0M14 9h4M14 13h4',
  'rewards-payroll': 'M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6M6 9h.01M18 15h.01',
  'rewards-cert': 'M12 3a5 5 0 100 10 5 5 0 000-10zM9 12l-2 8 5-3 5 3-2-8',
  // Marketing Center
  '/marketing': 'M3 11v3a1 1 0 001 1h2l7 4V6l-7 4H4a1 1 0 00-1 1zM16.5 9a4 4 0 010 6',
  '/marketing/autopilot': 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  '/marketing/media': 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9a1.5 1.5 0 100-.01',
  '/marketing/queue': 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 12l3 3 5-6',
  '/marketing/reviews': 'M12 3l2.5 6 6.5.5-5 4.2 1.6 6.3L12 16l-5.6 3.5 1.6-6.3-5-4.2 6.5-.5z',
  '/marketing/sequences': 'M3 6h18v12H3zM3 7l9 6 9-6',
  // Admin
  '/settings': 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  '/journey-phone': 'M5 4h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  '/payouts': 'M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6M6 9h.01M18 15h.01',
  '/financing-central': 'M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18',
  // Journey Platform
  'jp-sales': 'M5 4h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  'jp-subscribers': 'M4 21V7l6-4 6 4v14M4 21h16M9 10h.01M9 14h.01M13 10h.01M13 14h.01',
  'jp-website': 'M3 4h18v12H3zM8 20h8M12 16v4',
  'jp-product': 'M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
}
const iconFor = (n) => OWN_ICON[n.key] || OWN_ICON[n.path]
const Svg = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
const Badge = ({ n, small }) => (n > 0 ? <span className={'gnav-badge' + (small ? ' sm' : '')}>{n > 99 ? '99+' : n}</span> : null)

export default function GlassNav({ sections, visible, activePath, pathname, profile, isSuperAdmin, icon, onSignOut, clock }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useNavPinned()
  const [q, setQ] = useState('')
  const [openKeys, setOpenKeys] = useState(() => new Set(ancestorsOf(sections, activePath) || []))
  const panelRef = useRef(null)
  const searchRef = useRef(null)
  const badges = useBadges(isSuperAdmin)
  const expanded = open || pinned

  // Follow the page: the branch you're in is always unfolded.
  useEffect(() => {
    const a = ancestorsOf(sections, activePath)
    if (a?.length) setOpenKeys((s) => new Set([...s, ...a]))
  }, [activePath, sections])
  // Unpinned: the panel closes once you've gone somewhere.
  useEffect(() => { if (!pinned) setOpen(false); setQ('') }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  // Click outside or Escape closes it; Ctrl+K opens it with the search box ready.
  useEffect(() => {
    const down = (e) => { if (open && !pinned && panelRef.current && !panelRef.current.contains(e.target)) setOpen(false) }
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setOpen(true); setTimeout(() => searchRef.current?.focus(), 30) }
      else if (e.key === 'Escape' && open && !pinned) setOpen(false)
    }
    document.addEventListener('mousedown', down)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open, pinned])

  const roots = sections.filter(visible)
  const all = useMemo(() => flatten(sections, visible), [sections]) // eslint-disable-line react-hooks/exhaustive-deps
  const hits = q.trim() ? all.filter((x) => (x.label + ' ' + x.trail.join(' ')).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40) : null

  const toggle = (k) => setOpenKeys((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const go = (p) => { navigate(p); if (!pinned) setOpen(false) }
  // A group with its own page (Marketing Center, WorkForce, Admin…) goes there and unfolds;
  // clicking it again while it's open folds it. Groups without a page just unfold.
  const openGroup = (n, isOpen) => {
    if (isOpen) { toggle(n.key); return }
    setOpenKeys((s) => new Set([...s, n.key]))
    if (n.dash && n.dash !== activePath) navigate(n.dash)
  }
  const openTo = (node) => { setOpenKeys((s) => new Set([...s, node.key])); setOpen(true) }
  const initials = (profile?.full_name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const roleLabel = isSuperAdmin ? 'Super Admin' : ({ org_admin: 'Admin', office: 'Office', tech: 'Technician' }[profile?.role] || profile?.role || '')

  function Row({ n, depth }) {
    if (n.header) return <div className="gnav-sub-h" style={{ paddingLeft: 14 + depth * 14 }}>{n.header}</div>
    if (!visible(n)) return null
    const count = sumBadges(n, badges)
    if (n.children) {
      const isOpen = openKeys.has(n.key)
      return (
        <div className="gnav-group">
          <button type="button" className={'gnav-row' + (holds(n, activePath) ? ' within' : '')} style={{ paddingLeft: 10 + depth * 14 }} onClick={() => openGroup(n, isOpen)} aria-expanded={isOpen}>
            {depth <= 1 && (iconFor(n) || n.icon) && <span className="gnav-ic">{iconFor(n) ? <Svg d={iconFor(n)} /> : icon(n.icon)}</span>}
            <span className="gnav-lbl">{n.label}</span>
            {!isOpen && <Badge n={count} small />}
            <span className={'gnav-chev' + (isOpen ? ' on' : '')}><Svg d={ICO.chev} size={15} /></span>
          </button>
          {isOpen && (
            <div className="gnav-kids">
              {n.dash && !n.children.some((c) => c.path === n.dash) && (
                <Link to={n.dash} onClick={() => !pinned && setOpen(false)} className={'gnav-row gnav-leaf' + (activePath === n.dash ? ' active' : '')} style={{ paddingLeft: 24 + depth * 14 }}>
                  <span className="gnav-dot" /><span className="gnav-lbl">Overview</span>
                </Link>
              )}
              {n.children.map((c, i) => <Row key={c.key || c.path || 'h' + i} n={c} depth={depth + 1} />)}
            </div>
          )}
        </div>
      )
    }
    return (
      <Link to={n.path} onClick={() => !pinned && setOpen(false)} className={'gnav-row gnav-leaf' + (activePath === n.path ? ' active' : '') + (n.highlight ? ' hl' : '')} style={{ paddingLeft: depth === 0 ? 10 : 24 + (depth - 1) * 14 }}>
        {depth <= 1 && (iconFor(n) || n.icon) ? <span className="gnav-ic">{iconFor(n) ? <Svg d={iconFor(n)} /> : icon(n.icon)}</span> : <span className="gnav-dot" />}
        <span className="gnav-lbl">{n.label}</span>
        <Badge n={count} small />
      </Link>
    )
  }

  if (!expanded) {
    return (
      <nav className="gnav-strip" aria-label="Main navigation">
        <button type="button" className="gnav-ib gnav-brand" onClick={() => setOpen(true)} data-tip="Open menu" aria-label="Open menu">
          <img src="/brand/journey-icon.png" alt="" /><span className="gnav-expand"><Svg d={ICO.open} size={12} /></span>
        </button>
        <button type="button" className="gnav-ib" onClick={() => { setOpen(true); setTimeout(() => searchRef.current?.focus(), 30) }} data-tip="Search  (Ctrl K)" aria-label="Search"><Svg d={ICO.search} size={19} /></button>
        <div className="gnav-sep" />
        <Link to="/home" className={'gnav-ib' + (pathname === '/home' || pathname === '/' ? ' active' : '')} data-tip="Home" aria-label="Home"><Svg d={OWN_ICON.home} size={19} /></Link>
        {roots.map((n) => {
          const count = sumBadges(n, badges)
          const ic = iconFor(n) ? <Svg d={iconFor(n)} size={19} /> : icon(n.icon)
          const cls = 'gnav-ib' + (holds(n, activePath) ? ' active' : '') + (n.highlight ? ' hl' : '')
          return n.children
            ? <button key={n.key} type="button" className={cls} onClick={() => { openTo(n); if (n.dash && n.dash !== activePath) navigate(n.dash) }} data-tip={n.label} aria-label={n.label}>{ic}<Badge n={count} /></button>
            : <Link key={n.key || n.path} to={n.path} className={cls} data-tip={n.label} aria-label={n.label}>{ic}<Badge n={count} /></Link>
        })}
        <div className="gnav-fill" />
        <button type="button" className="gnav-ib" onClick={() => window.location.reload(true)} data-tip="Refresh" aria-label="Refresh">{icon('refresh')}</button>
        <button type="button" className="gnav-ib gnav-me" onClick={() => setOpen(true)} data-tip={profile?.full_name || 'Me'} aria-label="Open menu">{initials}</button>
      </nav>
    )
  }

  return (
    <nav ref={panelRef} className={'gnav-panel' + (pinned ? ' pinned' : '')} aria-label="Main navigation">
      <div className="gnav-head">
        <img src="/brand/journey-icon.png" alt="" className="gnav-logo" />
        <div className="gnav-title"><b>Journey <span>HVAC</span></b><i>From Surviving to Thriving</i></div>
        <button type="button" className={'gnav-hb' + (pinned ? ' on' : '')} onClick={() => setPinned(!pinned)} title={pinned ? 'Unpin: let the menu tuck away' : 'Pin the menu open'} aria-pressed={pinned}><Svg d={ICO.pin} size={15} /></button>
        <button type="button" className="gnav-hb" onClick={() => { setPinned(false); setOpen(false) }} title="Collapse the menu" aria-label="Collapse the menu"><Svg d={ICO.close} size={15} /></button>
      </div>
      <label className="gnav-search">
        <Svg d={ICO.search} size={16} />
        <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Journey…" aria-label="Search pages"
          onKeyDown={(e) => { if (e.key === 'Enter' && hits?.[0]) go(hits[0].path) }} />
        <kbd>Ctrl K</kbd>
      </label>

      <div className="gnav-body">
        {hits ? (
          <>
            {hits.length === 0 && <div className="gnav-none">No page matches “{q}”.</div>}
            {hits.map((h) => (
              <button key={h.path + h.trail.join()} type="button" className={'gnav-row gnav-hit' + (activePath === h.path ? ' active' : '')} onClick={() => go(h.path)}>
                <span className="gnav-lbl">{h.label}{h.trail.length > 0 && <small>{h.trail.join(' › ')}</small>}</span>
                <Badge n={badges[h.path] || 0} small />
              </button>
            ))}
            <Link to={`/features?q=${encodeURIComponent(q)}`} className="gnav-row gnav-more" onClick={() => !pinned && setOpen(false)}>Search every feature for “{q}” →</Link>
          </>
        ) : (
          <>
            <Link to="/home" onClick={() => !pinned && setOpen(false)} className={'gnav-row gnav-leaf' + (pathname === '/home' || pathname === '/' ? ' active' : '')} style={{ paddingLeft: 10 }}>
              <span className="gnav-ic"><Svg d={OWN_ICON.home} /></span><span className="gnav-lbl">Home</span>
            </Link>
            {roots.map((n) => <Row key={n.key || n.path} n={n} depth={0} />)}
          </>
        )}
      </div>

      <div className="gnav-foot">
        {clock}
        <div className="gnav-me-card">
          <span className="gnav-avatar">{initials}</span>
          <span className="gnav-who"><b>{profile?.full_name || 'Signed in'}</b><i>{roleLabel}</i></span>
        </div>
        <div className="gnav-actions">
          {(isSuperAdmin || profile?.role === 'org_admin') && <Link to="/tech" className="gnav-act">{icon('fieldapp')}Field App</Link>}
          <button type="button" className="gnav-act" onClick={() => window.location.reload(true)}>{icon('refresh')}Refresh</button>
          <button type="button" className="gnav-act" onClick={onSignOut}>{icon('signout')}Sign out</button>
        </div>
        <button type="button" className="gnav-classic" onClick={() => setNavStyle('classic')}>Switch back to the classic menu</button>
      </div>
    </nav>
  )
}
