// In the store apps, location comes from the native location engine (Transistorsoft), which the
// tech already allowed. Without this, the web view asks again ("… would like to use your
// location") whenever a screen reads the GPS — clock in/out, arrival detection, etc.
// Browsers are left alone.
import { Capacitor } from '@capacitor/core'

function toPosition(loc) {
  const c = loc?.coords || {}
  return {
    coords: {
      latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy ?? 0,
      altitude: c.altitude ?? null, altitudeAccuracy: c.altitude_accuracy ?? null,
      heading: c.heading ?? null, speed: c.speed ?? null,
    },
    timestamp: loc?.timestamp ? Date.parse(loc.timestamp) || Date.now() : Date.now(),
  }
}
const geoError = (code = 2, message = 'Location unavailable') => ({ code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 })

let bgp = null
const bg = () => (bgp = bgp || import('@transistorsoft/capacitor-background-geolocation').then((m) => m.default || m.BackgroundGeolocation))

try {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BackgroundGeolocation') && typeof navigator !== 'undefined') {
    // Fallback: if the native engine stops answering (for example its license lapses), use the
    // phone's ordinary location service instead, so clock-in, arrival and On My Way keep working.
    // Permission denials (code 1) are passed through as-is; anything else switches to the fallback.
    const orig = navigator.geolocation
    let useOrig = false
    const fellBack = () => { useOrig = true }
    const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(408), ms))])
    const watches = new Map()
    let nextId = 1
    const shim = {
      getCurrentPosition(ok, fail, opts = {}) {
        if (useOrig && orig) return orig.getCurrentPosition(ok, fail, opts)
        const wait = (opts.timeout || 15000) + 5000
        withTimeout(bg().then((BG) => BG.getCurrentPosition({
          samples: 1, persist: false,
          timeout: Math.max(1, Math.round((opts.timeout || 15000) / 1000)),
          maximumAge: opts.maximumAge ?? 30000,
          desiredAccuracy: opts.enableHighAccuracy === false ? 100 : -1,
        })), wait).then((loc) => ok && ok(toPosition(loc)), (code) => {
          if (code === 1) return fail && fail(geoError(1))
          fellBack()
          if (orig) orig.getCurrentPosition(ok, fail, opts)
          else if (fail) fail(geoError(code === 408 ? 3 : 2))
        })
      },
      watchPosition(ok, fail, opts = {}) {
        const id = nextId++
        const toOrig = () => {
          fellBack()
          if (!watches.has(id) || !orig) return fail && fail(geoError(2))
          const cur = watches.get(id)
          try { if (cur && typeof cur.remove === 'function') cur.remove() } catch { /* ignore */ }
          watches.set(id, { origId: orig.watchPosition(ok, fail, opts) })
        }
        watches.set(id, null)
        if (useOrig) { toOrig(); return id }
        let got = false
        bg().then((BG) => {
          if (!watches.has(id)) return
          const sub = BG.watchPosition({ interval: 5000, persist: false, desiredAccuracy: opts.enableHighAccuracy === false ? 100 : -1 },
            (loc) => { got = true; ok && ok(toPosition(loc)) }, () => toOrig())
          watches.set(id, sub)
        }).catch(() => toOrig())
        // No fix from the native engine within 30 seconds: switch this watch to the fallback.
        setTimeout(() => { if (!got && watches.has(id) && !(watches.get(id) || {}).origId) toOrig() }, 30000)
        return id
      },
      clearWatch(id) {
        const sub = watches.get(id)
        watches.delete(id)
        try {
          if (sub && sub.origId != null && orig) orig.clearWatch(sub.origId)
          else if (sub && typeof sub.remove === 'function') sub.remove()
        } catch { /* ignore */ }
      },
    }
    Object.defineProperty(navigator, 'geolocation', { value: shim, configurable: true })
  }
} catch { /* not in the app */ }
