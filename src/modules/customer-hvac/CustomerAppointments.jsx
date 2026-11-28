import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import { useT, useLang, locale } from './i18n'

const WINDOWS = { '8_11': '8–11 AM', '10_1': '10 AM–1 PM', '12_3': '12–3 PM', '2_5': '2–5 PM', asap: 'As soon as possible' }
const todayIso = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const plusDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const longDate = (iso, l) => new Date(iso + 'T12:00:00').toLocaleDateString(locale(l), { weekday: 'long', month: 'long', day: 'numeric' })
const timeOf = (ts, l) => ts ? new Date(ts).toLocaleTimeString(locale(l), { hour: 'numeric', minute: '2-digit' }) : ''

// My upcoming appointments: visits booked from today through the next 30 days.
// (Past visits, invoices and estimates live in "Access My Service Records".)
export default function CustomerAppointments({ customer }) {
  const nav = useNavigate()
  const t = useT(); const lang = useLang()
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let live = true
    const from = todayIso(), to = plusDays(from, 30)
    supabase.from('jobs')
      .select('id, job_number, job_type, status, job_date, start_time, requested_window, date_pending, service_complaint')
      .is('deleted_at', null).gte('job_date', from).lte('job_date', to)
      .not('status', 'in', '(completed,canceled,cancelled,incomplete)')
      .order('job_date', { ascending: true }).order('start_time', { ascending: true })
      .then(({ data }) => { if (live) setRows(data || []) })
    return () => { live = false }
  }, [customer.id])

  const when = (j) => {
    if (j.date_pending) return t('Time to be confirmed by the office')
    if (j.start_time) return t('Arrival around {time}', { time: timeOf(j.start_time, lang) })
    if (WINDOWS[j.requested_window]) return t('Arrival window {window}', { window: t(WINDOWS[j.requested_window]) })
    return ''
  }
  const statusWord = (s) => t(s === 'on_my_way' ? 'On the way' : s === 'in_progress' ? 'In progress' : 'Scheduled')

  return (
    <div className="cp-wrap">
      <button className="cp-back" onClick={() => nav('/portal')}>‹ {t('Home')}</button>
      <h2 className="cp-h2">{t('My upcoming appointments')}</h2>
      <p className="cp-lead">{t('Visits booked for the next 30 days.')}</p>

      {rows === null ? <div className="cp-empty">{t('Loading…')}</div> : rows.length ? (
        <div className="cp-card">
          {rows.map((j) => (
            <div className="cp-row" key={j.id}>
              <div className="cp-main">
                <b>{longDate(j.job_date, lang)}</b>
                <span>{j.job_type ? t(j.job_type) : t('Service visit')}{when(j) ? ` · ${when(j)}` : ''}</span>
                {j.service_complaint && <span>{j.service_complaint}</span>}
              </div>
              <span className={'cp-pill ' + (j.status === 'on_my_way' ? 'ok' : 'pend')}>{statusWord(j.status)}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="cp-card"><div className="cp-empty">{t('Nothing is booked for the next 30 days.')}</div></div>
      )}

      <div style={{ height: 8 }} />
      <button className="cp-btn" onClick={() => nav('/portal/schedule')}>{t('Schedule an appointment')}</button>
      <div style={{ height: 8 }} />
      <button className="cp-btn ghost" onClick={() => nav('/portal/records?tab=appointments')}>{t('See all my records')}</button>
    </div>
  )
}
