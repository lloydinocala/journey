import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import { displayBrandName } from './brand'
import { useT, useLang, locale } from './i18n'

// Refer a Friend — the homeowner's own link. A friend who opens it lands on a short form
// (journey-hvac.app/r/CODE) and becomes a lead for this company. The reward is earned when the
// friend becomes a customer and pays their first invoice, and the company approves it.
const STATUS = {
  new: 'Sent to the office',
  signed_up: 'Now a customer',
  qualified: 'Reward earned',
  not_qualified: "Didn't qualify",
}
const REWARD = { pending: 'Reward being approved', approved: 'Reward approved', paid: 'Reward paid', declined: 'Not approved' }

export default function CustomerRefer({ org }) {
  const nav = useNavigate()
  const t = useT(); const lang = useLang()
  const [info, setInfo] = useState(undefined)
  const [copied, setCopied] = useState(false)
  useEffect(() => { supabase.rpc('portal_referral_info').then(({ data }) => setInfo(data || { enabled: false }), () => setInfo({ enabled: false })) }, [])

  const company = displayBrandName(org?.name) || t('us')
  if (info === undefined) return <div className="cp-wrap"><div className="cp-empty">{t('Loading…')}</div></div>
  if (!info.enabled) {
    return (
      <div className="cp-wrap">
        <button className="cp-back" onClick={() => nav('/portal')}>‹ {t('Home')}</button>
        <h2 className="cp-h2">{t('Refer a Friend')}</h2>
        <div className="cp-card"><p style={{ margin: 0 }}>{t("Referrals aren't open right now. Thanks for thinking of us!")}</p></div>
      </div>
    )
  }
  const amount = `$${Number(info.amount).toLocaleString()}`
  const link = `https://journey-hvac.app/refer/${info.code}`
  const text = t("I use {company} for my AC and they've been great. If you need heating or AC help, here's my link:", { company })
  const full = `${text} ${link}`
  async function share() {
    if (navigator.share) { try { await navigator.share({ title: company, text, url: link }); return } catch (e) { /* cancelled */ } }
    copy()
  }
  function copy() { navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }) }
  const btn = { flex: '1 1 30%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '11px 8px', borderRadius: 12, border: '1px solid #D6E4F0', background: '#fff', fontWeight: 800, fontSize: 14.5, color: '#1F3A5F', textDecoration: 'none' }

  return (
    <div className="cp-wrap">
      <button className="cp-back" onClick={() => nav('/portal')}>‹ {t('Home')}</button>
      <h2 className="cp-h2">{t('Refer a Friend — Get {amount}', { amount })}</h2>
      <div className="cp-card" style={{ marginBottom: 14 }}>
        <p style={{ marginTop: 0, fontSize: 15.5 }}>{t('Know someone who needs heating or air conditioning help? Send them your personal link.')}</p>
        <ol style={{ margin: '0 0 12px', paddingLeft: 20, fontSize: 14.5, lineHeight: 1.55, color: 'var(--muted)' }}>
          <li>{t('Your friend opens your link and tells us what they need.')}</li>
          <li>{t('We take care of them like we take care of you.')}</li>
          <li>{t('When they become a customer and pay their first invoice, you get {amount} once {company} approves it.', { amount, company })}</li>
        </ol>
        <div style={{ display: 'flex', gap: 8 }}>
          <input readOnly value={link} onFocus={(e) => e.target.select()} style={{ flex: 1, minWidth: 0, padding: '11px 12px', border: '1px solid #D6E4F0', borderRadius: 12, fontSize: 14 }} />
          <button className="cp-btn" onClick={copy}>{copied ? '✓ ' + t('Copied') : t('Copy')}</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <a style={btn} href={`sms:?&body=${encodeURIComponent(full)}`}>💬 {t('Text')}</a>
          <a style={btn} href={`https://wa.me/?text=${encodeURIComponent(full)}`} target="_blank" rel="noreferrer">🟢 WhatsApp</a>
          <a style={btn} href={`mailto:?subject=${encodeURIComponent(t('A heating & AC company I trust'))}&body=${encodeURIComponent(full)}`}>✉️ {t('Email')}</a>
        </div>
        {typeof navigator !== 'undefined' && navigator.share && <button className="cp-btn" style={{ width: '100%', marginTop: 10 }} onClick={share}>{t('Share another way…')}</button>}
      </div>

      <div className="cp-card" style={{ marginBottom: 14, textAlign: 'center' }}>
        <div style={{ fontWeight: 800, fontSize: 16 }}>{t('Standing with a friend?')}</div>
        <p style={{ margin: '4px 0 10px', fontSize: 14.5, color: 'var(--muted)' }}>{t("Have them scan this with their phone camera. They'll tell us what they need, get a text from us to book a time, and it counts as your referral.")}</p>
        <img alt={t('Your referral QR code')} width="220" height="220" style={{ borderRadius: 12, border: '1px solid #D6E4F0', padding: 8, background: '#fff' }}
          src={`https://api.qrserver.com/v1/create-qr-code/?size=440x440&margin=10&data=${encodeURIComponent(link)}`} />
      </div>

      <div className="cp-sec">{t('Your referrals')}</div>
      {!info.referrals?.length
        ? <div className="cp-card"><p style={{ margin: 0, color: 'var(--muted)' }}>{t("No referrals yet. When a friend uses your link, you'll see them here.")}</p></div>
        : info.referrals.map((r, i) => (
          <div key={i} className="cp-card" style={{ marginBottom: 10, display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
            <div><b>{r.name}</b><div style={{ fontSize: 13, color: 'var(--muted)' }}>{new Date(r.created_at).toLocaleDateString(locale(lang))}</div></div>
            <div style={{ textAlign: 'right', fontSize: 13.5, fontWeight: 700 }}>
              {r.reward ? `${t(REWARD[r.reward.status] || '')} · $${Number(r.reward.amount).toLocaleString()}` : t(STATUS[r.status] || '')}
            </div>
          </div>
        ))}
    </div>
  )
}
