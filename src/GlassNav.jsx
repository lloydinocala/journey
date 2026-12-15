import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// GlassNav — the new desktop menu (preview). A slim floating strip of icons that opens into a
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
// Sections that share an icon in the classic menu get their own here, so the icon strip is easy to tell apart.
const OWN_ICON = {
  'signal-box': 'M9 2h6a2 2 0 012 2v12a2 2 0 01-2 2H9a2 2 0 01-2-2V4a2 2 0 012-2zM12 18v4M9 22h6M12 6h.01M12 10h.01M12 14h.01',
  'journey-platform': 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
}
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
          <button type="button" className={'gnav-row' + (holds(n, activePath) ? ' within' : '')} style={{ paddingLeft: 10 + depth * 14 }} onClick={() => toggle(n.key)} aria-expanded={isOpen}>
            {depth === 0 && <span className="gnav-ic">{OWN_ICON[n.key] ? <Svg d={OWN_ICON[n.key]} /> : icon(n.icon)}</span>}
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
        {depth === 0 ? <span className="gnav-ic">{OWN_ICON[n.key] ? <Svg d={OWN_ICON[n.key]} /> : icon(n.icon)}</span> : <span className="gnav-dot" />}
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
        <Link to="/home" className={'gnav-ib' + (pathname === '/home' || pathname === '/' ? ' active' : '')} data-tip="Home" aria-label="Home">{icon('home')}</Link>
        {roots.map((n) => {
          const count = sumBadges(n, badges)
          const ic = OWN_ICON[n.key] ? <Svg d={OWN_ICON[n.key]} size={19} /> : icon(n.icon)
          const cls = 'gnav-ib' + (holds(n, activePath) ? ' active' : '') + (n.highlight ? ' hl' : '')
          return n.children
            ? <button key={n.key} type="button" className={cls} onClick={() => openTo(n)} data-tip={n.label} aria-label={n.label}>{ic}<Badge n={count} /></button>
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
              <span className="gnav-ic">{icon('home')}</span><span className="gnav-lbl">Home</span>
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
