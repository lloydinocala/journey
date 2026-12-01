import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'

// journey-hvac.app/get — the one address (and QR code) for the Journey-HVAC field app.
// Opening it sends the person to the app in their phone's store: iPhone → App Store,
// Android → Google Play. A computer gets a page with the two store buttons.
// Inside the Journey app itself it never sends anyone to a store — it opens the field app.
export const JOURNEY_APP_STORE_URL = 'https://apps.apple.com/us/app/id6837033337'
export const JOURNEY_PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.ventexiq.journey'
const IOS_STORE_APP_URL = 'itms-apps://apps.apple.com/app/id6837033337'
const ANDROID_STORE_APP_URL = 'intent://details?id=com.ventexiq.journey#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=' + encodeURIComponent(JOURNEY_PLAY_STORE_URL) + ';end'

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'other'
  const ua = navigator.userAgent || ''
  if (/JourneyApp/i.test(ua) || (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.())) return 'app'
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}

export default function GetJourneyApp() {
  const [platform] = useState(detectPlatform)

  useEffect(() => {
    // The store apps' own address schemes open the App Store / Play Store app directly;
    // the https link is the fallback if that doesn't happen.
    if (platform === 'ios') {
      window.location.href = IOS_STORE_APP_URL
      const t = setTimeout(() => { if (!document.hidden) window.location.replace(JOURNEY_APP_STORE_URL) }, 2500)
      return () => clearTimeout(t)
    }
    if (platform === 'android') window.location.replace(ANDROID_STORE_APP_URL)
  }, [platform])

  if (platform === 'app') return <Navigate to="/tech" replace />

  const btn = {
    display: 'block', width: '100%', maxWidth: 300, margin: '0 auto 12px', padding: '14px 18px',
    borderRadius: 12, background: '#0B3041', color: '#fff', textDecoration: 'none',
    fontWeight: 700, fontSize: 17, textAlign: 'center', boxSizing: 'border-box',
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg,#163E64,#0B2545)', fontFamily: 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 20, padding: '32px 24px', maxWidth: 380, width: '100%', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,.25)' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 26, color: '#0B3041' }}>Journey-HVAC</h1>
        <p style={{ margin: '0 0 22px', color: '#475569', fontSize: 15, lineHeight: 1.45 }}>
          {platform === 'other' ? 'Get the Journey-HVAC field app on your phone.' : 'Opening your app store…'}
        </p>
        <a href={JOURNEY_APP_STORE_URL} style={btn}>Download on the App Store</a>
        <a href={JOURNEY_PLAY_STORE_URL} style={btn}>Get it on Google Play</a>
      </div>
    </div>
  )
}
