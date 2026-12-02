import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FieldShell from './FieldShell'
import { supabase } from '../utils/supabase'
import { dayET, fmtTime, fmtPhone, minsSince, isWaiting, loadTeam, markReached } from '../teamDesk/teamDeskData'

// MY DAY — a Journey rep's phone screen: new leads to call now, today's demos, calls that still need an
// outcome, and follow-ups due. "Call" rings the rep's own phone and connects the customer on Journey's
// business line, so the customer always sees Journey's number.
const btn = { minHeight: 44, borderRadius: 10, fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }
const primary = { ...btn, border: 'none', background: '#22C3E6', color: '#0B2545', flex: 1 }
const ghost = { ...btn, border: '1px solid #CBD5E1', background: '#fff', color: '#0F1B2D', fontWeight: 600, padding: '0 12px' }
const box = { background: '#fff', borderRadius: 12, padding: '12px 14px', marginBottom: 10 }
const tag = { fontSize: 12, color: '#475569', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.03em' }

export default function FieldMyDay({ profile }) {
  const navigate = useNavigate()
  const me = profile?.id
  const [data, setData] = useState(null)
  const [settings, setSettings] = useState({})
  const [shift, setShift] = useState(null)       // am I on shift (getting new leads)?
  const [msg, setMsg] = useState('')
  const [needPhone, setNeedPhone] = useState(null)   // lead waiting for the rep's cell number
  const [cell, setCell] = useState('')
  const [, tick] = useState(0)

  const load = async () => {
    const today = dayET()
    const [{ data: leads }, { data: fus }, team] = await Promise.all([
      supabase.from('sales_leads').select('*').eq('owner_id', me).in('status', ['new', 'demo_booked', 'demo_done']).order('created_at', { ascending: false }).limit(200),
      supabase.from('journey_followups').select('*').eq('assigned_to', me).neq('status', 'done').lte('due_date', today).order('due_date'),
      loadTeam(),
    ])
    setSettings(team.settings || {})
    const mine = team.members.find((m) => m.user_id === me)
    setShift(mine ? mine.on_shift : null)
    const L = leads || []
    setData({
      fresh: L.filter(isWaiting),
      demos: L.filter((l) => l.callback_at && dayET(new Date(l.callback_at)) === today && l.callback_status !== 'canceled').sort((a, b) => new Date(a.callback_at) - new Date(b.callback_at)),
      outcome: L.filter((l) => l.first_contact_at && !l.callback_at && (l.status || 'new') === 'new'),
      fus: fus || [],
    })
  }
  useEffect(() => { if (me) load() }, [me])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t) }, [])

  const call = async (l) => {
    setMsg('')
    const { data: r, error } = await supabase.functions.invoke('team-desk-call', { body: { action: 'call', lead_id: l.id } })
    if (r?.error === 'no_phone') { setNeedPhone(l); return }
    if (error || r?.error) { setMsg(r?.error || 'The call could not be started.'); return }
    setMsg(`Journey is calling your phone at ${r.ringing}. Answer it and you'll be connected to ${l.contact_name || 'the customer'}.`)
    load()
  }
  const saveCell = async () => {
    const { data: r } = await supabase.functions.invoke('team-desk-call', { body: { action: 'set_phone', phone: cell } })
    if (r?.error) { setMsg(r.error); return }
    const l = needPhone; setNeedPhone(null); setCell('')
    if (l) call(l)
  }
  const text = async (l) => { await markReached(l.id); window.location.href = `sms:${String(l.phone || '').replace(/\D/g, '').slice(-10)}`; load() }
  const outcome = async (l, kind) => {
    setMsg('')
    const now = new Date().toISOString()
    const stamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })
    const note = (l.notes ? l.notes + '\n' : '') + `${stamp} · ${profile?.full_name || 'Rep'}: ${({ no_answer: 'No answer', interested: 'Interested, follow up', lost: 'Not a fit' })[kind]}`
    if (kind === 'lost') {
      const why = window.prompt('Why is it not a fit? (optional)')
      if (why === null) return
      await supabase.from('sales_leads').update({ status: 'lost', lost_reason: why || null, notes: note, updated_at: now }).eq('id', l.id)
    } else {
      await supabase.from('sales_leads').update({ notes: note, updated_at: now }).eq('id', l.id)
      const due = new Date(Date.now() + (kind === 'no_answer' ? 1 : 2) * 864e5)
      await supabase.from('journey_followups').insert({
        type: 'callback', title: kind === 'no_answer' ? `Try again: ${l.contact_name || 'lead'}` : `Follow up: ${l.contact_name || 'lead'}`,
        due_date: dayET(due), priority: 'normal', status: 'open', sales_lead_id: l.id, contact_name: l.contact_name, company: l.company_name,
        phone: l.phone, email: l.email, source: 'call', assigned_to: me, created_by: me,
      })
    }
    load()
  }
  const done = async (f) => { await supabase.from('journey_followups').update({ status: 'done', done_at: new Date().toISOString() }).eq('id', f.id); load() }

  if (!data) return <FieldShell profile={profile} title="My Day" onBack={() => navigate('/tech/field')}><p className="fa-empty">Loading…</p></FieldShell>
  const goal = settings.contact_minutes || 15
  const nothing = !data.fresh.length && !data.demos.length && !data.outcome.length && !data.fus.length

  return (
    <FieldShell profile={profile} title="My Day" onBack={() => navigate('/tech/field')}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        {[[data.fresh.length, 'To call'], [data.demos.length, 'Demos today'], [data.fus.length + data.outcome.length, 'Follow-ups']].map(([n, l]) => (
          <div key={l} style={{ flex: 1, background: '#0B2545', color: '#fff', borderRadius: 10, padding: '8px 10px' }}><div style={{ fontSize: 22, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 12, color: '#CBD5E1' }}>{l}</div></div>
        ))}
      </div>
      {shift !== null && (
        <label style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44, boxSizing: 'border-box' }}>
          <span><b>{shift ? "I'm on shift" : "I'm off shift"}</b><br /><span style={{ fontSize: 12.5, color: '#475569' }}>{shift ? 'New leads can come to you.' : 'New leads go to someone else.'}</span></span>
          <input type="checkbox" checked={shift} onChange={async () => { await supabase.rpc('team_desk_set_shift', { p_on: !shift }); setShift(!shift) }} style={{ width: 24, height: 24 }} />
        </label>
      )}
      {msg && <div style={{ ...box, background: '#EFF6FF', color: '#1E3A8A', fontSize: 14 }}>{msg}</div>}

      {needPhone && (
        <div style={box}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>What's your cell number?</div>
          <div style={{ fontSize: 13, color: '#475569', marginBottom: 8 }}>Journey rings you there, then connects the customer. They see Journey's number, not yours. You only enter this once.</div>
          <input type="tel" value={cell} onChange={(e) => setCell(e.target.value)} placeholder="(352) 555-0100" aria-label="Your cell number" style={{ width: '100%', minHeight: 44, fontSize: 16, boxSizing: 'border-box', borderRadius: 10, border: '1px solid #CBD5E1', padding: '0 10px' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button type="button" style={primary} onClick={saveCell}>Save and call</button><button type="button" style={ghost} onClick={() => setNeedPhone(null)}>Cancel</button></div>
        </div>
      )}

      {nothing && <p className="fa-empty">Nothing waiting on you right now.</p>}

      {data.fresh.map((l) => {
        const m = minsSince(l.assigned_at || l.created_at)
        const late = m >= (settings.nudge_minutes || 10)
        return (
          <div key={l.id} style={{ ...box, border: `2px solid ${late ? '#B45309' : '#22C3E6'}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b style={{ fontSize: 15 }}>{l.contact_name || 'New lead'}{l.company_name ? ` · ${l.company_name}` : ''}</b><span style={{ background: '#B45309', color: '#fff', borderRadius: 6, padding: '2px 7px', fontSize: 11, fontWeight: 700, alignSelf: 'flex-start' }}>NEW</span></div>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 3 }}>{[l.team_size, (l.language || '').startsWith('es') ? 'Español' : '', fmtPhone(l.phone), l.special_interests].filter(Boolean).join(' · ')}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: late ? '#B45309' : '#0B6E8C', marginTop: 6 }}>{late ? `Waiting ${m} min` : `Call within ${Math.max(0, goal - m)} min`}</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" style={primary} disabled={!l.phone} onClick={() => call(l)}>Call now</button>
              <button type="button" style={ghost} disabled={!l.phone} onClick={() => text(l)}>Text</button>
            </div>
          </div>
        )
      })}

      {data.demos.map((l) => (
        <div key={l.id} style={box}>
          <div style={tag}>{fmtTime(l.callback_at)} · Demo</div>
          <b style={{ fontSize: 15 }}>{l.contact_name || 'Lead'}{l.company_name ? ` · ${l.company_name}` : ''}</b>
          {l.special_interests && <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>Interested in: {l.special_interests}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button type="button" style={primary} disabled={!l.phone} onClick={() => call(l)}>Call for demo</button>
          </div>
        </div>
      ))}

      {data.outcome.map((l) => (
        <div key={l.id} style={box}>
          <div style={tag}>After the call: how did it go?</div>
          <b style={{ fontSize: 15 }}>{l.contact_name || 'Lead'}{l.company_name ? ` · ${l.company_name}` : ''}</b>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 10 }}>
            <button type="button" style={{ ...ghost, borderColor: '#16A34A', background: '#F0FDF4', color: '#166534' }} onClick={() => outcome(l, 'interested')}>Interested</button>
            <button type="button" style={ghost} onClick={() => outcome(l, 'no_answer')}>No answer</button>
            <button type="button" style={ghost} onClick={() => outcome(l, 'lost')}>Not a fit</button>
            <button type="button" style={ghost} onClick={() => call(l)}>Call again</button>
          </div>
          <div style={{ fontSize: 12, color: '#64748B', marginTop: 6 }}>Booking the demo? Use the Sales calendar on the desktop.</div>
        </div>
      ))}

      {data.fus.map((f) => (
        <div key={f.id} style={box}>
          <div style={tag}>Follow-up{f.due_date < dayET() ? ' · overdue' : ''}</div>
          <b style={{ fontSize: 15 }}>{f.title}</b>
          {f.notes && <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>{f.notes}</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            {f.sales_lead_id ? <button type="button" style={ghost} onClick={() => call({ id: f.sales_lead_id, contact_name: f.contact_name })}>Call</button>
              : f.phone && <a href={`tel:${String(f.phone).replace(/\D/g, '').slice(-10)}`} style={{ ...ghost, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Call</a>}
            <button type="button" style={primary} onClick={() => done(f)}>Done</button>
          </div>
        </div>
      ))}
    </FieldShell>
  )
}
