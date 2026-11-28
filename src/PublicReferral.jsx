import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './utils/supabase'

// Public friend page for a customer referral — no login. Reached at /refer/:code from the link a
// homeowner shared out of their Customer App. The friend's request becomes a lead on the company's
// Lead Board (source: Referral). English / Español toggle; starts in Spanish for Spanish browsers.
const T = {
  en: {
    loading: 'Loading…', bad: "This link isn't working.", referred: (n) => `${n} thinks you'll like us`,
    intro: (c) => `${c} takes care of heating and air conditioning for ${'{n}'} — and would be glad to help you too.`,
    need: 'Tell us what you need and we’ll reach out.', name: 'Your name', phone: 'Mobile phone', email: 'Email (optional)',
    address: 'Address of the home (optional)', note: 'What do you need help with? (optional)', send: 'Send to', sending: 'Sending…',
    thanks: 'Thank you!', thanksBody: (c) => `${c} has your request and will contact you soon.`, texted: (c) => `${c} has your request — we just sent you a text. Reply to it with a day and time that works, and we'll get you scheduled.`, already: (c) => `It looks like you're already a customer of ${c}. We'll be in touch!`,
    call: 'Prefer to call?', consent: 'By sending, you agree to be contacted by phone, text or email about your request.',
  },
  es: {
    loading: 'Cargando…', bad: 'Este enlace no funciona.', referred: (n) => `${n} cree que le vamos a gustar`,
    intro: (c) => `${c} se encarga de la calefacción y el aire acondicionado de ${'{n}'} — y con gusto le ayudamos a usted también.`,
    need: 'Díganos qué necesita y nos comunicaremos con usted.', name: 'Su nombre', phone: 'Teléfono celular', email: 'Correo electrónico (opcional)',
    address: 'Dirección de la casa (opcional)', note: '¿En qué le podemos ayudar? (opcional)', send: 'Enviar a', sending: 'Enviando…',
    thanks: '¡Gracias!', thanksBody: (c) => `${c} recibió su solicitud y se comunicará con usted pronto.`, texted: (c) => `${c} recibió su solicitud — le acabamos de enviar un mensaje de texto. Respóndalo con el día y la hora que le convengan y le agendamos.`, already: (c) => `Parece que usted ya es cliente de ${c}. ¡Pronto nos comunicamos!`,
    call: '¿Prefiere llamar?', consent: 'Al enviar, acepta que le contactemos por teléfono, mensaje de texto o correo sobre su solicitud.',
  },
}

export default function PublicReferral() {
  const { code } = useParams()
  const [lang, setLang] = useState(() => {
    try { const s = localStorage.getItem('cp_lang'); if (s === 'es' || s === 'en') return s } catch (e) { /* ignore */ }
    return typeof navigator !== 'undefined' && /^es/i.test(navigator.language || '') ? 'es' : 'en'
  })
  const [info, setInfo] = useState(null)
  const [err, setErr] = useState('')
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', note: '', website: '' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const t = T[lang]

  useEffect(() => {
    supabase.functions.invoke('referral-hub', { body: { action: 'lookup', code } }).then(async ({ data, error }) => {
      let m = data?.error
      if (error && !m) { try { m = (await error.context?.json?.())?.error } catch (e) { /* ignore */ } }
      if (m || !data?.ok || data.program !== 'customer') setErr(m || T.en.bad); else setInfo(data)
    })
  }, [code])

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { data, error } = await supabase.functions.invoke('referral-hub', { body: { action: 'refer', code, lang, ...f } })
    let m = data?.error
    if (error && !m) { try { m = (await error.context?.json?.())?.error } catch (x) { /* ignore */ } m = m || error.message }
    setBusy(false)
    if (m) setErr(m); else setDone(data?.already ? 'already' : data?.texted ? 'texted' : 'ok')
  }

  const color = info?.color || '#1F5F99'
  const page = { minHeight: '100vh', background: '#F1F6FB', fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif', color: '#0F172A', padding: '18px 14px 40px' }
  const card = { maxWidth: 480, margin: '0 auto', background: '#fff', borderRadius: 18, boxShadow: '0 6px 24px rgba(15,23,42,0.08)', padding: 22 }
  const inp = { width: '100%', padding: '12px 13px', border: '1px solid #CBD5E1', borderRadius: 12, fontSize: 16, fontFamily: 'inherit', boxSizing: 'border-box', marginTop: 4 }
  const lab = { display: 'block', fontWeight: 700, fontSize: 14, marginTop: 12 }

  return (
    <div style={page}>
      <div style={{ maxWidth: 480, margin: '0 auto 10px', display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
        {['en', 'es'].map((l) => (
          <button key={l} onClick={() => setLang(l)} style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid #CBD5E1', background: lang === l ? color : '#fff', color: lang === l ? '#fff' : '#334155', fontWeight: 800, cursor: 'pointer' }}>
            {l === 'en' ? 'English' : 'Español'}
          </button>
        ))}
      </div>
      <div style={card}>
        {!info && !err && <p>{t.loading}</p>}
        {err && !info && <p style={{ fontWeight: 700 }}>{err}</p>}
        {info && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              {info.logo && <img src={info.logo} alt="" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover' }} />}
              <div style={{ fontWeight: 800, fontSize: 19, color }}>{info.company}</div>
            </div>
            {done ? (
              <>
                <h1 style={{ fontSize: 24, margin: '6px 0' }}>{t.thanks}</h1>
                <p style={{ fontSize: 16, color: '#334155' }}>{done === 'already' ? t.already(info.company) : done === 'texted' ? t.texted(info.company) : t.thanksBody(info.company)}</p>
              </>
            ) : (
              <form onSubmit={submit}>
                <h1 style={{ fontSize: 23, margin: '0 0 6px', lineHeight: 1.25 }}>{t.referred(info.referrer)}</h1>
                <p style={{ fontSize: 15.5, color: '#334155', margin: '0 0 6px' }}>{t.intro(info.company).replace('{n}', info.referrer)}</p>
                {info.message && <p style={{ fontSize: 15, color: '#334155', fontStyle: 'italic', margin: '6px 0' }}>“{info.message}”</p>}
                <p style={{ fontSize: 15, fontWeight: 700, margin: '12px 0 0' }}>{t.need}</p>
                <label style={lab}>{t.name}<input style={inp} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required /></label>
                <label style={lab}>{t.phone}<input style={inp} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} type="tel" autoComplete="tel" required /></label>
                <label style={lab}>{t.email}<input style={inp} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} type="email" autoComplete="email" /></label>
                <label style={lab}>{t.address}<input style={inp} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} autoComplete="street-address" /></label>
                <label style={lab}>{t.note}<textarea style={{ ...inp, minHeight: 80 }} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
                <input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} aria-hidden="true" />
                {err && <p style={{ color: '#B42318', fontWeight: 700 }}>{err}</p>}
                <button type="submit" disabled={busy} style={{ width: '100%', marginTop: 16, padding: '14px', borderRadius: 14, border: 'none', background: color, color: '#fff', fontWeight: 800, fontSize: 17, cursor: 'pointer' }}>
                  {busy ? t.sending : `${t.send} ${info.company}`}
                </button>
                <p style={{ fontSize: 12, color: '#64748B', marginTop: 10 }}>{t.consent}</p>
                {info.phone && <p style={{ fontSize: 14, marginTop: 8 }}>{t.call} <a href={`tel:${String(info.phone).replace(/[^\d+]/g, '')}`} style={{ color, fontWeight: 800 }}>{info.phone}</a></p>}
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
