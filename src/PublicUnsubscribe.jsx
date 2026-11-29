// Public page behind the "Unsubscribe" link at the bottom of every follow-up (sequence) email.
// One tap opts that email address out of the company's automatic follow-up emails.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from './utils/supabase'

export default function PublicUnsubscribe() {
  const { id } = useParams()
  const [state, setState] = useState({ status: 'working', company: '' })

  useEffect(() => {
    if (id === 'test') { setState({ status: 'test', company: '' }); return }
    supabase.functions.invoke('email-sequences', { body: { action: 'unsubscribe', id } })
      .then(({ data, error }) => setState(error || !data?.ok ? { status: 'error', company: '' } : { status: 'done', company: data.company || '' }))
      .catch(() => setState({ status: 'error', company: '' }))
  }, [id])

  const box = { maxWidth: 460, margin: '80px auto', padding: 28, fontFamily: 'Arial, sans-serif', textAlign: 'center', border: '1px solid #e5e7eb', borderRadius: 12, color: '#1f2937' }
  return (
    <div style={box}>
      {state.status === 'working' && <p>One moment…</p>}
      {state.status === 'done' && (
        <>
          <h2 style={{ marginTop: 0 }}>You're unsubscribed</h2>
          <p>You won't receive any more automatic follow-up emails{state.company ? ` from ${state.company}` : ''}.</p>
          <p style={{ color: '#6b7280', fontSize: 14 }}>You'll still get emails you ask for, like invoices and receipts.</p>
        </>
      )}
      {state.status === 'test' && <p>This is the unsubscribe link from a test email. Nothing was changed.</p>}
      {state.status === 'error' && <p>We couldn't process this link. Reply to the email you received and ask to be removed, and the company will take care of it.</p>}
    </div>
  )
}
