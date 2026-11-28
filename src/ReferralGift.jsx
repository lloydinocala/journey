// Top-bar 🎁 for a subscriber's admin: "Refer a shop, you both get $200". A dot shows until they've
// seen it; the first time, the note opens by itself once. Hidden for the Journey office and when the
// Journey office has paused the program.
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'
const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'

const money = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })

export default function ReferralGift({ profile }) {
  const [prog, setProg] = useState(null)
  const [orgName, setOrgName] = useState('')
  const [open, setOpen] = useState(false)
  const key = `journey_ref_gift_seen_${profile?.id || ''}`
  const [seen, setSeen] = useState(() => { try { return !!localStorage.getItem(key) } catch (e) { return true } })
  const wrap = useRef(null)
  const navigate = useNavigate()
  const show = profile?.role === 'org_admin' && profile?.org_id && profile.org_id !== JOURNEY_ORG

  useEffect(() => {
    if (!show) return
    supabase.from('referral_program').select('shop_enabled, shop_reward_referrer, shop_reward_new_shop').eq('id', 1).maybeSingle().then(({ data }) => setProg(data))
    supabase.from('organizations').select('name, dba_name').eq('id', profile.org_id).maybeSingle().then(({ data }) => setOrgName(data?.dba_name || data?.name || ''))
  }, [show, profile?.org_id])
  useEffect(() => {
    // First time only: open the note once, a moment after the screen settles.
    if (show && prog?.shop_enabled && !seen) { const t = setTimeout(() => setOpen(true), 1500); return () => clearTimeout(t) }
  }, [show, prog, seen])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (wrap.current && !wrap.current.contains(e.target)) dismiss() }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  function markSeen() { try { localStorage.setItem(key, '1') } catch (e) { /* ignore */ } setSeen(true) }
  function dismiss() { setOpen(false); markSeen() }

  if (!show || !prog?.shop_enabled) return null
  const both = Number(prog.shop_reward_new_shop) > 0
  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <button type="button" onClick={() => (open ? dismiss() : setOpen(true))} title="Refer a shop"
        style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', background: 'rgba(255,255,255,0.14)', color: '#fff', fontSize: 15, padding: '6px 11px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.28)', cursor: 'pointer' }}>
        <span aria-hidden="true">🎁</span>
        {!seen && <span style={{ position: 'absolute', top: 3, right: 4, width: 9, height: 9, borderRadius: 999, background: '#22C55E', border: '2px solid #1F3A5F' }} />}
      </button>
      {open && (
        <div role="dialog" aria-label="Refer a shop"
          style={{ position: 'absolute', right: 0, top: 'calc(100% + 10px)', width: 300, background: '#fff', color: '#0F172A', borderRadius: 14, boxShadow: '0 12px 32px rgba(15,23,42,0.22)', padding: 16, zIndex: 1000, border: '1px solid #E2E8F0' }}>
          <button onClick={dismiss} aria-label="Close" style={{ position: 'absolute', top: 8, right: 10, border: 'none', background: 'none', fontSize: 18, color: '#64748B', cursor: 'pointer' }}>×</button>
          <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.3, paddingRight: 18 }}>
            New: refer a shop, {both ? `you both get ${money(prog.shop_reward_referrer)}` : `get ${money(prog.shop_reward_referrer)}`}
          </div>
          <p style={{ fontSize: 14, color: '#475569', margin: '8px 0 14px', lineHeight: 1.45 }}>
            Share your link with any HVAC shop you know. When they start paying, {orgName || 'your company'} gets a {money(prog.shop_reward_referrer)} credit
            {both ? ` and they get ${money(prog.shop_reward_new_shop)} off too` : ''}.
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button onClick={dismiss} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#F1F5F9', fontWeight: 700, cursor: 'pointer' }}>Not now</button>
            <button onClick={() => { dismiss(); navigate('/referrals?tab=shop') }} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#1F5F99', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>See how it works</button>
          </div>
        </div>
      )}
    </div>
  )
}
