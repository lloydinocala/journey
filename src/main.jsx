// Must load first: lets the mic buttons use Android's voice input inside the store app.
import './native/speechPolyfill'
// Store apps: answer location requests from the native engine (no second permission prompt).
import './native/geoShim'
import './index.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

import PrefetchRunner from './native/PrefetchRunner'
import { Capacitor } from '@capacitor/core'

// Store apps: the screens are packed inside the app and kept current by Capgo live updates.
// They open on the Field App, and tell the updater this version started fine (otherwise it
// rolls back to the last good version).
const NATIVE = (() => { try { return Capacitor.isNativePlatform() } catch { return false } })()
if (NATIVE && !/[?&]journeyPrefetch=1/.test(window.location.search)) {
  if (window.location.pathname === '/' || window.location.pathname === '/index.html') window.history.replaceState(null, '', '/tech')
  import('@capgo/capacitor-updater').then(({ CapacitorUpdater }) => CapacitorUpdater.notifyAppReady()).catch(() => {})
}

// "Load my day" frame (native/PrefetchHost): render only the prefetcher, never the full app,
// and make sure nothing in it can ask for location or send anything.
const PREFETCH = /[?&]journeyPrefetch=1/.test(window.location.search)
if (PREFETCH) {
  try {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition() {}, watchPosition() { return 0 }, clearWatch() {} } })
    const realFetch = window.fetch.bind(window)
    window.fetch = (input, init = {}) => {
      const m = (init.method || (typeof input !== 'string' && input?.method) || 'GET').toUpperCase()
      if (m !== 'GET' && m !== 'HEAD') return Promise.resolve(new Response('null', { status: 200, headers: { 'content-type': 'application/json' } }))
      return realFetch(input, init)
    }
    window.alert = () => {}; window.confirm = () => false; window.open = () => null
  } catch { /* ignore */ }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  PREFETCH ? <PrefetchRunner /> : (
    <React.StrictMode>
      <App />
    </React.StrictMode>
  ),
)

// --- PWA: auto-update — make sure a new deploy always reaches the OPEN tab ---
import { registerSW } from 'virtual:pwa-register'

// THE KEY FIX: reload the page the instant a new service worker takes control,
// so the tab runs the freshly-deployed code instead of the stale cached bundle
// it was showing. Guarded so it does NOT fire on the very first install (no prior
// controller) and cannot loop (refreshing latch).
if (!PREFETCH && !NATIVE && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller
  let refreshing = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing || !hadController) return
    // Never reload in the middle of a password-reset or invite sign-in: the reload can land
    // before the session is saved, sending the person back to sign-in with nothing changed.
    // The new version loads on the next visit instead.
    try { if (/access_token=|type=(recovery|invite)/.test(window.location.hash) || sessionStorage.getItem('journey_pw_reset') === '1') return } catch { /* ignore */ }
    refreshing = true
    window.location.reload()
  })
}

// Belt-and-suspenders version check: the SW auto-update lifecycle is flaky in
// practice (a normal refresh serves the cached bundle). This compares the running
// build to the deployed index.html directly; on a mismatch it force-unregisters
// the worker + clears caches + reloads — guaranteeing the newest code loads.
const BUILD_ID = __BUILD_ID__
let __updating = false
async function forceUpdate() {
  if (__updating) return
  __updating = true
  try {
    if ('serviceWorker' in navigator) {
      const rs = await navigator.serviceWorker.getRegistrations()
      // A worker holding a phone-notification subscription is updated, not removed —
      // unregistering it would silently switch that phone's notifications off.
      await Promise.all(rs.map(async (r) => {
        let sub = null
        try { sub = await r.pushManager?.getSubscription() } catch (e) { /* ignore */ }
        return sub ? r.update() : r.unregister()
      }))
    }
    if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))) }
  } catch (e) { /* ignore */ }
  window.location.reload()
}
function resetInProgress() {
  try { return /access_token=|type=(recovery|invite)/.test(window.location.hash) || sessionStorage.getItem('journey_pw_reset') === '1' } catch { return false }
}
async function checkVersion() {
  if (PREFETCH || NATIVE || !BUILD_ID || __updating) return
  // Don't swap versions while someone is setting a password from a reset or invite link.
  if (resetInProgress()) return
  try {
    // Fetch version.json, which is deliberately NOT precached, so the service
    // worker can't hand us a stale build number (the old index.html check could
    // read the SW's own cached copy and never notice a new deploy).
    const res = await fetch('/version.json?t=' + Date.now(), { cache: 'no-store' })
    if (!res.ok) return
    const { build: deployed } = await res.json()
    if (deployed && String(deployed) !== String(BUILD_ID)) forceUpdate()
  } catch (e) { /* offline / ignore */ }
}
window.addEventListener('focus', checkVersion)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkVersion() })
setInterval(checkVersion, 60 * 1000)

const updateSW = (PREFETCH || NATIVE) ? null : registerSW({
  immediate: true,
  onNeedRefresh() { if (!resetInProgress()) updateSW && updateSW(true) },   // new version available -> update + reload (not mid password reset)
  onRegisteredSW(swUrl, r) {
    if (!r) return
    const check = () => { r.update().catch(() => {}) }
    setInterval(check, 60 * 1000)                        // check every 60s while open
    window.addEventListener('focus', check)              // and the moment the tab regains focus
    document.addEventListener('visibilitychange', () => {// and when it becomes visible again
      if (document.visibilityState === 'visible') check()
    })
  },
})

