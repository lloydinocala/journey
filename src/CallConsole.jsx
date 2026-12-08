import { useState, useEffect } from 'react'
import TakeCallModal from './TakeCallModal'
import { Link } from 'react-router-dom'
import { supabase } from './utils/supabase'
import OrgPicker from './OrgPicker'
import { dialWithJourneyPhone, journeyPhoneReady } from './Softphone'
import NewItemDropdown from './NewItemDropdown'
import FilterOrderModal from './FilterOrderModal'
import QuickAddModal from './QuickAddModal'
import AiAssist from './AiAssist'
import { viewingOrg } from './utils/viewingOrg'
import JourneySubscriptionCard, { JOURNEY_ORG } from './JourneySubscriptionCard'
import JourneyCallOutcome, { JourneyPhoneSettings } from './JourneyCallOutcome'

const CALL_DRAFT_SYS = `You turn a phone call into a clear service request for HVAC office staff to schedule.
From the caller and the purpose given, write: (1) a one-line complaint in plain terms; (2) suggested urgency (Emergency / Soon / Flexible) with a short reason; (3) what to schedule (visit type). Keep it short and factual. Use ONLY the facts given — if the purpose is vague, say what to confirm with the caller rather than inventing details.`

const money = (v) => '$' + (Number(v) || 0).toFixed(2)
const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const CATEGORY_LABEL = { salesman: 'Salesman', friends_family: 'Friends & Family', other: 'Known contact' }

// field: the Field App (supervisor) version — same lookup and logging, phone-sized, no desktop-only
// links; onAdd(mode, customer) opens the Field App's +ADD screen with the caller pre-filled.
export default function CallConsole({ profile, field = false, onAdd, initialPhone = '' }) {
  const isSuper = profile.role === 'super_admin'
  const [orgs, setOrgs] = useState([])
  const [selectedOrg, setSelectedOrg] = useState(() => profile.org_id || viewingOrg())
  const [takingCall, setTakingCall] = useState(false)
  const [phone, setPhone] = useState(initialPhone || '')
  const [ringing, setRinging] = useState(null)   // a call ringing on a team phone right now (store app)
  const [phoneReady, setPhoneReady] = useState(journeyPhoneReady())   // Journey Phone (softphone) signed in
  useEffect(() => { const h = () => setPhoneReady(true); window.addEventListener('journey:phone-ready', h); return () => window.removeEventListener('journey:phone-ready', h) }, [])
  const [matches, setMatches] = useState(null)   // null = idle, [] = no match
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState(null)
  const [detail, setDetail] = useState(null)
  const [newItemMode, setNewItemMode] = useState(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteBody, setNoteBody] = useState('')
  const [noteSaving, setNoteSaving] = useState(false)
  const [noteSaved, setNoteSaved] = useState(false)
  const [purpose, setPurpose] = useState('')
  const [callerName, setCallerName] = useState('')
  const [logging, setLogging] = useState(false)
  const [loggedMsg, setLoggedMsg] = useState('')
  const [needsCb, setNeedsCb] = useState(false)
  const [routeTo, setRouteTo] = useState('')
  const [followUp, setFollowUp] = useState(false)
  const [callHistory, setCallHistory] = useState([])
  const [vendors, setVendors] = useState([])
  const [vendorMatch, setVendorMatch] = useState(null)
  const [users, setUsers] = useState([])
  const [knownContacts, setKnownContacts] = useState([])
  const [employeeMatch, setEmployeeMatch] = useState(null)
  const [knownMatch, setKnownMatch] = useState(null)
  const [addContactOpen, setAddContactOpen] = useState(false)
  const [ncName, setNcName] = useState('')
  const [ncCategory, setNcCategory] = useState('other')
  const [ncCompany, setNcCompany] = useState('')
  const [ncEmail, setNcEmail] = useState('')
  const [ncSaving, setNcSaving] = useState(false)
  const [filterModal, setFilterModal] = useState(false)
  // AI Receptionist: opted_in = the subscriber has the add-on; active = currently answering calls.
  const [aiRecept, setAiRecept] = useState({ opted_in: false, active: false })
  const [aiBusy, setAiBusy] = useState(false)

  useEffect(() => {
    if (isSuper) supabase.from('organizations').select('id, name').order('name').then(({ data }) => setOrgs(data || []))
  }, [isSuper])

  useEffect(() => {
    if (!selectedOrg) return
    supabase.from('organizations').select('ai_receptionist_opted_in, ai_receptionist_active').eq('id', selectedOrg).single()
      .then(({ data }) => setAiRecept({ opted_in: !!data?.ai_receptionist_opted_in, active: !!data?.ai_receptionist_active }))
    supabase.from('vendors').select('id, name, phone').eq('org_id', selectedOrg).then(({ data }) => setVendors(data || []))
    supabase.from('users').select('id, full_name, phone, role').eq('org_id', selectedOrg).eq('is_active', true).then(({ data }) => setUsers(data || []))
    supabase.from('known_contacts').select('id, name, company, phone, phone_alt, category, default_assignee').eq('org_id', selectedOrg).eq('is_active', true).then(({ data }) => setKnownContacts(data || []))
  }, [selectedOrg])

  // Calls ringing on team phones (Journey store app on Android) pop up here live.
  useEffect(() => {
    if (!selectedOrg) return
    const since = new Date(Date.now() - 90 * 1000).toISOString()
    supabase.from('phone_call_events').select('id, phone, caller_name, caller_type, occurred_at').eq('org_id', selectedOrg).eq('event', 'ringing').gte('occurred_at', since)
      .order('occurred_at', { ascending: false }).limit(1).then(({ data }) => { if (data?.[0]) setRinging(data[0]) })
    const ch = supabase.channel(`calls-${selectedOrg}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'phone_call_events', filter: `org_id=eq.${selectedOrg}` }, (p) => {
        if (p.new?.event === 'ringing') setRinging(p.new)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [selectedOrg])
  useEffect(() => { if (!ringing) return; const t = setTimeout(() => setRinging(null), 3 * 60 * 1000); return () => clearTimeout(t) }, [ringing])
  const ringLast10 = ringing ? String(ringing.phone || '').replace(/\D/g, '').slice(-10) : ''

  async function toggleReceptionist() {
    if (!aiRecept.opted_in || aiBusy || !selectedOrg) return
    setAiBusy(true)
    const next = !aiRecept.active
    const { error } = await supabase.from('organizations').update({ ai_receptionist_active: next }).eq('id', selectedOrg)
    setAiBusy(false)
    if (!error) setAiRecept((s) => ({ ...s, active: next }))
  }

  const digits = phone.replace(/\D/g, '')

  useEffect(() => {
    if (!selectedOrg || digits.length < 4) { setMatches(null); setSelected(null); setDetail(null); return }
    let live = true
    setSearching(true)
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('search_customers_by_phone', { p_org: selectedOrg, p_digits: digits })
      if (!live) return
      const rows = data || []
      setMatches(rows)
      setSearching(false)
      if (rows.length === 1) setSelected(rows[0])
      else setSelected(null)
    }, 350)
    return () => { live = false; clearTimeout(t) }
  }, [digits, selectedOrg])

  useEffect(() => {
    if (!selected) { setDetail(null); return }
    // Journey (Platform) org: callers are subscribers — their account card replaces properties/jobs.
    if (selectedOrg === JOURNEY_ORG) { setDetail({ journey: true, properties: [], jobs: [], balance: 0, equipCount: 0, plan: null }); return }
    let live = true
    ;(async () => {
      const [props, plan, jobs, inv, bday] = await Promise.all([
        supabase.from('properties').select('id, street_address, unit, city, state, zip').eq('customer_id', selected.id),
        supabase.from('maintenance_agreements').select('status, billing_cycle, tier:maintenance_agreement_tiers(name)').eq('customer_id', selected.id).eq('status', 'active'),
        supabase.from('jobs').select('id, job_number, job_date, status, job_type, date_pending').eq('customer_id', selected.id).is('deleted_at', null).neq('status', 'cancelled').order('job_date', { ascending: false }).limit(6),
        supabase.from('invoices').select('amount_due, paid_at, kind').eq('bills_to_customer_id', selected.id).eq('kind', 'invoice').is('deleted_at', null).is('paid_at', null),
        supabase.from('customers').select('birthday_month, birthday_day').eq('id', selected.id).maybeSingle(),
      ])
      const properties = props.data || []
      const propIds = properties.map((p) => p.id)
      let equipCount = 0
      if (propIds.length) {
        const { count } = await supabase.from('property_equipment').select('id', { count: 'exact', head: true }).in('property_id', propIds).eq('status', 'active')
        equipCount = count || 0
      }
      const balance = (inv.data || []).reduce((s, i) => s + (Number(i.amount_due) || 0), 0)
      if (!live) return
      // The customer gave their birthday in the app to confirm who they are when they call.
      const b = bday.data
      const verifyBirthday = b?.birthday_month && b?.birthday_day
        ? `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][b.birthday_month - 1]} ${b.birthday_day}` : null
      setDetail({ properties, plan: (plan.data || [])[0] || null, jobs: jobs.data || [], balance, equipCount, verifyBirthday })
    })()
    return () => { live = false }
  }, [selected])

  useEffect(() => {
    if (selected || !matches || matches.length !== 0 || digits.length < 7) { setVendorMatch(null); setEmployeeMatch(null); setKnownMatch(null); return }
    const md = (p) => { const d = (p || '').replace(/\D/g, ''); return d.length >= 7 && (d.endsWith(digits) || (digits.length >= 10 && d.slice(-10) === digits.slice(-10))) }
    // Precedence: Vendor -> Employee -> Known Other (Customer is handled above).
    const vm = vendors.find((v) => md(v.phone)) || null
    const em = !vm ? (users.find((u) => md(u.phone)) || null) : null
    const km = (!vm && !em) ? (knownContacts.find((k) => md(k.phone) || md(k.phone_alt)) || null) : null
    setVendorMatch(vm); setEmployeeMatch(em); setKnownMatch(km)
  }, [matches, digits, vendors, users, knownContacts, selected])

  useEffect(() => {
    setPurpose(''); setCallerName(''); setLoggedMsg(''); setNeedsCb(false); setRouteTo(''); setFollowUp(false)
    ;(async () => {
      let q = null
      if (selected?.id) q = supabase.from('call_logs').select('id, called_at, purpose, taken_by_name').eq('customer_id', selected.id)
      else if (vendorMatch?.id) q = supabase.from('call_logs').select('id, called_at, purpose, taken_by_name').eq('vendor_id', vendorMatch.id)
      if (!q) { setCallHistory([]); return }
      const { data } = await q.order('called_at', { ascending: false }).limit(8)
      setCallHistory(data || [])
    })()
  }, [selected?.id, vendorMatch?.id])

  async function saveKnownContact() {
    if (!ncName.trim() || !selectedOrg) return
    setNcSaving(true)
    const { data, error } = await supabase.from('known_contacts').insert({
      org_id: selectedOrg, category: ncCategory, name: ncName.trim(),
      company: ncCompany.trim() || null, email: ncEmail.trim() || null,
      phone, created_by: profile?.user_id || null,
    }).select('id, name, company, phone, phone_alt, category, default_assignee').single()
    setNcSaving(false)
    if (!error && data) {
      setKnownContacts((prev) => [...prev, data])
      setKnownMatch(data)   // becomes the matched caller so it can be logged
      setAddContactOpen(false); setNcName(''); setNcCompany(''); setNcEmail(''); setNcCategory('other')
    }
  }

  async function saveNote() {
    const t = noteBody.trim(); if (!t || !selectedOrg) return
    setNoteSaving(true)
    await supabase.from('office_reminders').insert({ org_id: selectedOrg, body: t, created_by: profile?.user_id || null })
    setNoteSaving(false); setNoteOpen(false); setNoteBody(''); setNoteSaved(true); setTimeout(() => setNoteSaved(false), 3500)
  }

  const isJ = selectedOrg === JOURNEY_ORG // Journey (Platform) org: book / follow up / log outcomes instead of service logging
  const PURPOSES = ['Book service', 'Reschedule', 'Billing question', 'Status update', 'General question', 'Vendor / supplier']
  const matchedCaller = selected
    ? { customer_id: selected.id, vendor_id: null, known_contact_id: null, caller_type: 'customer', name: selected.display_name, phone: selected.primary_phone || phone }
    : vendorMatch
      ? { customer_id: null, vendor_id: vendorMatch.id, known_contact_id: null, caller_type: 'vendor', name: vendorMatch.name, phone: vendorMatch.phone || phone }
      : employeeMatch
        ? { customer_id: null, vendor_id: null, known_contact_id: null, caller_type: 'employee', name: employeeMatch.full_name, phone: employeeMatch.phone || phone }
        : knownMatch
          ? { customer_id: null, vendor_id: null, known_contact_id: knownMatch.id, caller_type: 'known_other', name: knownMatch.name, phone: knownMatch.phone || phone }
          : null
  async function logCall() {
    if (!purpose.trim() || !selectedOrg) return
    setLogging(true)
    const c = matchedCaller || { customer_id: null, vendor_id: null, known_contact_id: null, caller_type: 'unknown', name: callerName.trim() || null, phone }
    await supabase.from('call_logs').insert({
      org_id: selectedOrg, customer_id: c.customer_id, vendor_id: c.vendor_id, known_contact_id: c.known_contact_id || null,
      caller_type: c.caller_type || 'unknown',
      phone: c.phone || phone, caller_name: c.name,
      purpose: purpose.trim(), direction: 'inbound', needs_callback: needsCb,
      route_to: routeTo || null, follow_up: followUp,
      taken_by: profile?.user_id || null, taken_by_name: profile?.full_name || null,
    })
    setLogging(false); setLoggedMsg('Call logged.'); setPurpose(''); setCallerName(''); setNeedsCb(false); setRouteTo(''); setFollowUp(false)
    const cid = selected?.id, vid = vendorMatch?.id
    if (cid || vid) {
      const base = supabase.from('call_logs').select('id, called_at, purpose, taken_by_name')
      const { data } = await (cid ? base.eq('customer_id', cid) : base.eq('vendor_id', vid)).order('called_at', { ascending: false }).limit(8)
      setCallHistory(data || [])
    }
    setTimeout(() => setLoggedMsg(''), 2800)
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {ringing && ringLast10 && ringLast10 !== phone.replace(/\D/g, '').slice(-10) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', background: '#E8F5EC', border: '1.5px solid #2E7D32', borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}>
          <span style={{ fontSize: 20 }}>📞</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800 }}>Ringing now: {ringing.caller_name || `(${ringLast10.slice(0, 3)}) ${ringLast10.slice(3, 6)}-${ringLast10.slice(6)}`}</div>
            <div style={{ fontSize: 12.5, color: '#3D5A47' }}>{{ customer: 'Customer', vendor: 'Vendor', employee: 'Employee', known_other: 'Known contact' }[ringing.caller_type] || 'Not in Journey yet'} · {new Date(ringing.occurred_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div>
          </div>
          <button type="button" className="auth-button" style={{ width: 'auto', margin: 0, padding: '8px 14px' }} onClick={() => { setPhone(ringLast10); setRinging(null) }}>Load caller</button>
          <button type="button" className="logout-button" style={{ margin: 0, padding: '8px 10px' }} onClick={() => setRinging(null)}>✕</button>
        </div>
      )}
      {!field && <div className="page-header-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>Call Console</h2>
        <button className="logout-button" style={{ margin: 0 }} onClick={() => setTakingCall(true)} title="The caller wants a team member — follow that person's call instructions">📞 Call for a team member</button>
        {selectedOrg === JOURNEY_ORG ? (
          // Journey's own line is wired straight to Clara at Twilio, not through the add-on switch.
          <span title="Every call to (844) 625-1351 is answered by Clara and saved in Call Log"
            style={{ border: '1px solid #2E7D32', background: '#2E7D32', color: '#fff', borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700 }}>
            🟢 Clara answers (844) 625-1351
          </span>
        ) : <button
          onClick={toggleReceptionist}
          disabled={!aiRecept.opted_in || aiBusy || !selectedOrg}
          title={aiRecept.opted_in ? 'Turn the AI Receptionist on or off for incoming calls' : 'Available on the AI Receptionist add-on'}
          style={{
            border: '1px solid ' + (aiRecept.active ? '#2E7D32' : 'var(--border)'),
            background: aiRecept.active ? '#2E7D32' : '#fff',
            color: aiRecept.active ? '#fff' : (aiRecept.opted_in ? '#176E7A' : 'var(--mist)'),
            borderRadius: 8, padding: '9px 16px', fontSize: 13, fontWeight: 700,
            cursor: aiRecept.opted_in ? 'pointer' : 'not-allowed', opacity: aiRecept.opted_in ? 1 : 0.6,
          }}>
          {aiRecept.opted_in
            ? (aiBusy ? 'Saving…' : (aiRecept.active ? '🟢 AI Receptionist: On — tap to turn off' : '⚪ AI Receptionist: Off — tap to turn on'))
            : 'AI Receptionist (add-on not enabled)'}
        </button>}
      </div>}
      {!field && <p style={{ color: 'var(--mist)', fontSize: 14, marginTop: 4, marginBottom: 16, maxWidth: 640 }}>
        When a call comes in, type or paste the number to pull up the caller instantly — their history, equipment, plan, and balance — then open their record to book or answer questions.
      </p>}

      {isSuper && (
        <div style={{ marginBottom: 16, maxWidth: 340 }}>
          <label style={{ display: 'block', fontSize: 13, color: 'var(--mist)', marginBottom: 6 }}>Viewing organization</label>
          <OrgPicker orgs={orgs} value={selectedOrg} onChange={setSelectedOrg} />
        </div>
      )}

      {field ? (
        <div>
          <div className="fa-section-label" style={{ marginLeft: 14 }}>Caller&apos;s Phone Number</div>
          <input className="fa-input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(352) 555-1234" />
        </div>
      ) : (
      <div className="field" style={{ maxWidth: 380 }}>
        <label>Caller's phone number</label>
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(352) 555-1234" autoFocus
          style={{ fontSize: 20, letterSpacing: '0.5px', padding: '12px 14px' }} />
        {phoneReady && phone.replace(/\D/g, '').length >= 10 && (
          <button type="button" className="logout-button" onClick={() => dialWithJourneyPhone(phone)} style={{ marginTop: 8, background: '#16A34A', color: '#fff', borderColor: '#16A34A' }}>📞 Call with Journey Phone</button>
        )}
      </div>
      )}

      {!field && <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 12, flexWrap: 'wrap' }}>
        <NewItemDropdown onSelect={setNewItemMode} />
        <button className="logout-button" onClick={() => { setNoteOpen(true); setNoteSaved(false); setNoteBody(selected ? `Call re: ${selected.display_name}${selected.primary_phone ? ` (${selected.primary_phone})` : ''} — ` : '') }}>📝 New Note</button>
        {selected && detail?.properties?.length > 0 && <button className="logout-button" onClick={() => setFilterModal(true)}>🪟 Order filters</button>}
        {selected && <span style={{ fontSize: 12.5, color: 'var(--mist)' }}>New Job pre-fills {selected.display_name}</span>}
        {noteSaved && <span style={{ color: '#1a7f37', fontSize: 14 }}>Saved to Operations Dashboard ✓</span>}
      </div>}

      {noteOpen && (
        <div className="section-card" style={{ padding: 14, marginTop: 10, maxWidth: 520 }}>
          <textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="What needs to be done? (shows on the Operations Dashboard)" autoFocus
            style={{ width: '100%', minHeight: 72, padding: 10, border: '1px solid var(--border)', borderRadius: 8, fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit' }} />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="auth-button" style={{ width: 'auto' }} disabled={noteSaving || !noteBody.trim()} onClick={saveNote}>{noteSaving ? 'Saving…' : 'Save note'}</button>
            <button className="logout-button" onClick={() => { setNoteOpen(false); setNoteBody('') }}>Cancel</button>
          </div>
        </div>
      )}

      {digits.length >= 4 && (
        <div style={{ marginTop: 16 }}>
          {searching && <p style={{ color: 'var(--mist)' }}>Searching…</p>}

          {!searching && matches && matches.length === 0 && !vendorMatch && !employeeMatch && !knownMatch && (
            <div className="section-card" style={{ padding: 18 }}>
              <p style={{ margin: '0 0 12px', fontWeight: 600 }}>No match for that number — who is calling?</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {isJ ? null : field
                  ? <button className="auth-button" style={{ width: 'auto', margin: 0, padding: '9px 18px' }} onClick={() => onAdd && onAdd('customer', null, phone)}>+ New customer</button>
                  : <Link className="auth-button" style={{ width: 'auto', display: 'inline-block', textDecoration: 'none', padding: '9px 18px' }} to="/customers">+ New customer</Link>}
                <button className="logout-button" style={{ margin: 0, padding: '9px 18px' }} onClick={() => setAddContactOpen((v) => !v)}>+ Add a contact (salesman, friend, other…)</button>
              </div>
              {addContactOpen && (
                <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input value={ncName} onChange={(e) => setNcName(e.target.value)} placeholder="Contact name" autoFocus style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 150 }} />
                  <select value={ncCategory} onChange={(e) => setNcCategory(e.target.value)} style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8 }}>
                    <option value="other">Other</option>
                    <option value="salesman">Salesman</option>
                    <option value="friends_family">Friends &amp; Family</option>
                  </select>
                  <input value={ncCompany} onChange={(e) => setNcCompany(e.target.value)} placeholder="Company (optional)" style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 130 }} />
                  <input value={ncEmail} onChange={(e) => setNcEmail(e.target.value)} placeholder="Email (optional)" style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 150 }} />
                  <span style={{ fontSize: 12.5, color: 'var(--mist)' }}>📞 {phone}</span>
                  <button className="auth-button" style={{ width: 'auto', margin: 0, padding: '8px 16px' }} disabled={ncSaving || !ncName.trim()} onClick={saveKnownContact}>{ncSaving ? 'Saving…' : 'Save contact'}</button>
                </div>
              )}
              {!isJ && <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>Or just log this call</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input value={callerName} onChange={(e) => setCallerName(e.target.value)} placeholder="Caller name (optional)" style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 160 }} />
                  <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Purpose…" style={{ padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8, minWidth: 180, flex: 1 }} />
                  <select value={routeTo} onChange={(e) => setRouteTo(e.target.value)} title="Route this message to" style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}>
                    <option value="">Route to…</option>
                    <option value="Dispatch">Dispatch</option>
                    <option value="Jobs Mgmt">Jobs Mgmt</option>
                    {users.map((u) => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                  </select>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--mist)', cursor: 'pointer', whiteSpace: 'nowrap' }}><input type="checkbox" checked={needsCb} onChange={(e) => setNeedsCb(e.target.checked)} /> Call back</label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--mist)', cursor: 'pointer', whiteSpace: 'nowrap' }}><input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} /> Follow-up</label>
                  <button className="auth-button" style={{ width: 'auto', margin: 0, padding: '8px 16px' }} disabled={logging || !purpose.trim()} onClick={logCall}>{logging ? '…' : 'Log call'}</button>
                  {loggedMsg && <span style={{ fontSize: 12.5, color: '#1a7f37', fontWeight: 700 }}>{loggedMsg}</span>}
                </div>
              </div>}
            </div>
          )}

          {!searching && matches && matches.length > 1 && !selected && (
            <div className="section-card" style={{ padding: 12 }}>
              <div style={{ fontSize: 13, color: 'var(--mist)', marginBottom: 8 }}>{matches.length} matches — pick one:</div>
              {matches.map((m) => (
                <button key={m.id} className="logout-button" style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 6 }} onClick={() => setSelected(m)}>
                  <strong>{m.display_name}</strong>{m.company ? ` · ${m.company}` : ''} — {m.primary_phone || m.secondary_phone}
                </button>
              ))}
            </div>
          )}

          {selected && (
            <div className="section-card" style={{ padding: 20, borderLeft: selected.is_banned ? '4px solid #C0392B' : '4px solid var(--sky, #2F5DE3)' }}>
              {selected.is_banned && (
                <div style={{ background: '#FDECEC', color: '#B0342F', border: '1px solid #F5C6C6', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontWeight: 700, fontSize: 14 }}>
                  ⚠ BANNED CUSTOMER{selected.banned_reason ? ` — ${selected.banned_reason}` : ''}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 24, fontWeight: 800 }}>{selected.display_name}</div>
                  {selected.company && <div style={{ color: 'var(--mist)' }}>{selected.company}</div>}
                  <div style={{ marginTop: 6, fontSize: 14.5 }}>
                    {selected.primary_phone && <div>📞 {selected.primary_phone}</div>}
                    {selected.secondary_phone && <div>📞 {selected.secondary_phone} <span style={{ color: 'var(--mist)', fontSize: 12 }}>(alt)</span></div>}
                    {selected.email_1 && <div>✉️ {selected.email_1}</div>}
                  </div>
                  {detail?.verifyBirthday && (
                    <div title="Before discussing the account, ask the caller for their birthday (month and day)." style={{ marginTop: 8, display: 'inline-block', background: '#EEF4FF', border: '1px solid #C7D7FE', borderRadius: 8, padding: '4px 10px', fontSize: 13.5 }}>
                      🔐 To verify, ask for their birthday: <b>{detail.verifyBirthday}</b>
                    </div>
                  )}
                </div>
                {field
                  ? <button className="fa-small-btn" style={{ flex: 'none' }} onClick={() => onAdd && onAdd(null, selected, phone)}>+Add</button>
                  : <Link className="auth-button" style={{ width: 'auto', textDecoration: 'none', padding: '10px 20px', flex: 'none' }} to={`/customers/${selected.id}`}>Open full record →</Link>}
              </div>

              {detail?.journey && <JourneySubscriptionCard customerId={selected.id} compact />}
              {detail && !detail.journey && (
                <>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '14px 0' }}>
                    {detail.plan
                      ? <span className="status-pill status-active">Plan: {detail.plan.tier?.name || 'Member'} ({detail.plan.billing_cycle || 'active'})</span>
                      : <span className="status-pill status-canceled">No maintenance plan</span>}
                    <span className="status-pill" style={{ background: detail.balance > 0 ? '#FDECEC' : 'rgba(46,160,87,0.14)', color: detail.balance > 0 ? '#B0342F' : '#1b7a3d' }}>
                      Balance: {money(detail.balance)}
                    </span>
                    <span className="status-pill" style={{ background: 'rgba(120,130,140,0.14)', color: 'var(--mist)' }}>{detail.equipCount} system{detail.equipCount === 1 ? '' : 's'} on file</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: field ? '1fr' : '1fr 1fr', gap: field ? 12 : 20 }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--mist)', marginBottom: 6 }}>Address{detail.properties.length > 1 ? 'es' : ''}</div>
                      {detail.properties.length === 0 && <div style={{ color: 'var(--mist)', fontSize: 14 }}>None on file</div>}
                      {detail.properties.map((p) => (
                        <div key={p.id} style={{ fontSize: 14, marginBottom: 4 }}>
                          {[p.street_address, p.unit].filter(Boolean).join(' ')}{p.city ? `, ${p.city}` : ''}{p.state ? ` ${p.state}` : ''} {p.zip || ''}
                        </div>
                      ))}
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--mist)', marginBottom: 6 }}>Recent / open jobs</div>
                      {detail.jobs.length === 0 && <div style={{ color: 'var(--mist)', fontSize: 14 }}>No jobs on file</div>}
                      {detail.jobs.map((j) => (
                        <div key={j.id} style={{ fontSize: 14, marginBottom: 4 }}>
                          <strong>{j.job_number}</strong> · {j.job_type || 'Job'} · {fmtDate(j.job_date)} <span style={{ color: 'var(--mist)' }}>({j.date_pending ? 'needs dispatch' : j.status})</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          {!selected && vendorMatch && (
            <div className="section-card" style={{ padding: 20, borderLeft: '4px solid #9C6A12' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: '#9C6A12' }}>Vendor / supplier</div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{vendorMatch.name}</div>
                  {vendorMatch.phone && <div style={{ marginTop: 4, fontSize: 14.5 }}>📞 {vendorMatch.phone}</div>}
                </div>
                {!field && <Link className="auth-button" style={{ width: 'auto', textDecoration: 'none', padding: '10px 20px', flex: 'none' }} to={`/vendors/${vendorMatch.id}`}>Open vendor →</Link>}
              </div>
            </div>
          )}
          {!selected && !vendorMatch && employeeMatch && (
            <div className="section-card" style={{ padding: 20, borderLeft: '4px solid #2E7D32' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: '#2E7D32' }}>Employee</div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{employeeMatch.full_name}</div>
                  {employeeMatch.role && <div style={{ color: 'var(--mist)', fontSize: 13, textTransform: 'capitalize' }}>{String(employeeMatch.role).replace(/_/g, ' ')}</div>}
                  {employeeMatch.phone && <div style={{ marginTop: 4, fontSize: 14.5 }}>📞 {employeeMatch.phone}</div>}
                </div>
                {!field && <Link className="auth-button" style={{ width: 'auto', textDecoration: 'none', padding: '10px 20px', flex: 'none' }} to="/team">Open in Team →</Link>}
              </div>
            </div>
          )}
          {!selected && !vendorMatch && !employeeMatch && knownMatch && (
            <div className="section-card" style={{ padding: 20, borderLeft: '4px solid #6A4FB6' }}>
              <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: '#6A4FB6' }}>{CATEGORY_LABEL[knownMatch.category] || 'Known contact'}</div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{knownMatch.name}</div>
              {knownMatch.company && <div style={{ color: 'var(--mist)' }}>{knownMatch.company}</div>}
              {knownMatch.phone && <div style={{ marginTop: 4, fontSize: 14.5 }}>📞 {knownMatch.phone}</div>}
            </div>
          )}
          {isJ && !searching && digits.length >= 7 && matches && (matches.length <= 1 || selected) && (
            <>
              <JourneyCallOutcome phone={phone} customer={selected || null} profile={profile}
                caller={matchedCaller ? { ...matchedCaller, known_category: knownMatch?.category || null } : null}
                onLogged={async () => {
                  const cid = selected?.id, vid = vendorMatch?.id
                  if (!cid && !vid) return
                  const base = supabase.from('call_logs').select('id, called_at, purpose, taken_by_name')
                  const { data } = await (cid ? base.eq('customer_id', cid) : base.eq('vendor_id', vid)).order('called_at', { ascending: false }).limit(8)
                  setCallHistory(data || [])
                }} />
              {callHistory.length > 0 && (
                <div className="section-card" style={{ padding: 14, marginTop: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--mist)', marginBottom: 6 }}>Recent calls</div>
                  {callHistory.map((c) => (
                    <div key={c.id} style={{ fontSize: 13.5, padding: '5px 0', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <span>{new Date(c.called_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} {new Date(c.called_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} — {c.purpose || '—'}</span>
                      <span style={{ color: 'var(--mist)' }}>{c.taken_by_name || ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {matchedCaller && !isJ && (
            <div className="section-card" style={{ padding: 18, marginTop: 12 }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Log this call</h3>
              <div style={{ background: 'var(--surface-2, #f6f7f9)', borderRadius: 8, padding: '11px 13px', marginBottom: 12, fontSize: 13.5, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 14, rowGap: 5 }}>
                <span style={{ color: 'var(--mist)' }}>Caller</span><span style={{ fontWeight: 700 }}>{matchedCaller.name || 'Unknown'}</span>
                <span style={{ color: 'var(--mist)' }}>Phone</span><span>{matchedCaller.phone || phone || '—'}</span>
                <span style={{ color: 'var(--mist)' }}>Time</span><span>{new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                <span style={{ color: 'var(--mist)' }}>Taken by</span><span>{profile?.full_name || 'you'}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                {PURPOSES.map((pp) => (
                  <button key={pp} className="logout-button" style={{ fontSize: 12.5, padding: '5px 11px', border: purpose === pp ? '1px solid var(--sky, #2F5DE3)' : '1px solid var(--border)', color: purpose === pp ? 'var(--sky, #2F5DE3)' : 'inherit', fontWeight: purpose === pp ? 700 : 500 }} onClick={() => setPurpose(pp)}>{pp}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Call purpose…" style={{ flex: 1, minWidth: field ? 0 : 220, width: field ? '100%' : undefined, padding: '8px 11px', border: '1px solid var(--border)', borderRadius: 8 }} />
                <select value={routeTo} onChange={(e) => setRouteTo(e.target.value)} title="Route this message to" style={{ padding: '8px 10px', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <option value="">Route to…</option>
                  <option value="Dispatch">Dispatch</option>
                  <option value="Jobs Mgmt">Jobs Mgmt</option>
                  {users.map((u) => <option key={u.id} value={u.full_name}>{u.full_name}</option>)}
                </select>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--mist)', cursor: 'pointer', whiteSpace: 'nowrap' }}><input type="checkbox" checked={needsCb} onChange={(e) => setNeedsCb(e.target.checked)} /> Needs call back</label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--mist)', cursor: 'pointer', whiteSpace: 'nowrap' }}><input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} /> Follow-up</label>
                <button className="auth-button" style={{ width: 'auto', margin: 0, padding: '8px 18px' }} disabled={logging || !purpose.trim()} onClick={logCall}>{logging ? 'Logging…' : 'Log call'}</button>
                <AiAssist compact title="Draft service request" label="✨ AI: draft request"
                  system={CALL_DRAFT_SYS}
                  prompt="Draft a clear service request from this call for the office to schedule, using only the facts given."
                  context={{ caller: matchedCaller?.name || callerName || null, account: selected?.display_name || null, purpose: purpose || null, phone }}
                  onInsert={(t) => { setNoteBody(t); setNoteOpen(true) }} insertLabel="Use as note" />
                {loggedMsg && <span style={{ fontSize: 12.5, color: '#1a7f37', fontWeight: 700 }}>{loggedMsg}</span>}
              </div>
              {callHistory.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--mist)', marginBottom: 6 }}>Recent calls</div>
                  {callHistory.map((c) => (
                    <div key={c.id} style={{ fontSize: 13.5, padding: '5px 0', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <span>{new Date(c.called_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} {new Date(c.called_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} — {c.purpose || '—'}</span>
                      <span style={{ color: 'var(--mist)' }}>{c.taken_by_name || ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isJ && !field && <JourneyPhoneSettings />}

      {filterModal && selected && detail?.properties?.[0] && (
        <FilterOrderModal
          propertyId={detail.properties[0].id}
          customerName={selected.display_name}
          propertyLabel={[detail.properties[0].street_address, detail.properties[0].city].filter(Boolean).join(', ')}
          onClose={() => setFilterModal(false)}
        />
      )}
      {newItemMode && (
        <QuickAddModal mode={newItemMode} orgId={selectedOrg} profile={profile} prefillCustomerId={selected?.id || ''} onClose={() => setNewItemMode(null)} onCreated={() => setNewItemMode(null)} />
      )}
      {takingCall && <TakeCallModal profile={profile} orgId={selectedOrg} onClose={() => setTakingCall(false)} />}
    </div>
  )
}
