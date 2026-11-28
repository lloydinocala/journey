import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import { useT, useLang, locale, getLang } from './i18n'

// Self-scheduling. Availability, capacity, business hours, per-type weekday rules,
// per-type notice, and the arrival windows are resolved server-side.
const META = {
  repair:        { title: 'Service Call',           lead: 'Tell us what’s going on, then pick a time.', note: 'Weekdays. For weekend or after-hours emergencies, we’re available 24/7 by phone — please call the office.' },
  pm:            { title: 'Preventive Maintenance', lead: 'Pick a day and window for your tune-up.',     note: 'Weekdays, with at least 2 business days’ notice.' },
  duct_cleaning: { title: 'Duct Cleaning',          lead: 'Pick a day for your duct cleaning.',          note: '' },
  system_quote:  { title: 'Free Estimate',          lead: 'Pick a time for your free estimate.',         note: 'Weekdays, with about 4 hours’ notice.' },
}

const WLABEL = { '8_11': '8:00–11:00 AM', '10_1': '10:00 AM–1:00 PM', '12_3': '12:00–3:00 PM', '2_5': '2:00–5:00 PM', 'asap': 'ASAP' }

function dparts(dstr) {
  const d = new Date(dstr + 'T00:00:00')
  const L = locale(getLang())
  return { dow: d.toLocaleDateString(L, { weekday: 'short' }), num: d.getDate(), mon: d.toLocaleDateString(L, { month: 'short' }) }
}
function fmtLong(dstr) {
  return new Date(dstr + 'T00:00:00').toLocaleDateString(locale(getLang()), { weekday: 'long', month: 'long', day: 'numeric' })
}

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
)
const BoltIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
)

export default function CustomerBook({ properties, activePropertyId }) {
  const nav = useNavigate()
  const { type } = useParams()
  const t = useT(); useLang()

  const [ductMode, setDuctMode] = useState(null) // 'clean' | 'estimate' | null
  const effectiveType = type === 'duct_cleaning'
    ? (ductMode === 'estimate' ? 'system_quote' : ductMode === 'clean' ? 'duct_cleaning' : null)
    : type
  const meta0 = META[effectiveType] || { title: 'Schedule a Visit', lead: 'Pick a day and window.', note: '' }
  const meta = { title: t(meta0.title), lead: t(meta0.lead), note: meta0.note ? t(meta0.note) : '' }
  const amOnly = effectiveType === 'duct_cleaning'
  // Duct cleaning start time is set by the company (Estimate App Setup → Duct Cleaning).
  const [ductStart, setDuctStart] = useState('9:00 AM')
  useEffect(() => {
    if (!amOnly) return
    supabase.rpc('portal_duct_start').then(({ data }) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(data || ''))
      if (m) { const h = Number(m[1]); setDuctStart(`${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`) }
    })
  }, [amOnly])

  const [propId, setPropId] = useState(activePropertyId || properties[0]?.id || '')
  const [avail, setAvail] = useState(null)
  const [day, setDay] = useState(null)
  const [win, setWin] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    if (!effectiveType) return
    let live = true
    setAvail(null); setDay(null); setWin('')
    supabase.rpc('get_booking_availability', { p_type: effectiveType, p_days: 30 }).then(({ data, error: err }) => {
      if (!live) return
      if (err) { setError(err.message); setAvail([]); return }
      setAvail(data || [])
    })
    return () => { live = false }
  }, [effectiveType])

  function pickDay(a) {
    setDay(a)
    setWin(amOnly ? '8_11' : '')
    setError('')
  }

  async function confirm() {
    if (!day) { setError(t('Pick a day first.')); return }
    if (!win) { setError(t('Pick an arrival window first.')); return }
    if (effectiveType === 'repair' && !details.trim()) { setError(t('Please tell us what’s going on so we send the right tech.')); return }
    setBusy(true); setError('')
    const { data, error: err } = await supabase.rpc('book_appointment', {
      p_property_id: propId, p_type: effectiveType, p_date: day.d, p_window: win, p_details: details.trim() || null,
    })
    setBusy(false)
    if (err || !data) { setError((err?.message || t('Could not book that slot.')) + ' ' + t('Please try another time.')); return }
    setDone({ date: day.d, win })
  }

  if (type === 'duct_cleaning' && !ductMode) {
    return (
      <div className="cp-wrap">
        <button className="cp-back" onClick={() => nav('/portal/schedule')}>‹ {t('Back')}</button>
        <h2 className="cp-h2">{t('Duct Cleaning')}</h2>
        <p className="cp-lead">{t('Are you booking the cleaning itself, or an estimate for it first?')}</p>
        <button className="cp-btn" onClick={() => setDuctMode('clean')}>{t('Book the cleaning')}</button>
        <div style={{ height: 10 }} />
        <button className="cp-btn ghost" onClick={() => setDuctMode('estimate')}>{t('Get an estimate first')}</button>
      </div>
    )
  }

  if (done) return (
    <div className="cp-wrap">
      <div className="cp-center">
        <div style={{ fontSize: 46 }}>✅</div>
        <h2 className="cp-h2">{t('You’re booked')}</h2>
        <p className="cp-lead" style={{ maxWidth: 360 }}>
          {meta.title} {t('on')} <b>{fmtLong(done.date)}</b>
          {amOnly ? <> {t('at')} <b>{ductStart}</b>.</>
            : done.win === 'asap' ? <> — <b>{t('as soon as possible')}</b>.</>
            : <>, <b>{WLABEL[done.win]}</b>.</>}
          {' '}{t('We’ve sent a confirmation by text and email, and we’ll call you if we need to adjust the date or time.')}
        </p>
        <button className="cp-btn" style={{ maxWidth: 260 }} onClick={() => nav('/portal')}>{t('Back to home')}</button>
      </div>
    </div>
  )

  const showQuestion = effectiveType !== 'system_quote'
  const qLabel = t(effectiveType === 'repair' ? 'What’s going on?'
    : effectiveType === 'pm' ? 'Is your equipment having any issues we should know about? (optional)'
    : 'Anything we should know? (optional)')
  const qPlaceholder = t(effectiveType === 'repair' ? 'e.g. AC is running but not cooling'
    : effectiveType === 'pm' ? 'e.g. weak airflow, an odd noise, higher bills…'
    : 'Gate codes, pets, access notes…')

  return (
    <div className="cp-wrap">
      <button className="cp-back" onClick={() => (type === 'duct_cleaning' ? setDuctMode(null) : nav('/portal/schedule'))}>‹ {t('Back')}</button>
      <h2 className="cp-h2">{meta.title}</h2>
      <p className="cp-lead">{meta.lead}</p>

      {properties.length > 1 && (
        <>
          <div className="cp-label" style={{ marginTop: 0 }}>{t('Property')}</div>
          <select className="cp-sel" value={propId} onChange={e => setPropId(e.target.value)}>
            {properties.map(p => (
              <option key={p.id} value={p.id}>
                {[p.street_address, p.unit].filter(Boolean).join(' ')}{p.city ? `, ${p.city}` : ''}
              </option>
            ))}
          </select>
        </>
      )}

      <div className="cp-label">{t('Choose a day')}</div>
      {meta.note && <p className="cp-note" style={{ marginTop: 0 }}>{meta.note}</p>}
      {avail === null ? (
        <div className="cp-empty">{t('Finding open times…')}</div>
      ) : avail.length === 0 ? (
        <div className="cp-card">
          <p style={{ margin: 0, fontSize: 14.5 }}>{t('No open times coming up. Please call the office and we’ll fit you in.')}</p>
        </div>
      ) : (
        <div className="cp-daygrid">
          {avail.map(a => {
            const dp = dparts(a.d)
            return (
              <button key={a.d} className={'cp-daycard' + (day?.d === a.d ? ' on' : '')} onClick={() => pickDay(a)}>
                <span className="dow">{dp.dow}</span>
                <span className="num">{dp.num}</span>
                <span className="mon">{dp.mon}</span>
              </button>
            )
          })}
        </div>
      )}

      {day && (
        <>
          {amOnly ? (
            <div className="cp-fixednote">
              <b>{t('Morning appointment — {time}.', { time: ductStart })}</b><br />
              {t('Duct cleanings begin at {time}. Our office will confirm the exact date and time with you.', { time: ductStart })}
            </div>
          ) : (
            <>
              <div className="cp-label">{t('Choose an arrival window')}</div>
              <div className="cp-winrow">
                {(day.windows || []).map(code => (
                  <button key={code} className={'cp-wincard' + (win === code ? ' on' : '') + (code === 'asap' ? ' asap' : '')} onClick={() => { setWin(code); setError('') }}>
                    {code === 'asap' ? <BoltIcon /> : <ClockIcon />}
                    <span className="wlabel">{code === 'asap' ? t('ASAP') : WLABEL[code]}</span>
                    {code === 'asap' && <span className="wsub">{t('As soon as possible')}</span>}
                  </button>
                ))}
              </div>
            </>
          )}

          {showQuestion && (
            <>
              <div className="cp-label">{qLabel}</div>
              <textarea className="cp-ta" value={details} onChange={e => setDetails(e.target.value)} placeholder={qPlaceholder} />
            </>
          )}
        </>
      )}

      {error && <div className="cp-err">{error}</div>}
      <div style={{ height: 12 }} />
      <button className="cp-btn" onClick={confirm} disabled={busy || !day || !win}>
        {busy ? t('Booking…') : t('Confirm booking')}
      </button>
      <p className="cp-note">{t('We arrive within your chosen window. You can reschedule any time by calling the office.')}</p>
    </div>
  )
}
