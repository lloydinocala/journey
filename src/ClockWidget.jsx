import { useState, useEffect, useRef } from 'react'
import { supabase } from './utils/supabase'
import { getDeviceId, deviceLabel, devicePlatform, getPosition } from './utils/deviceId'
import { isNative } from './native/native'
import { showToast } from './utils/toast'
import { onOfflineState } from './native/offline'

// A punch made with no signal waits in the phone's outbox (native/offline.js) and is sent later with
// the time the tech actually tapped. Until it's sent, this remembers it so the clock shows the truth.
const pendKey = (uid) => `journey_clock_pending_${uid}`
const getPend = (uid) => { try { return JSON.parse(localStorage.getItem(pendKey(uid)) || 'null') } catch { return null } }
const setPend = (uid, v) => { try { if (v) localStorage.setItem(pendKey(uid), JSON.stringify(v)); else localStorage.removeItem(pendKey(uid)) } catch { /* ignore */ } }
const hhmm = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

// Shift-level clock with nested breaks (Option A). Records compensable
// "hours worked" — the legally defensible number. One open shift = a
// time_clock_events row with clock_in set and clock_out null. A lunch break
// is a clock_breaks row nested inside that shift; unpaid breaks are subtracted
// from paid hours later.
//
// Props: userId, orgId, variant ('mobile'|'desktop'), onChange
export default function ClockWidget({ userId, orgId, variant = 'mobile', onChange }) {
  const [openShift, setOpenShift] = useState(null)
  const [openBreak, setOpenBreak] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())
  const tick = useRef(null)

  useEffect(() => {
    if (userId) loadState()
    return () => { if (tick.current) clearInterval(tick.current) }
  }, [userId])

  // Once the outbox has sent everything, forget the remembered punch and show the server's record.
  useEffect(() => {
    if (!userId) return
    return onOfflineState((st) => {
      if (!st.offline && !st.pending && !st.syncing && getPend(userId)) { setPend(userId, null); loadState() }
    })
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    function onClockChanged() { if (userId) loadState() }
    window.addEventListener('clock-changed', onClockChanged)
    return () => window.removeEventListener('clock-changed', onClockChanged)
  }, [userId])

  useEffect(() => {
    if (openShift) {
      tick.current = setInterval(() => setNow(Date.now()), 1000 * 30)
      return () => clearInterval(tick.current)
    }
  }, [openShift])

  async function loadState() {
    setLoading(true)
    const { data: shifts } = await supabase
      .from('time_clock_events')
      .select('*')
      .eq('user_id', userId)
      .is('clock_out', null)
      .order('clock_in', { ascending: false })
      .limit(1)
    let shift = shifts && shifts.length > 0 ? shifts[0] : null
    const pend = getPend(userId)
    if (pend?.kind === 'in' && !shift) shift = { id: null, clock_in: pend.at, offline: true }
    if (pend?.kind === 'out' && shift) shift = null
    setOpenShift(shift)

    if (shift && shift.id) {
      const { data: breaks } = await supabase
        .from('clock_breaks')
        .select('*')
        .eq('clock_event_id', shift.id)
        .is('break_end', null)
        .limit(1)
      setOpenBreak(breaks && breaks.length > 0 ? breaks[0] : null)
    } else {
      setOpenBreak(null)
    }
    setLoading(false)
  }

  async function clockIn() {
    if (!userId || !orgId) { alert('Missing user or organization.'); return }
    setBusy(true)
    const at = new Date().toISOString()
    const pos = await getPosition()
    const { data, error } = await supabase.rpc('tc_clock_in_at', {
      p_org: orgId, p_device_id: getDeviceId(),
      p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_acc: pos?.acc ?? null,
      p_source: variant === 'desktop' ? 'desktop' : 'mobile',
      p_label: deviceLabel(), p_platform: devicePlatform(), p_at: at,
    })
    setBusy(false)
    if (error) { alert('Could not clock in: ' + error.message); return }
    if (data?.queued_offline) {
      setPend(userId, { kind: 'in', at })
      setOpenShift({ id: null, clock_in: at, offline: true }); setOpenBreak(null)
      showToast(`No signal. You're clocked in at ${hhmm(at)}; it will sync when you have signal.`, 7000)
      if (onChange) onChange()
      return
    }
    await loadState()   // refetch the freshly opened shift (with device + location)
    if (onChange) onChange()
  }

  async function clockOut() {
    if (!openShift) return
    if (openBreak) await endBreak(true)
    setBusy(true)
    const at = new Date().toISOString()
    const pos = await getPosition()
    const { data, error } = await supabase.rpc('tc_clock_out_at', {
      p_event_id: openShift.id || null, p_device_id: getDeviceId(),
      p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_acc: pos?.acc ?? null, p_at: at,
    })
    setBusy(false)
    if (error) { alert('Could not clock out: ' + error.message); return }
    if (data?.queued_offline) {
      setPend(userId, { kind: 'out', at })
      showToast(`No signal. You're clocked out at ${hhmm(at)}; it will sync when you have signal.`, 7000)
    }
    setOpenShift(null)
    setOpenBreak(null)
    // Location sharing follows sign-in, not the clock — say so plainly.
    if (isNative() && !data?.queued_offline) showToast('You\'re clocked out. Journey keeps sharing your location until you sign out.', 7000)
    if (onChange) onChange()
  }

  async function startBreak() {
    if (!openShift) return
    if (!openShift.id) { alert('Your clock-in is still waiting for signal. Lunch can be started once it has synced.'); return }
    setBusy(true)
    const { data, error } = await supabase.from('clock_breaks').insert({
      org_id: orgId,
      clock_event_id: openShift.id,
      break_start: new Date().toISOString(),
      is_paid: false,
    }).select().single()
    setBusy(false)
    if (error) { alert('Could not start break: ' + error.message); return }
    setOpenBreak(data)
    if (onChange) onChange()
  }

  async function endBreak(silent) {
    if (!openBreak) return
    if (!silent) setBusy(true)
    const { error } = await supabase.from('clock_breaks')
      .update({ break_end: new Date().toISOString() })
      .eq('id', openBreak.id)
    if (!silent) setBusy(false)
    if (error && !silent) { alert('Could not end break: ' + error.message); return }
    setOpenBreak(null)
    if (onChange && !silent) onChange()
  }

  function elapsed(fromIso) {
    if (!fromIso) return ''
    const mins = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 60000))
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return `${h}h ${m}m`
  }

  const longOpen = openShift?.clock_in && (now - new Date(openShift.clock_in).getTime()) > 16 * 3600 * 1000

  if (loading) return null

  if (variant === 'desktop') {
    const btn = { width: '100%', padding: '6px 4px', margin: 0, fontSize: 12, boxSizing: 'border-box', whiteSpace: 'nowrap' }
    if (!openShift) {
      return (
        <button className="auth-button" style={btn} disabled={busy} onClick={clockIn}>Clock In</button>
      )
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', padding: '0 6px', boxSizing: 'border-box' }}>
        <span style={{ fontSize: 11, color: 'var(--mist)', textAlign: 'center', lineHeight: 1.25 }}>
          {openBreak ? <>On lunch<br /><strong>{elapsed(openBreak.break_start)}</strong></> : <>Clocked in<br /><strong>{elapsed(openShift.clock_in)}</strong></>}
          {longOpen && <span style={{ color: 'var(--alert-orange)', marginLeft: 4 }}>⚠</span>}
        </span>
        {openBreak ? (
          <button className="auth-button" style={btn} disabled={busy} onClick={() => endBreak(false)}>End Lunch</button>
        ) : (
          <button className="logout-button" style={btn} disabled={busy} onClick={startBreak}>Start Lunch</button>
        )}
        <button className="logout-button" style={btn} disabled={busy} onClick={clockOut}>Clock Out</button>
      </div>
    )
  }

  // Field App (2026-11 design): one wide bar — "Clock In", or green "Clocked In" with lunch / clock-out under it.
  if (variant === 'field') {
    if (!openShift) return <button type="button" className="fa-clock" disabled={busy} onClick={clockIn}>Clock In</button>
    return (
      <div>
        <div className={`fa-clock on${openBreak ? ' lunch' : ''}`}>{openBreak ? `On Lunch · ${elapsed(openBreak.break_start)}` : `Clocked In · ${elapsed(openShift.clock_in)}`}{longOpen ? ' ⚠' : ''}</div>
        <div className="fa-clock-row">
          {openBreak
            ? <button type="button" disabled={busy} onClick={() => endBreak(false)}>End Lunch</button>
            : <button type="button" disabled={busy} onClick={startBreak}>Start Lunch</button>}
          <button type="button" disabled={busy} onClick={clockOut}>Clock Out</button>
        </div>
      </div>
    )
  }
  if (!openShift) {
    return (
      <div style={{ padding: '0 14px', marginBottom: 12 }}>
        <button onClick={clockIn} disabled={busy}
          style={{ width: '100%', padding: '14px', borderRadius: 12, border: 'none', background: '#1F7A43', color: '#fff', fontWeight: 800, fontSize: 17 }}>
          Clock In
        </button>
      </div>
    )
  }
  return (
    <div style={{ padding: '0 14px', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {openBreak ? (
        <button onClick={() => endBreak(false)} disabled={busy}
          style={{ width: '100%', padding: '14px', borderRadius: 12, border: 'none', background: '#B8860B', color: '#fff', fontWeight: 800, fontSize: 17, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>End Lunch</span><span style={{ fontWeight: 600, fontSize: 15 }}>{elapsed(openBreak.break_start)}</span>
        </button>
      ) : (
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={startBreak} disabled={busy}
            style={{ flex: 1, padding: '14px', borderRadius: 12, border: 'none', background: '#F0AD4E', color: '#fff', fontWeight: 800, fontSize: 16 }}>
            Start Lunch
          </button>
          <button onClick={clockOut} disabled={busy}
            style={{ flex: 1, padding: '14px', borderRadius: 12, border: 'none', background: '#B00020', color: '#fff', fontWeight: 800, fontSize: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Clock Out</span><span style={{ fontWeight: 600, fontSize: 13 }}>{elapsed(openShift.clock_in)}{longOpen ? ' ⚠' : ''}</span>
          </button>
        </div>
      )}
    </div>
  )
}
