import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from './utils/supabase'

// Journey Phone — the softphone. A 📞 button in the top bar opens an on-screen keypad that makes and takes
// calls on the company's number, right in the browser (headset or the computer's microphone and speakers).
// Shows only for people their admin switched on (Admin → Journey Phone). Incoming calls ring everyone who is
// switched on and signed in; the first to answer gets it. Any page can start a call: dialWithJourneyPhone('3525550100').
// The phone part (Twilio Voice) loads only for people who have Journey Phone.

export function dialWithJourneyPhone(number) {
  window.dispatchEvent(new CustomEvent('journey:dial', { detail: { number: String(number || '') } }))
}
export function journeyPhoneReady() { return !!window.__journeyPhoneReady }

const digits = (s) => String(s || '').replace(/\D/g, '')
const last10 = (s) => digits(s).slice(-10)
const pretty = (s) => { const d = last10(s); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(s || '') }
const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`
const TYPE = { customer: 'Customer', vendor: 'Vendor', employee: 'Employee', known_other: 'Known contact', unknown: 'Not in Journey yet' }
const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]

export default function Softphone({ profile }) {
  const [state, setState] = useState('off')      // off | loading | ready | error
  const [why, setWhy] = useState('')
  const [open, setOpen] = useState(false)
  const [num, setNum] = useState('')
  const [call, setCall] = useState(null)         // { conn, dir, number, name, type, customerId, status, started }
  const [incoming, setIncoming] = useState(null) // { conn, number, name, type, customerId }
  const [muted, setMuted] = useState(false)
  const [secs, setSecs] = useState(0)
  const [recent, setRecent] = useState([])
  const [playing, setPlaying] = useState(null)
  const [companyNumber, setCompanyNumber] = useState('')
  const [org, setOrg] = useState(profile?.org_id || '')   // the company whose line this is (Journey's own line for the Journey office)
  const canHave = !!(profile?.org_id || profile?.role === 'super_admin')
  const dev = useRef(null)
  const audioRef = useRef(null)

  const fetchToken = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('softphone', { body: { action: 'token' } })
    if (error) throw new Error('Could not reach Journey Phone.')
    return data
  }, [])

  // Start the phone for people who have it.
  useEffect(() => {
    if (!canHave) return
    let alive = true
    ;(async () => {
      try {
        const t = await fetchToken()
        if (!alive) return
        if (!t?.token) { setState('off'); setWhy(t?.reason || ''); return }
        setState('loading'); setCompanyNumber(t.number || ''); setOrg(t.org || profile?.org_id || '')
        const { Device } = await import('@twilio/voice-sdk')
        const d = new Device(t.token, { codecPreferences: ['opus', 'pcmu'], closeProtection: 'A call is in progress. Leave anyway?' })
        dev.current = d
        d.on('registered', () => { if (alive) { setState('ready'); window.__journeyPhoneReady = true; window.dispatchEvent(new Event('journey:phone-ready')) } })
        d.on('unregistered', () => { window.__journeyPhoneReady = false })
        d.on('error', (e) => { console.warn('Journey Phone', e?.message || e); if (alive && !dev.current?.calls?.length) { setState('error'); setWhy(e?.message || 'Phone error') } })
        d.on('tokenWillExpire', async () => { try { const n = await fetchToken(); if (n?.token) d.updateToken(n.token) } catch { /* retry on next warning */ } })
        d.on('incoming', (conn) => {
          const p = conn.customParameters || new Map()
          const inc = { conn, number: p.get('from') || conn.parameters?.From || '', name: p.get('callerName') || '', type: p.get('callerType') || 'unknown', customerId: p.get('customerId') || '', logId: p.get('logId') || '' }
          setIncoming(inc); setOpen(true)
          const clear = () => setIncoming((cur) => (cur?.conn === conn ? null : cur))
          conn.on('cancel', clear); conn.on('reject', clear); conn.on('disconnect', clear)
        })
        await d.register()
      } catch (e) {
        if (alive) { setState('error'); setWhy(String(e?.message || e)) }
      }
    })()
    return () => { alive = false; window.__journeyPhoneReady = false; try { dev.current?.destroy() } catch { /* gone */ } dev.current = null }
  }, [canHave, profile?.org_id, fetchToken])

  // Call timer.
  useEffect(() => {
    if (!call?.started) { setSecs(0); return }
    const t = setInterval(() => setSecs(Math.round((Date.now() - call.started) / 1000)), 1000)
    return () => clearInterval(t)
  }, [call?.started])

  const loadRecent = useCallback(async () => {
    if (!org) return
    const { data } = await supabase.from('call_logs').select('id, phone, caller_name, purpose, direction, created_at, taken_by_name, customer_id, ai_details')
      .eq('org_id', org).eq('source', 'softphone').is('deleted_at', null).order('created_at', { ascending: false }).limit(6)
    setRecent(data || [])
  }, [org])
  useEffect(() => { if (open && state === 'ready') loadRecent() }, [open, state, loadRecent])

  const wire = (conn, info) => {
    setCall({ ...info, conn, status: 'Connecting…' }); setMuted(false)
    conn.on('ringing', () => setCall((c) => (c && c.conn === conn ? { ...c, status: 'Ringing…' } : c)))
    conn.on('accept', () => setCall((c) => (c && c.conn === conn ? { ...c, status: 'Connected', started: Date.now() } : c)))
    const end = () => { setCall((c) => (c && c.conn === conn ? null : c)); setTimeout(loadRecent, 2500) }
    conn.on('disconnect', end); conn.on('cancel', end); conn.on('reject', end)
    conn.on('error', (e) => { console.warn('call error', e?.message); end() })
  }

  const startCall = useCallback(async (raw) => {
    const d = last10(raw)
    if (!dev.current || d.length !== 10 || call) return
    setOpen(true)
    // Show who we're calling, if they're in Journey.
    let name = '', customerId = ''
    try {
      const { data } = await supabase.rpc('search_customers_by_phone', { p_org: org, p_digits: d })
      const c = Array.isArray(data) ? data[0] : null
      if (c) { name = c.display_name; customerId = c.id }
    } catch { /* lookup is optional */ }
    try {
      const conn = await dev.current.connect({ params: { To: '+1' + d } })
      wire(conn, { dir: 'out', number: d, name, customerId, type: customerId ? 'customer' : '' })
    } catch (e) {
      alert(/permission|denied|NotAllowed/i.test(String(e?.message || e)) ? 'Journey Phone needs your microphone. Click the lock icon in the address bar, allow the microphone, and try again.' : 'The call could not start. ' + (e?.message || ''))
    }
  }, [call, org]) // eslint-disable-line react-hooks/exhaustive-deps

  // Any page can ask for a call.
  useEffect(() => {
    const h = (e) => { const n = e.detail?.number || ''; setNum(pretty(n)); setOpen(true); if (last10(n).length === 10) startCall(n) }
    window.addEventListener('journey:dial', h)
    return () => window.removeEventListener('journey:dial', h)
  }, [startCall])

  const answer = () => {
    if (!incoming || call) return
    const inc = incoming
    setIncoming(null)
    inc.conn.accept()
    wire(inc.conn, { dir: 'in', number: last10(inc.number), name: inc.name, type: inc.type, customerId: inc.customerId })
    setCall((c) => (c ? { ...c, status: 'Connected', started: Date.now() } : c))
  }
  const decline = () => { incoming?.conn?.reject(); setIncoming(null) }
  const hangup = () => { try { call?.conn?.disconnect() } catch { /* already ended */ } setCall(null) }
  const toggleMute = () => { if (!call) return; const m = !muted; call.conn.mute(m); setMuted(m) }
  const press = (k) => { if (call?.status === 'Connected') call.conn.sendDigits(k); else setNum((n) => n + k) }

  const play = async (log) => {
    if (playing === log.id) { audioRef.current?.pause(); setPlaying(null); return }
    setPlaying(log.id)
    const { data, error } = await supabase.functions.invoke('softphone', { body: { action: 'recording', log: log.id } })
    if (error || !(data instanceof Blob)) { setPlaying(null); alert('Could not load the recording.'); return }
    const url = URL.createObjectURL(data)
    if (audioRef.current) { audioRef.current.src = url; audioRef.current.play(); audioRef.current.onended = () => setPlaying(null) }
  }

  if (state === 'off') return null

  const dot = state === 'ready' ? '#22C55E' : state === 'error' ? '#EF4444' : '#F59E0B'
  const btn = { display: 'inline-flex', alignItems: 'center', gap: 6, background: incoming ? '#16A34A' : 'rgba(255,255,255,0.14)', color: '#fff', fontWeight: 700, fontSize: 13, padding: '7px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.28)', cursor: 'pointer', whiteSpace: 'nowrap', position: 'relative' }
  const round = (bg, fg = '#fff') => ({ width: 56, height: 56, borderRadius: '50%', border: 'none', background: bg, color: fg, fontSize: 22, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' })
  const who = (c) => c.name || pretty(c.number) || 'Unknown caller'

  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)} style={btn} title={state === 'ready' ? `Journey Phone — ${pretty(companyNumber)}` : why || 'Journey Phone is starting…'} className={incoming ? 'jp-ringing' : ''}>
        <span aria-hidden="true">📞</span> {incoming ? 'Incoming call' : call ? mmss(secs) : 'Phone'}
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot, display: 'inline-block' }} />
      </button>
      <audio ref={audioRef} style={{ display: 'none' }} />
      {open && (
        <div role="dialog" aria-label="Journey Phone" style={{ position: 'fixed', top: 64, right: 16, width: 312, zIndex: 1200, background: '#fff', borderRadius: 16, boxShadow: '0 18px 48px rgba(15,23,42,0.28)', border: '1px solid #E2E8F0', overflow: 'hidden', fontFamily: 'inherit' }}>
          <div style={{ background: '#0F2A44', color: '#fff', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 800 }}>Journey Phone</span>
            <span style={{ fontSize: 12, opacity: 0.8 }}>{pretty(companyNumber)}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer' }}>×</button>
          </div>

          {state !== 'ready' && !call && (
            <div style={{ padding: 14, fontSize: 13, color: state === 'error' ? '#B91C1C' : '#475569' }}>
              {state === 'error' ? <>The phone couldn't connect: {why}. Refresh the page to try again.</> : 'Starting the phone…'}
            </div>
          )}

          {incoming && !call && (
            <div style={{ padding: 16, textAlign: 'center', background: '#F0FDF4', borderBottom: '1px solid #DCFCE7' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#15803D', textTransform: 'uppercase', letterSpacing: '.05em' }}>Incoming call</div>
              <div style={{ fontSize: 20, fontWeight: 800, margin: '4px 0 2px' }}>{who(incoming)}</div>
              <div style={{ fontSize: 13, color: '#475569' }}>{pretty(incoming.number)} · {TYPE[incoming.type] || TYPE.unknown}</div>
              {incoming.customerId && <Link to={`/customers/${incoming.customerId}`} style={{ fontSize: 13, fontWeight: 700 }}>Open customer →</Link>}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 28, marginTop: 14 }}>
                <button type="button" onClick={decline} style={round('#DC2626')} aria-label="Decline">✕</button>
                <button type="button" onClick={answer} style={round('#16A34A')} aria-label="Answer">📞</button>
              </div>
            </div>
          )}

          {call && (
            <div style={{ padding: 16, textAlign: 'center', borderBottom: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>{call.dir === 'in' ? 'Incoming' : 'Outgoing'} · {call.status === 'Connected' ? mmss(secs) : call.status}</div>
              <div style={{ fontSize: 20, fontWeight: 800, margin: '4px 0 2px' }}>{who(call)}</div>
              <div style={{ fontSize: 13, color: '#475569' }}>{pretty(call.number)}{call.type ? ` · ${TYPE[call.type] || ''}` : ''}</div>
              {call.customerId && <Link to={`/customers/${call.customerId}`} style={{ fontSize: 13, fontWeight: 700 }}>Open customer →</Link>}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 22, marginTop: 14 }}>
                <button type="button" onClick={toggleMute} style={round(muted ? '#F59E0B' : '#E2E8F0', muted ? '#fff' : '#0F172A')} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>{muted ? '🔇' : '🎙'}</button>
                <button type="button" onClick={hangup} style={round('#DC2626')} aria-label="Hang up">✕</button>
              </div>
            </div>
          )}

          {state === 'ready' && (
            <div style={{ padding: '12px 16px 6px' }}>
              {!call && (
                <input value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') startCall(num) }} placeholder="Enter a number"
                  inputMode="tel" style={{ width: '100%', boxSizing: 'border-box', fontSize: 22, fontWeight: 700, textAlign: 'center', border: 'none', borderBottom: '2px solid #E2E8F0', padding: '6px 0', outline: 'none' }} />
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '12px 0' }}>
                {KEYS.map(([k, l]) => (
                  <button key={k} type="button" onClick={() => press(k)} style={{ height: 50, borderRadius: 12, border: '1px solid #E2E8F0', background: '#F8FAFC', cursor: 'pointer', lineHeight: 1.05 }}>
                    <div style={{ fontSize: 20, fontWeight: 700 }}>{k}</div>
                    <div style={{ fontSize: 9.5, color: '#64748B', letterSpacing: '.08em' }}>{l || ' '}</div>
                  </button>
                ))}
              </div>
              {!call && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 8 }}>
                  <button type="button" onClick={() => startCall(num)} disabled={last10(num).length !== 10} style={{ ...round(last10(num).length === 10 ? '#16A34A' : '#CBD5E1'), width: 64, height: 64 }} aria-label="Call">📞</button>
                  {num && <button type="button" onClick={() => setNum((n) => n.slice(0, -1))} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }} aria-label="Delete">⌫</button>}
                </div>
              )}
            </div>
          )}

          {state === 'ready' && !call && !incoming && recent.length > 0 && (
            <div style={{ borderTop: '1px solid #E2E8F0', padding: '8px 12px 10px', maxHeight: 200, overflowY: 'auto' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 4 }}>Recent calls</div>
              {recent.map((r) => {
                const rec = r.ai_details?.recording_url || r.ai_details?.voicemail_url
                return (
                  <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', fontSize: 12.5 }}>
                    <span title={r.direction === 'outbound' ? 'Outgoing' : 'Incoming'}>{r.direction === 'outbound' ? '↗' : r.ai_details?.answered === false ? '↙✕' : '↙'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.caller_name || r.phone}</div>
                      <div style={{ color: '#64748B' }}>{new Date(r.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{r.ai_details?.seconds ? ` · ${mmss(r.ai_details.seconds)}` : ''}{r.ai_details?.voicemail_url ? ' · voicemail' : ''}</div>
                    </div>
                    {rec && <button type="button" onClick={() => play(r)} style={{ border: '1px solid #CBD5E1', background: '#fff', borderRadius: 8, padding: '3px 8px', cursor: 'pointer', fontSize: 12 }}>{playing === r.id ? '⏸' : '▶'}</button>}
                    <button type="button" onClick={() => startCall(r.phone)} title="Call back" style={{ border: '1px solid #CBD5E1', background: '#fff', borderRadius: 8, padding: '3px 8px', cursor: 'pointer', fontSize: 12 }}>📞</button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </>
  )
}
