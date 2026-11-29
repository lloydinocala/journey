import QuincyBadge from './QuincyBadge'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'
import { IconChevronLeft, IconSparkles, IconPhone } from './MobileIcons'
import MobileNav from './MobileNav'
import useQuincyVoice from './useQuincyVoice'

// Single support number for all orgs/licensees (Journey platform support).
// Edit this constant if the number changes — it's not org-specific.
const SUPPORT_PHONE_DISPLAY = '(352) 484-6341'
const SUPPORT_PHONE_TEL = '3524846341'

// Job Card Coach: one tap teaches a section of the job card (Quincy's playbook lives in apollo-chat).
const COACH_CHIPS = [
  ['🧭 Job card, start to finish', 'Train me on the job card from start to finish.'],
  ['🔴🔵 Red & blue', 'Teach me Section 0: what the red and blue colors on the job card mean.'],
  ['1 Before you roll', 'Teach me Section 1 of the job card: Before you roll.'],
  ['2 Clock buttons', 'Teach me Section 2 of the job card: the clock buttons.'],
  ['3 Start Here', 'Teach me Section 3 of the job card: Start Here.'],
  ['4 Estimate', 'Teach me Section 4 of the job card: the Services Estimate.'],
  ['5 Plan offer', 'Teach me Section 5 of the job card: the maintenance plan offer.'],
  ['6 Verify', 'Teach me Section 6 of the job card: doing the work and Verify.'],
  ['7 Payment', 'Teach me Section 7 of the job card: Collect Payment.'],
  ['8 Wrap up', 'Teach me Section 8 of the job card: wrapping up.'],
  ['9 Extras', 'Teach me Section 9 of the job card: the extras.'],
  ['10 On the record', 'Teach me Section 10 of the job card: what is on the record.'],
]

const GREETING = { role: 'assistant', content: "Hi, I'm Quincy. Ask me anything about using Journey, or a general question — I'm here to help." }

export default function TechApollo({ profile }) {
  const navigate = useNavigate()
  const [messages, setMessages] = useState([GREETING])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [supportOpen, setSupportOpen] = useState(false)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [uid, setUid] = useState(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    loadHistory()
  }, [])

  // A question typed or spoken into the Ask Anything bar arrives here and is sent once history loads.
  const location = useLocation()
  const askedRef = useRef(false)
  useEffect(() => {
    const ask = location.state?.ask
    if (loadingHistory || askedRef.current || !ask) return
    askedRef.current = true
    navigate(location.pathname, { replace: true, state: null })
    send(ask)
  }, [loadingHistory]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, sending])

  async function loadHistory() {
    setLoadingHistory(true)
    const { data: userData } = await supabase.auth.getUser()
    const currentUid = userData?.user?.id
    setUid(currentUid)
    if (!currentUid) {
      setLoadingHistory(false)
      return
    }
    const { data } = await supabase
      .from('apollo_messages')
      .select('role, content')
      .eq('user_id', currentUid)
      .order('created_at', { ascending: true })
      .limit(100)
    if (data && data.length > 0) {
      setMessages(data.map((m) => ({ role: m.role, content: m.content })))
    }
    setLoadingHistory(false)
  }

  async function saveMessage(role, content, topic) {
    if (!uid) return null
    const { data } = await supabase
      .from('apollo_messages')
      .insert({
        org_id: profile?.org_id ?? null,
        user_id: uid,
        role,
        content,
        topic: topic || null,
      })
      .select('id')
      .single()
    return data?.id || null
  }

  const voice = useQuincyVoice((heard) => send(heard))

  async function send(rawText) {
    const text = (rawText || '').trim()
    if (!text || sending) return
    setError('')
    const nextMessages = [...messages, { role: 'user', content: text }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)
    const userMessageId = await saveMessage('user', text)

    const { data, error: fnError } = await supabase.functions.invoke('apollo-chat', {
      body: { messages: nextMessages },
    })

    setSending(false)

    if (fnError || data?.error) {
      setError(data?.error || fnError?.message || 'Quincy is having trouble responding right now.')
      return
    }

    setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }])
    saveMessage('assistant', data.reply)
    if (voice.voiceOn) voice.speak(data.reply)
    if (userMessageId && data.topic) {
      await supabase.from('apollo_messages').update({ topic: data.topic }).eq('id', userMessageId)
    }
  }

  function sendMessage(e) {
    e?.preventDefault()
    send(input)
  }

  async function clearConversation() {
    setClearConfirmOpen(false)
    if (uid) {
      await supabase.from('apollo_messages').delete().eq('user_id', uid)
    }
    setMessages([GREETING])
  }

  return (
    <div className="mobile-shell">
      <div className="mobile-header job-detail-header">
        <button className="mobile-back" onClick={() => navigate(-1)}><IconChevronLeft /></button>
        <div className="job-detail-header-text">
          <div className="job-detail-title"><span style={{ marginRight: 7, display: 'inline-flex', verticalAlign: 'middle' }}><QuincyBadge size={22} /></span>Quincy · Operations</div>
          <div className="job-detail-sub">In-app help &amp; support</div>
        </div>
        <button className="mobile-header-action-btn" style={{ marginRight: 6 }} onClick={() => setClearConfirmOpen(true)}>
          Clear
        </button>
        <button className="gps-icon-btn" title="Contact Support" onClick={() => setSupportOpen(true)}>
          <IconPhone />
        </button>
      </div>

      <div className="apollo-scroll" ref={scrollRef}>
        {loadingHistory ? (
          <p style={{ color: 'var(--mist)', textAlign: 'center' }}>Loading conversation…</p>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={'apollo-bubble ' + (m.role === 'user' ? 'apollo-bubble-user' : 'apollo-bubble-assistant')}>
              {m.content}
            </div>
          ))
        )}
        {sending && <div className="apollo-bubble apollo-bubble-assistant apollo-typing">Thinking…</div>}
        {error && <div className="apollo-bubble apollo-bubble-error">{error}</div>}
      </div>

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '6px 12px 2px', WebkitOverflowScrolling: 'touch' }} aria-label="Job card coach">
        {COACH_CHIPS.map(([label, ask]) => (
          <button key={label} type="button" disabled={sending || loadingHistory} onClick={() => send(ask)}
            style={{ flex: '0 0 auto', border: '1px solid var(--border)', background: 'var(--panel)', color: 'var(--paper)', borderRadius: 999, padding: '6px 11px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer' }}>
            {label}
          </button>
        ))}
      </div>
      <form className="apollo-input-row" onSubmit={sendMessage}>
        {voice.supported && (
          <button type="button" title={voice.listening ? 'Listening… tap to stop' : 'Speak to Quincy'}
            onClick={() => (voice.listening ? voice.stopListening() : voice.startListening())}
            disabled={sending || loadingHistory}
            style={{ background: voice.listening ? '#C0392B' : undefined, color: voice.listening ? '#fff' : undefined }}>
            {voice.listening ? '●' : '🎤'}
          </button>
        )}
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={voice.listening ? 'Listening…' : 'Ask Quincy…'}
          disabled={sending || loadingHistory}
        />
        {voice.canSpeak && (
          <button type="button" title={voice.voiceOn ? 'Reading replies aloud — tap to mute' : 'Read replies aloud'}
            onClick={() => { if (voice.voiceOn) { voice.stopSpeaking(); voice.setVoiceOn(false) } else { voice.setVoiceOn(true) } }}>
            {voice.voiceOn ? '🔊' : '🔇'}
          </button>
        )}
        <button type="submit" disabled={sending || loadingHistory || !input.trim()}>Send</button>
      </form>

      <MobileNav profile={profile} />

      {supportOpen && (
        <>
          <div className="support-modal-backdrop" onClick={() => setSupportOpen(false)} />
          <div className="support-modal">
            <div className="support-modal-title">Contact Support</div>
            <p className="support-modal-text">
              There may be a wait to reach a Support Agent by phone. It may be faster to chat with Quincy first.
            </p>
            <p className="support-modal-question">Do you wish to continue this call to a live Support Agent?</p>
            <div className="support-modal-actions">
              <button className="action-btn" style={{ background: '#F0F1F3', color: 'var(--paper)' }} onClick={() => setSupportOpen(false)}>
                Return to Chat
              </button>
              <a
                className="action-btn primary"
                style={{ textAlign: 'center', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                href={`tel:${SUPPORT_PHONE_TEL}`}
                onClick={() => setSupportOpen(false)}
              >
                Place Call — {SUPPORT_PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </>
      )}

      {clearConfirmOpen && (
        <>
          <div className="support-modal-backdrop" onClick={() => setClearConfirmOpen(false)} />
          <div className="support-modal">
            <div className="support-modal-title">Clear Conversation</div>
            <p className="support-modal-text">This deletes your Quincy chat history. This can't be undone.</p>
            <div className="support-modal-actions">
              <button className="action-btn" style={{ background: '#F0F1F3', color: 'var(--paper)' }} onClick={() => setClearConfirmOpen(false)}>
                Cancel
              </button>
              <button className="action-btn primary" style={{ background: '#C0392B' }} onClick={clearConversation}>
                Clear Conversation
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
