import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'
import OrgPicker from './OrgPicker'
import { viewingOrg } from './utils/viewingOrg'

// Admin → Journey Phone. A company turns its softphone on, picks who gets one, and chooses what happens
// when nobody answers. The phone number itself is assigned by the Journey office (it lives on Journey's
// phone account), so only a super admin can set it here.
const last10 = (s) => String(s || '').replace(/\D/g, '').slice(-10)
const pretty = (s) => { const d = last10(s); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : '' }
const card = { background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: 18, marginBottom: 16 }
const label = { display: 'block', fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 4 }
const input = { padding: '8px 10px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 14 }

export default function JourneyPhoneSettings({ profile }) {
  const isSuper = profile.role === 'super_admin'
  const isAdmin = isSuper || profile.role === 'org_admin'
  const [orgs, setOrgs] = useState([])
  const [org, setOrg] = useState(() => profile.org_id || viewingOrg())
  const [st, setSt] = useState(null)
  const [people, setPeople] = useState([])
  const [on, setOn] = useState(new Set())
  const [status, setStatus] = useState(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (isSuper) supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || []))
    if (isAdmin) supabase.functions.invoke('softphone', { body: { action: 'status' } }).then(({ data }) => setStatus(data || null))
  }, [isSuper, isAdmin])

  useEffect(() => {
    if (!org) return
    setMsg('')
    Promise.all([
      supabase.from('softphone_settings').select('*').eq('org_id', org).maybeSingle(),
      supabase.from('users').select('id, full_name, role, email').eq('org_id', org).eq('is_active', true).order('full_name'),
      supabase.from('softphone_users').select('user_id').eq('org_id', org),
    ]).then(([s, u, o]) => {
      setSt(s.data || { org_id: org, enabled: false, phone_number: '', ring_seconds: 20, no_answer: 'voicemail', forward_number: '', record_calls: false, voicemail_greeting: '' })
      setPeople(u.data || [])
      setOn(new Set((o.data || []).map((r) => r.user_id)))
    })
  }, [org])

  if (!isAdmin) return <div style={{ padding: 24 }}>Only a company admin can change Journey Phone.</div>

  const save = async () => {
    setSaving(true); setMsg('')
    const row = {
      org_id: org, enabled: !!st.enabled, ring_seconds: Math.min(60, Math.max(10, Number(st.ring_seconds) || 20)), no_answer: st.no_answer,
      forward_number: last10(st.forward_number) ? '+1' + last10(st.forward_number) : null, record_calls: !!st.record_calls, voicemail_greeting: (st.voicemail_greeting || '').trim() || null,
    }
    if (isSuper) row.phone_number = last10(st.phone_number) ? '+1' + last10(st.phone_number) : null
    const { error } = await supabase.from('softphone_settings').upsert(row, { onConflict: 'org_id' })
    if (error) { setSaving(false); setMsg('Could not save: ' + error.message); return }
    const { data: cur } = await supabase.from('softphone_users').select('user_id').eq('org_id', org)
    const had = new Set((cur || []).map((r) => r.user_id))
    const add = [...on].filter((id) => !had.has(id)).map((user_id) => ({ org_id: org, user_id }))
    const del = [...had].filter((id) => !on.has(id))
    if (add.length) await supabase.from('softphone_users').insert(add)
    if (del.length) await supabase.from('softphone_users').delete().eq('org_id', org).in('user_id', del)
    setSaving(false); setMsg('Saved. People you switched on see the 📞 Phone button after they refresh Journey.')
  }

  const set = (k, v) => setSt((s) => ({ ...s, [k]: v }))

  return (
    <div style={{ padding: 24, maxWidth: 860 }}>
      <h1 style={{ margin: '0 0 4px' }}>Journey Phone</h1>
      <p style={{ marginTop: 0, color: '#475569' }}>
        Make and take calls on your company number right inside Journey: a keypad on the screen, a headset or the computer's microphone,
        and every call saved to the customer's record. Each person you switch on gets the 📞 Phone button in the top bar.
      </p>
      {isSuper && <div style={{ marginBottom: 16 }}><OrgPicker orgs={orgs} value={org} onChange={setOrg} /></div>}

      {status && !status.ready && (
        <div style={{ ...card, background: '#FFFBEB', borderColor: '#FDE68A' }}>
          <b>Setup isn't finished.</b> Journey Phone can't make calls until the Journey office finishes connecting the phone account
          {isSuper && <> (missing: {[!status.account && 'account ID', !status.auth_token && 'auth token', !status.api_key && 'API key', !status.twiml_app && 'TwiML app'].filter(Boolean).join(', ')})</>}.
        </div>
      )}

      {st && (
        <>
          <div style={card}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 16 }}>
              <input type="checkbox" checked={!!st.enabled} onChange={(e) => set('enabled', e.target.checked)} style={{ width: 18, height: 18 }} />
              Turn on Journey Phone for this company
            </label>
            <div style={{ marginTop: 14 }}>
              <span style={label}>Company phone number</span>
              {isSuper
                ? <input value={st.phone_number || ''} onChange={(e) => set('phone_number', e.target.value)} placeholder="(352) 555-0100" style={input} />
                : <div style={{ fontSize: 15 }}>{pretty(st.phone_number) || <span style={{ color: '#64748B' }}>Not assigned yet. Ask the Journey office for a number, or to move your existing number over.</span>}</div>}
              {isSuper && <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>A number on Journey's phone account. Point its Voice webhook to {status?.voice_url_incoming || '…/softphone?step=in'} (POST).</div>}
            </div>
          </div>

          <div style={card}>
            <h3 style={{ margin: '0 0 6px' }}>Who gets a phone</h3>
            <p style={{ margin: '0 0 10px', color: '#475569', fontSize: 13.5 }}>Incoming calls ring everyone checked here who is signed in; the first person to answer gets the call. Everyone checked can call out.</p>
            {people.map((u) => (
              <label key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid #F1F5F9' }}>
                <input type="checkbox" checked={on.has(u.id)} onChange={(e) => setOn((s) => { const n = new Set(s); if (e.target.checked) n.add(u.id); else n.delete(u.id); return n })} />
                <span style={{ fontWeight: 700 }}>{u.full_name}</span>
                <span style={{ color: '#64748B', fontSize: 12.5 }}>{u.role === 'org_admin' ? 'Admin' : u.role === 'csr' ? 'Office' : u.role === 'tech' ? 'Technician' : u.role}</span>
              </label>
            ))}
          </div>

          <div style={card}>
            <h3 style={{ margin: '0 0 10px' }}>When a call comes in</h3>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <div>
                <span style={label}>Ring for</span>
                <select value={st.ring_seconds} onChange={(e) => set('ring_seconds', Number(e.target.value))} style={input}>
                  {[15, 20, 25, 30, 45].map((n) => <option key={n} value={n}>{n} seconds (about {Math.round(n / 5)} rings)</option>)}
                </select>
              </div>
              <div>
                <span style={label}>If nobody answers</span>
                <select value={st.no_answer} onChange={(e) => set('no_answer', e.target.value)} style={input}>
                  <option value="voicemail">Take a voicemail</option>
                  <option value="forward">Forward to another phone</option>
                </select>
              </div>
              {st.no_answer === 'forward' && (
                <div>
                  <span style={label}>Forward to</span>
                  <input value={st.forward_number || ''} onChange={(e) => set('forward_number', e.target.value)} placeholder="Cell number" style={input} />
                </div>
              )}
            </div>
            {st.no_answer === 'voicemail' && (
              <div style={{ marginTop: 12 }}>
                <span style={label}>Voicemail greeting (optional)</span>
                <textarea value={st.voicemail_greeting || ''} onChange={(e) => set('voicemail_greeting', e.target.value)} rows={2} placeholder="Leave blank for: You've reached [company]. We can't take your call right now…" style={{ ...input, width: '100%', boxSizing: 'border-box' }} />
              </div>
            )}
          </div>

          <div style={card}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800 }}>
              <input type="checkbox" checked={!!st.record_calls} onChange={(e) => set('record_calls', e.target.checked)} />
              Record calls
            </label>
            <p style={{ margin: '6px 0 0', color: '#475569', fontSize: 13.5 }}>
              Recordings are saved with each call so you can play them back. When this is on, callers hear "This call may be recorded" before
              they're connected. Florida and several other states require everyone on a call to know it's being recorded.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" onClick={save} disabled={saving} style={{ background: '#1E5B94', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 22px', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>{saving ? 'Saving…' : 'Save'}</button>
            {msg && <span style={{ color: msg.startsWith('Could') ? '#B91C1C' : '#15803D', fontWeight: 600 }}>{msg}</span>}
          </div>
        </>
      )}
    </div>
  )
}
