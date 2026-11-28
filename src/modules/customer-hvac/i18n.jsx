import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../utils/supabase'
import { ES } from './i18n-es'

// Customer App language: English / Español. One choice for the whole app.
// Order: the choice made on this phone → the customer's saved choice → the phone's language.
// Text is written in English in the screens and wrapped in t('...'); i18n-es.js holds the Spanish.
const KEY = 'cp_lang'
const subs = new Set()
let current = (() => {
  try { const s = localStorage.getItem(KEY); if (s === 'es' || s === 'en') return s } catch (e) { /* ignore */ }
  return typeof navigator !== 'undefined' && /^es/i.test(navigator.language || '') ? 'es' : 'en'
})()

export function getLang() { return current }
export function setLang(l, { save = true } = {}) {
  if (l !== 'en' && l !== 'es') return
  current = l
  try { localStorage.setItem(KEY, l) } catch (e) { /* ignore */ }
  try { document.documentElement.lang = l } catch (e) { /* ignore */ }
  subs.forEach((f) => f(l))
  // Remember it on the customer record too (so a new phone, texts and the office know).
  if (save) supabase.rpc('portal_set_language', { p_lang: l }).then(() => {}, () => {})
}
// Adopt the customer's saved language when this phone hasn't chosen one yet.
export function adoptSavedLang(saved) {
  let chosen = null
  try { chosen = localStorage.getItem(KEY) } catch (e) { /* ignore */ }
  if (!chosen && (saved === 'es' || saved === 'en') && saved !== current) setLang(saved, { save: false })
}

const fill = (s, v) => (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m)) : s)
export function tr(lang, s, v) { return fill(lang === 'es' ? (ES[s] ?? s) : s, v) }

export function useLang() {
  const [l, setL] = useState(current)
  useEffect(() => { subs.add(setL); return () => { subs.delete(setL) } }, [])
  return l
}
// t('Text with {name}', { name }) — English in, the chosen language out.
export function useT() {
  const l = useLang()
  return useCallback((s, v) => tr(l, s, v), [l])
}
export const locale = (l) => (l === 'es' ? 'es-US' : 'en-US')

export function LangToggle({ className = '', style }) {
  const l = useLang()
  return (
    <div className={'cp-lang ' + className} style={style} role="group" aria-label="Language / Idioma">
      <button type="button" className={l === 'en' ? 'on' : ''} aria-pressed={l === 'en'} onClick={() => setLang('en')}>EN</button>
      <button type="button" className={l === 'es' ? 'on' : ''} aria-pressed={l === 'es'} onClick={() => setLang('es')}>ES</button>
    </div>
  )
}
