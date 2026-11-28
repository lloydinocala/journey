import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import NotifySettings from './NotifySettings'
import { displayBrandName } from './brand'
import { useT, LangToggle } from './i18n'

// "Edit Personal Info". Customers may update their own contact details; name,
// address and billing identity stay office-managed (they anchor service and
// invoicing), so those are shown read-only with a note to call.
export default function CustomerProfile({ customer, properties, org }) {
  const nav = useNavigate()
  const t = useT()
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [delStep, setDelStep] = useState(0) // 0 closed · 1 asking to confirm
  const [delBusy, setDelBusy] = useState(false)
  const [delErr, setDelErr] = useState('')

  useEffect(() => {
    let live = true
    supabase.from('customers')
      .select('display_name, first_name, last_name, spouse_name, primary_phone, secondary_phone, email_1, email_2')
      .eq('id', customer.id).maybeSingle()
      .then(({ data }) => { if (live && data) setForm(data) })
    return () => { live = false }
  }, [customer.id])

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setSaved(false) }

  async function save() {
    setBusy(true); setError('')
    const { error: err } = await supabase.rpc('update_customer_contact', {
      p_primary_phone: form.primary_phone || '',
      p_secondary_phone: form.secondary_phone || '',
      p_email_1: form.email_1 || '',
      p_email_2: form.email_2 || '',
      p_spouse_name: form.spouse_name || '',
    })
    setBusy(false)
    if (err) { setError(err.message); return }
    setSaved(true)
  }

  // App-store requirement: customers can delete the sign-in they created, from inside the app.
  async function deleteAccount() {
    setDelBusy(true); setDelErr('')
    const { error: err } = await supabase.rpc('delete_my_customer_account')
    if (err) { setDelBusy(false); setDelErr(err.message); return }
    try { localStorage.removeItem('cp_brand'); localStorage.removeItem('cp_active_property') } catch (_) {}
    await supabase.auth.signOut()
  }

  if (!form) return <div className="cp-wrap"><div className="cp-empty">{t('Loading your info…')}</div></div>

  const fullName = [form.first_name, form.last_name].filter(Boolean).join(' ') || form.display_name || '—'
  const prop = properties[0]

  return (
    <div className="cp-wrap">
      <button className="cp-back" onClick={() => nav('/portal')}>‹ {t('Home')}</button>
      <h2 className="cp-h2">{t('Edit Personal Info')}</h2>
      <p className="cp-lead">{t('Keep your contact details current so we can always reach you.')}</p>

      <div className="cp-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div><div className="cp-label" style={{ marginTop: 0 }}>{t('Language')}</div><div className="cp-note" style={{ margin: 0 }}>{t('The app, Quincy and our messages in your language.')}</div></div>
        <LangToggle />
      </div>


      <div className="cp-card">
        <div className="cp-label" style={{ marginTop: 0 }}>{t('Name')}</div>
        <div style={{ fontSize: 15, fontWeight: 600 }}>{fullName}</div>
        {prop && (
          <>
            <div className="cp-label">{t('Address')}</div>
            <div style={{ fontSize: 15 }}>
              {[prop.street_address, prop.unit].filter(Boolean).join(' ')}<br />
              {[prop.city, prop.state].filter(Boolean).join(', ')} {prop.zip}
            </div>
          </>
        )}
        <p className="cp-note">{t('To change your name or service address, give the office a call — those keep your service and billing in sync.')}</p>
      </div>

      <div className="cp-card">
        <div className="cp-label" style={{ marginTop: 0 }}>{t('Spouse / partner name')}</div>
        <input className="cp-input" value={form.spouse_name || ''} onChange={e => set('spouse_name', e.target.value)} placeholder={t('Optional')} />

        <div className="cp-label">{t('Primary phone')}</div>
        <input className="cp-input" type="tel" inputMode="tel" value={form.primary_phone || ''} onChange={e => set('primary_phone', e.target.value)} />

        <div className="cp-label">{t('Alternate phone')}</div>
        <input className="cp-input" type="tel" inputMode="tel" value={form.secondary_phone || ''} onChange={e => set('secondary_phone', e.target.value)} placeholder={t('Optional')} />

        <div className="cp-label">{t('Email')}</div>
        <input className="cp-input" type="email" inputMode="email" value={form.email_1 || ''} onChange={e => set('email_1', e.target.value)} />

        <div className="cp-label">{t('Alternate email')}</div>
        <input className="cp-input" type="email" inputMode="email" value={form.email_2 || ''} onChange={e => set('email_2', e.target.value)} placeholder={t('Optional')} />
      </div>

      {error && <div className="cp-err">{error}</div>}
      {saved && <div className="cp-card" style={{ borderLeft: '4px solid var(--go)' }}>{t('Saved — thank you!')}</div>}
      <div style={{ height: 6 }} />
      <button className="cp-btn" onClick={save} disabled={busy}>{busy ? t('Saving…') : t('Save changes')}</button>
      <p className="cp-note">
        {t('Heads up: your email is also how you sign in. If you change it, use the new address next time you log in.')}
      </p>

      <div style={{ height: 22 }} />
      <NotifySettings mode="settings" brandName={displayBrandName(org?.name)} onOpenUrl={(url) => nav(url)} />

      <div className="cp-card" style={{ marginTop: 28, borderLeft: '4px solid var(--danger)' }}>
        <div className="cp-label" style={{ marginTop: 0 }}>{t('Delete my account')}</div>
        {delStep === 0 ? (
          <>
            <p className="cp-note" style={{ marginTop: 4 }}>
              {t('Removes your sign-in for this app. Your service history stays with your service company, as part of their business records.')}
            </p>
            <button className="cp-btn ghost" style={{ color: 'var(--danger)' }} onClick={() => setDelStep(1)}>{t('Delete my account')}</button>
          </>
        ) : (
          <>
            <p className="cp-note" style={{ marginTop: 4 }}><b>{t('Are you sure?')}</b> {t("You'll be signed out, and this can't be undone.")}</p>
            {delErr && <div className="cp-err">{delErr}</div>}
            <button className="cp-btn" style={{ background: 'var(--danger)' }} onClick={deleteAccount} disabled={delBusy}>
              {delBusy ? t('Deleting…') : t('Yes, delete my account')}
            </button>
            <div style={{ height: 8 }} />
            <button className="cp-btn ghost" onClick={() => { setDelStep(0); setDelErr('') }} disabled={delBusy}>{t('Cancel')}</button>
          </>
        )}
      </div>
    </div>
  )
}
