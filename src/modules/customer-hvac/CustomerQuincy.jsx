import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../../utils/supabase'
import { QuincyAction } from './QuincyBits'
import { useT, useLang, getLang, tr } from './i18n'

const GREETING_EN = "Hi! I'm Quincy \u{1F44B}  Ask me anything about your heating & cooling \u2014 what a noise might be, why it's not cooling, your filters, your plan. I can also book a visit, help with your filters, or explain an estimate for you."

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null

// Quincy sometimes marks a phrase as **bold**; show it bold instead of showing the asterisks.
function withBold(text) {
  return String(text || '').split(/(\*\*[^*]+\*\*)/g).map((part, k) =>
    /^\*\*[^*]+\*\*$/.test(part) ? <b key={k}>{part.slice(2, -2)}</b> : part.replace(/\*\*/g, ''))
}

export default function CustomerQuincy() {
  const nav = useNavigate()
  const loc = useLocation()
  const t = useT(); const lang = useLang()
  const [messages, setMessages] = useState(() => [{ role: 'assistant', content: tr(getLang(), GREETING_EN), greeting: true }])
  // Switching language re-words the greeting if the chat hasn't started yet.
  useEffect(() => { setMessages((m) => (m.length === 1 && m[0].greeting ? [{ ...m[0], content: tr(lang, GREETING_EN) }] : m)) }, [lang])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [listening, setListening] = useState(false)
  const scrollRef = useRef(null)
  const recRef = useRef(null)
  const baseRef = useRef('')

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  useEffect(() => () => { try { recRef.current?.stop() } catch { /* noop */ } }, [])

  // Opened from a "Quincy noticed…" card (e.g. "Please reorder my usual filters.") — ask it once.
  const askedRef = useRef(false)
  useEffect(() => {
    const ask = loc.state?.ask
    if (ask && !askedRef.current) { askedRef.current = true; send(null, ask) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleMic() {
    if (!SR) return
    if (listening) { try { recRef.current?.stop() } catch { /* noop */ } setListening(false); return }
    const rec = new SR()
    recRef.current = rec
    rec.lang = lang === 'es' ? 'es-US' : 'en-US'; rec.interimResults = true; rec.continuous = false
    baseRef.current = input ? input.trim() + ' ' : ''
    rec.onresult = (e) => {
      let txt = ''
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript
      setInput(baseRef.current + txt)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    try { rec.start(); setListening(true) } catch { setListening(false) }
  }

  async function send(e, preset) {
    e?.preventDefault()
    if (listening) { try { recRef.current?.stop() } catch { /* noop */ } setListening(false) }
    const text = (preset ?? input).trim()
    if (!text || sending) return
    setError('')
    const next = [...messages, { role: 'user', content: text }]
    setMessages(next); setInput(''); setSending(true)
    const property_id = typeof localStorage !== 'undefined' ? localStorage.getItem('cp_active_property') : null
    const { data, error: fnErr } = await supabase.functions.invoke('quincy-portal', {
      body: { mode: 'chat', property_id, language: lang, messages: next.filter((m) => !m.greeting).map(({ role, content }) => ({ role, content })) },
    })
    setSending(false)
    if (fnErr || data?.error) { setError(data?.error || fnErr?.message || t('Quincy is having trouble right now. Please try again.')); return }
    setMessages((prev) => [...prev, { role: 'assistant', content: data.reply, action: data.action || null }])
  }

  return (
    <div className="cp-wrap cp-chat">
      <button className="cp-back" onClick={() => nav('/portal')}>‹ {t('Home')}</button>
      <div className="cp-chat-head">
        <img className="cp-chat-logo" src="/quincy-logo.png" alt="Quincy" />
        <div>
          <div className="cp-chat-title">{t('Ask Quincy')}</div>
          <div className="cp-chat-sub">{t('Your AI helper for anything about your home’s air')}</div>
        </div>
      </div>

      <div className="cp-chat-scroll" ref={scrollRef}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: 'contents' }}>
            <div className={'cp-bubble ' + (m.role === 'user' ? 'me' : 'bot')}>{m.role === 'user' ? m.content : withBold(m.content)}</div>
            {m.action && <QuincyAction action={m.action} />}
          </div>
        ))}
        {sending && <div className="cp-bubble bot cp-bubble-typing">{t('Thinking…')}</div>}
        {error && <div className="cp-bubble err">{error}</div>}
      </div>

      <form className="cp-chat-input" onSubmit={send}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? t('Listening…') : t('Ask Quincy…')} disabled={sending} />
        {SR && (
          <button type="button" className={'cp-mic' + (listening ? ' on' : '')} onClick={toggleMic} aria-label={t('Talk to type')} title={t('Talk to type')}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="3" width="6" height="11" rx="3" /><path d="M6 11a6 6 0 0012 0M12 17v4M9 21h6" />
            </svg>
          </button>
        )}
        <button type="submit" disabled={sending || !input.trim()}>{t('Send')}</button>
      </form>

      <button className="cp-btn" style={{ marginTop: 10 }} onClick={() => nav('/portal/schedule')}>{t('Book Service')}</button>
    </div>
  )
}
