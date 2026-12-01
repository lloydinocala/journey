import { createClient } from '@supabase/supabase-js'
import { offlineFetch, setAuthSource } from '../native/offline'

const supabaseUrl = 'https://gatndtsmjrxdgxquvydw.supabase.co'
const supabaseKey = 'sb_publishable_n9IwxZ46elew_qnLNYFNcA_z0SWP70y'
export const SUPABASE_URL = supabaseUrl
export const SUPABASE_KEY = supabaseKey

// offlineFetch keeps the Field App working in low-signal areas (see native/offline.js).
// Office (desktop) pages pass straight through to the network as before.
// Password reset / invite links. The link signs the person in and marks the address with
// type=recovery, but Supabase wipes that mark from the address as it signs them in, and the
// page can also reload right after (a new version taking over). Either way the app forgot it
// was a reset and dropped the person at sign-in or into the app without a new password.
// Remember it for this tab until the new password is saved.
const RESET_KEY = 'journey_pw_reset'
try { if (/type=(recovery|invite)/.test(window.location.hash)) sessionStorage.setItem(RESET_KEY, '1') } catch { /* private mode */ }
export function pendingPasswordReset() { try { return sessionStorage.getItem(RESET_KEY) === '1' } catch { return false } }
export function clearPasswordReset() { try { sessionStorage.removeItem(RESET_KEY) } catch { /* ignore */ } }

export const supabase = createClient(supabaseUrl, supabaseKey, { global: { fetch: (...a) => offlineFetch(...a) } })

// Registered before anything else so Supabase's own reset signal is never missed.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') { try { sessionStorage.setItem(RESET_KEY, '1') } catch { /* ignore */ } }
  if (event === 'SIGNED_OUT') clearPasswordReset()
})

setAuthSource(async () => {
  try { const { data } = await supabase.auth.getSession(); return data?.session?.access_token || null } catch { return null }
}, supabaseKey)
