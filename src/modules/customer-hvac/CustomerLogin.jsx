import { useState } from 'react'
import { supabase } from '../../utils/supabase'
import { savedBrand } from './brand'
import { useT, LangToggle } from './i18n'

// Passwordless sign-in with an emailed CODE (not a link). The customer types the
// code into the app, so the session is created in the app itself — it works even
// when the email is on another device, and it never bounces out to a browser.
// App-store reviewers can't receive an emailed code, so this one demo login uses a password.
// It is a customer of the "Sunshine Comfort (Demo)" company only — no real customer data.
const REVIEW_EMAILS = ['app.review@journey-hvac.app', 'appreview@journey-hvac.com']

export default function CustomerLogin() {
  // First time on a device: neutral. After a customer has signed in once, show their contractor.
  const brand = savedBrand()
  const t = useT()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('email') // 'email' | 'code'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [password, setPassword] = useState('')
  const isReview = REVIEW_EMAILS.includes(email.trim().toLowerCase())

  async function sendCode() {
    const e = email.trim().toLowerCase()
    if (!e) return
    if (REVIEW_EMAILS.includes(e)) {
      if (!password) return
      setBusy(true); setError('')
      const { error: err } = await supabase.auth.signInWithPassword({ email: e, password })
      setBusy(false)
      if (err) setError(err.message)
      return
    }
    setBusy(true); setError('')
    const { error: err } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } })
    setBusy(false)
    if (err) setError(err.message)
    else setStep('code')
  }

  async function verifyCode() {
    const e = email.trim().toLowerCase()
    const token = code.trim()
    if (token.length < 6) return
    setBusy(true); setError('')
    const { error: err } = await supabase.auth.verifyOtp({ email: e, token, type: 'email' })
    setBusy(false)
    if (err) setError(err.message)
    // On success, index.jsx's auth listener takes over and loads the account.
  }

  return (
    <div className="cp-login">
      <LangToggle className="cp-lang-login" />
      <div className="cp-apptitle">{brand?.name ? brand.name : t('Your Home Comfort Connection')}</div>

      <img className="cp-hero-img" src="/portal-hero.png" alt=""
        onError={(e) => { e.currentTarget.style.display = 'none' }} />

      <div className="cp-box">
        {step === 'code' ? (
          <>
            <h2 className="cp-h2" style={{ marginTop: 0 }}>{t('Enter your code')}</h2>
            <p className="cp-lead" style={{ marginBottom: 10 }}>
              {t('We emailed a sign-in code to')} <b>{email.trim().toLowerCase()}</b>. {t('Enter it here to sign in — no link to open, no browser.')}
            </p>
            <input
              className="cp-input" type="text" inputMode="numeric" autoComplete="one-time-code"
              placeholder={t('Enter code')} maxLength={8} value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && verifyCode()}
              style={{ textAlign: 'center', fontSize: 26, letterSpacing: 8, fontWeight: 800 }}
            />
            {error && <div className="cp-err">{error}</div>}
            <div style={{ height: 14 }} />
            <button className="cp-btn" onClick={verifyCode} disabled={busy || code.trim().length < 6}>
              {busy ? t('Signing in…') : t('Sign in')}
            </button>
            <div style={{ height: 8 }} />
            <button className="cp-btn ghost" onClick={() => { setStep('email'); setCode(''); setError('') }}>
              {t('Use a different email')}
            </button>
            <p className="cp-note">{t("Didn't get it? Check your spam folder, or go back and try again.")}</p>
          </>
        ) : (
          <>
            <h2 className="cp-h2" style={{ marginTop: 0 }}>{t('Welcome back')}</h2>
            <p className="cp-lead">{t("Enter the email we have on file and we'll send you a sign-in code.")}</p>
            <input
              className="cp-input" type="email" inputMode="email" autoComplete="email"
              placeholder="you@email.com" value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendCode()}
            />
            {isReview && (
              <input
                className="cp-input" type="password" autoComplete="current-password" placeholder={t('Password')}
                value={password} onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendCode()} style={{ marginTop: 10 }}
              />
            )}
            {error && <div className="cp-err">{error}</div>}
            <div style={{ height: 14 }} />
            <button className="cp-btn" onClick={sendCode} disabled={busy}>
              {isReview ? (busy ? t('Signing in…') : t('Sign in')) : (busy ? t('Sending…') : t('Email me a code'))}
            </button>
            <p className="cp-note">
              {t("First time here? Use the same email you gave us for service and we'll connect you to your account automatically.")}
            </p>
          </>
        )}
      </div>

      <ul className="cp-taglist">
        <li>{t('Your Home')}</li>
        <li>{t('Your Comfort')}</li>
        <li>{t('Your Health')}</li>
        <li>{t('Your Money')}</li>
      </ul>
    </div>
  )
}
