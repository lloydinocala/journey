import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { IconChevronLeft } from './MobileIcons'
import { TERMS } from './techTerms'

const JOURNEY_GET_URL = 'https://journey-hvac.app/get'

export default function TechSettings({ profile }) {
  const navigate = useNavigate()
  const [consent, setConsent] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [showTerms, setShowTerms] = useState(false)
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('jc-theme') === 'dark' } catch { return false } })

  useEffect(() => { load() }, [])
  async function load() {
    const { data: u } = await supabase.auth.getUser()
    const uid = u?.user?.id
    if (uid) {
      const { data } = await supabase.from('tech_app_consents').select('terms_version, accepted_at').eq('user_id', uid).order('accepted_at', { ascending: false }).limit(1)
      setConsent((data && data[0]) || null)
    }
    setLoaded(true)
  }
  const [copied, setCopied] = useState(false)
  async function shareLink() {
    const text = 'Download the Journey-HVAC field app: ' + JOURNEY_GET_URL
    try {
      if (navigator.share) { await navigator.share({ title: 'Journey-HVAC', text, url: JOURNEY_GET_URL }); return }
      await navigator.clipboard.writeText(JOURNEY_GET_URL); setCopied(true); setTimeout(() => setCopied(false), 2500)
    } catch { /* share sheet closed */ }
  }
  function toggleDark(v) { setDark(v); try { localStorage.setItem('jc-theme', v ? 'dark' : 'light') } catch { /* ignore */ } }

  return (
    <div className={`mobile-shell job-card-v2${dark ? ' jc-dark' : ''}`}>
      <div className="jc-header">
        <button className="jc-back" onClick={() => navigate('/tech')}><IconChevronLeft /></button>
        <div className="jc-header-text"><div className="jc-title">Mobile App Settings</div></div>
      </div>
      <div className="jc-body">
        <div className="jc-task">
          <div className="jc-task-head blue" style={{ cursor: 'default' }}><span className="jc-th-title">Appearance</span></div>
          <div className="jc-task-body">
            <label className="consent-agree" style={{ marginBottom: 0 }}>
              <input type="checkbox" checked={dark} onChange={(e) => toggleDark(e.target.checked)} />
              <span>Dark mode (job card)</span>
            </label>
          </div>
        </div>

        <div className="jc-task">
          <div className="jc-task-head blue" style={{ cursor: 'default' }}><span className="jc-th-title">Ask Quincy</span></div>
          <div className="jc-task-body">
            <p className="jc-muted-note">Tap the mic and talk — Quincy answers questions, resends an invoice, or (for admins) sends an email or text, and reads the reply back to you. Hands-light for when you're on the move.</p>
            <button className="jc-btn ghost wide" style={{ marginTop: 10 }} onClick={() => navigate('/tech/apollo')}>Open Quincy (voice)</button>
          </div>
        </div>

        {(profile?.role === 'org_admin' || profile?.role === 'super_admin') && (
          <div className="jc-task">
            <div className="jc-task-head blue" style={{ cursor: 'default' }}><span className="jc-th-title">Office App</span></div>
            <div className="jc-task-body">
              <p className="jc-muted-note">You have office access. Switch this device to the office app — your other device stays where it is.</p>
              <button className="jc-btn ghost wide" style={{ marginTop: 10 }} onClick={() => navigate('/home')}>Switch to Office App</button>
            </div>
          </div>
        )}

        <div className="jc-task">
          <div className="jc-task-head blue" style={{ cursor: 'default' }}><span className="jc-th-title">Terms &amp; Consent</span></div>
          <div className="jc-task-body">
            {!loaded ? (
              <p className="jc-muted-note">Loading…</p>
            ) : consent ? (
              <p className="jc-muted-note">Accepted on {new Date(consent.accepted_at).toLocaleString()} (version {consent.terms_version}). Also covered by your signed onboarding form.</p>
            ) : (
              <p className="jc-muted-note">No acceptance on record for your account yet.</p>
            )}
            <button className="jc-btn ghost wide" style={{ marginTop: 10 }} onClick={() => setShowTerms((v) => !v)}>{showTerms ? 'Hide Terms' : 'Review Terms'}</button>
            {showTerms && (
              <div style={{ marginTop: 12 }}>
                {TERMS.map((t, i) => (
                  <div key={i} className="consent-item">
                    <div className="consent-num">{i + 1}</div>
                    <div><div className="consent-item-title">{t.title}</div><div className="consent-item-body">{t.body}</div></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="jc-task" id="share">
          <div className="jc-task-head blue" style={{ cursor: 'default' }}><span className="jc-th-title">Share the Journey App</span></div>
          <div className="jc-task-body" style={{ textAlign: 'center' }}>
            <p className="jc-muted-note">New employee? Have them scan this with their phone camera. It opens the App Store on an iPhone or Google Play on an Android.</p>
            <img src="/journey-app-qr.png" alt="QR code for the Journey-HVAC app" style={{ width: 220, maxWidth: '80%', height: 'auto', margin: '12px auto 6px', display: 'block', background: '#fff', padding: 8, borderRadius: 10 }} />
            <div className="jc-muted-note" style={{ marginBottom: 10 }}>{JOURNEY_GET_URL.replace('https://', '')}</div>
            <button className="jc-btn ghost wide" onClick={shareLink}>{copied ? 'Link copied' : 'Send the link instead'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
