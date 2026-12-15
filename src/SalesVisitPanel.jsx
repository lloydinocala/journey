import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// New System Sales Visit — the field job card for a visit to sell a new system (not a repair).
// The top of the card (house, customer) is the normal job card. From there it becomes:
//   1. Permitting Authority (red): county, then the building authority in that county. Kept on the
//      job and on the estimate; an approved estimate starts its permit package with it.
//   2. Start Here: equipment on file, pre-work photos, air filters (no diagnosis — it isn't a repair).
//   3. The estimate: Start guided estimate · View & Send Estimate · Approve / Decline in person.
//   4. Collect Deposit / Email Receipt · Apply For Financing.
//   5. Google Reviews and the Customer Portal QR (the normal card's bottom).
export const isSalesVisitType = (t) => /sales visit/i.test(t || '') || /^system estimates?$/i.test((t || '').trim())

const RED = '#E11D2E', BLUE = '#1B5FA8', NAVY = '#16325C'
const money = (v) => '$' + Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sel = { width: '100%', boxSizing: 'border-box', fontSize: 16, padding: '10px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#fff', color: '#10213D' }
const bigBtn = (bg, fg = '#fff') => ({ width: '100%', fontFamily: 'inherit', fontSize: 16, fontWeight: 800, padding: '14px 0', borderRadius: 10, border: 'none', background: bg, color: fg, cursor: 'pointer' })
const taskRow = (done) => ({ width: '100%', textAlign: 'left', fontFamily: 'inherit', fontSize: 15, fontWeight: 700, padding: '12px 14px', borderRadius: 10, border: `2px solid ${done ? BLUE : RED}`, background: '#fff', color: '#0B3041', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' })

// ---------- 1. Permitting Authority ----------
export function PermitAuthorityPanel({ job, onJobChange }) {
  const [counties, setCounties] = useState([])
  const [authorities, setAuthorities] = useState([])
  const [countyId, setCountyId] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!job?.org_id) return
    ;(async () => {
      const [{ data: c }, { data: a }, { data: p }] = await Promise.all([
        supabase.from('counties').select('id, name, is_active').eq('org_id', job.org_id).order('name'),
        supabase.from('building_authorities').select('id, name, county_id, is_active').eq('org_id', job.org_id).order('name'),
        job.property_id ? supabase.from('properties').select('county').eq('id', job.property_id).single() : Promise.resolve({ data: null }),
      ])
      const cs = (c || []).filter((x) => x.is_active !== false), as = (a || []).filter((x) => x.is_active !== false)
      setCounties(cs); setAuthorities(as)
      // Start from the chosen authority's county, else the county the property sits in.
      const cur = as.find((x) => x.id === job.building_authority_id)
      const norm = (n) => String(n || '').toLowerCase().replace(/\s+county$/, '').trim()
      const fromProp = p?.county ? cs.find((x) => norm(x.name) === norm(p.county)) : null
      setCountyId(cur?.county_id || fromProp?.id || '')
    })()
  }, [job?.id, job?.org_id])

  async function choose(id) {
    setMsg('')
    const v = id || null
    const { error } = await supabase.from('jobs').update({ building_authority_id: v }).eq('id', job.id)
    if (error) { setMsg(error.message); return }
    // Keep it on this visit's estimate too (and its permit package, if one has started).
    const { data: ests } = await supabase.from('invoices').select('id').eq('job_id', job.id).eq('kind', 'estimate').eq('estimate_type', 'system')
    for (const e of ests || []) {
      await supabase.from('invoices').update({ building_authority_id: v }).eq('id', e.id)
      await supabase.from('permit_packages').update({ building_authority_id: v }).eq('estimate_id', e.id).eq('status', 'in_progress')
    }
    onJobChange?.({ building_authority_id: v })
  }

  const shown = countyId ? authorities.filter((a) => a.county_id === countyId) : authorities
  return (
    <div style={{ background: job.building_authority_id ? BLUE : RED, borderRadius: 12, padding: '12px 12px 14px', margin: '0 0 12px' }}>
      <div style={{ color: '#fff', fontSize: 17, fontWeight: 800, marginBottom: 8 }}>Permitting Authority</div>
      <select value={countyId} onChange={(e) => setCountyId(e.target.value)} style={{ ...sel, marginBottom: 8 }} aria-label="County">
        <option value="">County</option>
        {counties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select value={job.building_authority_id || ''} onChange={(e) => choose(e.target.value)} style={sel} aria-label="Building authority">
        <option value="">Building authority…</option>
        {shown.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        {/* keep the current choice visible even if it belongs to another county */}
        {job.building_authority_id && !shown.some((a) => a.id === job.building_authority_id) && authorities.filter((a) => a.id === job.building_authority_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      {msg && <div style={{ marginTop: 8, background: '#fff', color: '#9B1C1C', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>{msg}</div>}
    </div>
  )
}

// ---------- 3 & 4. The estimate, deposit and financing ----------
export function SalesEstimateActions({ job, profile, onEstimate }) {
  const navigate = useNavigate()
  const [est, setEst] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState('')       // 'deposit' | 'financing'
  const [depositAmt, setDepositAmt] = useState('')
  const [lenders, setLenders] = useState([])

  async function load() {
    const { data } = await supabase.from('invoices')
      .select('id, invoice_number, job_total, approval_status, deposit, payment_method, payment_confirmed_at, financing_status, financing_lender, sent_at')
      .eq('job_id', job.id).eq('kind', 'estimate').eq('estimate_type', 'system').is('deleted_at', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
    setEst(data || null); onEstimate?.(data || null)
    if (data) setDepositAmt(data.deposit ? String(data.deposit) : data.job_total ? String(Math.round(Number(data.job_total) * 50) / 100) : '')
  }
  useEffect(() => { if (job?.id) load() }, [job?.id])
  useEffect(() => {
    if (open !== 'financing' || !job?.org_id) return
    supabase.from('financing_options').select('id, name, best_for, terms_note, apply_url, dashboard_url, for_system, is_active, sort_order')
      .eq('org_id', job.org_id).order('sort_order')
      .then(({ data }) => setLenders((data || []).filter((o) => o.is_active !== false && o.for_system !== false)))
  }, [open, job?.org_id])

  async function ensureEstimate() {
    if (est?.id) return est
    const { count } = await supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('org_id', job.org_id).eq('kind', 'estimate')
    const { data, error } = await supabase.from('invoices').insert({
      org_id: job.org_id, invoice_number: 'EST-' + String((count || 0) + 1).padStart(4, '0'),
      kind: 'estimate', estimate_type: 'system', job_id: job.id, property_id: job.property_id,
      bills_to_customer_id: job.customer_id, building_authority_id: job.building_authority_id || null,
      invoice_date: new Date().toISOString().slice(0, 10), discount_type: 'dollar', approval_status: 'Pending',
    }).select('id, invoice_number, job_total, approval_status').single()
    if (error) { setMsg(error.message); return null }
    setEst(data); onEstimate?.(data)
    return data
  }
  async function startGuided() { setBusy('guided'); const e = await ensureEstimate(); setBusy(''); if (e) navigate(`/tech/system-estimate-guided/${e.id}`) }
  async function viewSend() { const e = await ensureEstimate(); if (e) navigate(`/tech/invoice-view/${e.id}`) }

  // In person: the customer approves or declines right here. Approval creates the install job (it lands
  // in Needs Dispatch) and the permit package starts on its own.
  async function decide(d) {
    if (!est?.id) return
    if (!Number(est.job_total)) { setMsg('Build the estimate first — it has no total yet.'); return }
    if (!window.confirm(d === 'approved' ? 'Record the customer APPROVING this estimate? It creates the install job and starts the permit.' : 'Record the customer DECLINING this estimate?')) return
    setBusy(d); setMsg('')
    const who = `${profile?.full_name || 'Salesperson'} (in person)`
    const patch = d === 'approved'
      ? { approval_status: 'Approved', approved_at: new Date().toISOString(), approved_by: who }
      : { approval_status: 'Declined', approved_at: new Date().toISOString(), approved_by: who }
    const { error } = await supabase.from('invoices').update(patch).eq('id', est.id)
    if (error) { setBusy(''); setMsg(error.message); return }
    if (d === 'approved') {
      const { error: jErr } = await supabase.rpc('convert_system_estimate_to_job', { p_estimate_id: est.id })
      if (jErr) setMsg('Approved. The install job could not be created yet: ' + jErr.message)
    }
    setBusy(''); load()
  }

  async function recordDeposit(method) {
    if (!est?.id) return
    const amt = Number(depositAmt)
    if (!(amt > 0)) { setMsg('Enter the deposit amount first.'); return }
    setBusy(method); setMsg('')
    const { error } = await supabase.from('invoices').update({ deposit: amt, payment_method: method, payment_method_at: new Date().toISOString(), financing_status: null, financing_lender: null }).eq('id', est.id)
    setBusy('')
    if (error) { setMsg(error.message); return }
    setMsg(method === 'card' || method === 'card_phone' ? 'Saved. The office will run the card for the deposit.' : 'Saved. The office confirms the deposit in Payments to Confirm.')
    load()
  }
  async function emailReceipt() {
    if (!est?.id) return
    setBusy('email'); setMsg('')
    const { data, error } = await supabase.functions.invoke('send-invoice-email', { body: { invoiceId: est.id, channel: 'email' } })
    setBusy('')
    let m = data?.error
    if (!m && error) { try { m = (await error.context.json())?.error } catch (_) { m = error.message } }
    setMsg(m ? 'Couldn’t email it: ' + m : 'Emailed to the customer — the estimate shows the deposit as their receipt.')
    load()
  }
  async function applyWith(o) {
    if (!est?.id) return
    setBusy(o.id); setMsg('')
    const { error } = await supabase.from('invoices').update({ payment_method: 'financing', payment_method_at: new Date().toISOString(), financing_status: 'applied', financing_lender: o.name }).eq('id', est.id)
    setBusy('')
    if (error) { setMsg(error.message); return }
    if (o.apply_url) window.open(o.apply_url, '_blank', 'noopener')
    load()
  }

  const decided = est?.approval_status === 'Approved' || est?.approval_status === 'Declined'
  const depositDone = !!(est?.deposit && est?.payment_method && est.payment_method !== 'financing')
  const financingDone = est?.payment_method === 'financing'
  return (
    <div style={{ margin: '12px 0' }}>
      {est && (
        <div style={{ background: '#fff', border: '1px solid #CBD5E1', borderRadius: 10, padding: '9px 12px', marginBottom: 10, fontSize: 14, color: '#0B3041' }}>
          <b>{est.invoice_number}</b> · {money(est.job_total)} · <span style={{ fontWeight: 800, color: est.approval_status === 'Approved' ? '#1B7A3E' : est.approval_status === 'Declined' ? '#B42318' : '#8A5A00' }}>{est.approval_status || 'Pending'}</span>
        </div>
      )}
      {!decided && <button type="button" disabled={!!busy} onClick={startGuided} style={{ ...bigBtn(NAVY), marginBottom: 8 }}>{busy === 'guided' ? 'Starting…' : 'Start guided estimate'}</button>}
      <button type="button" disabled={!!busy} onClick={viewSend} style={bigBtn(NAVY)}>View &amp; Send Estimate</button>

      {!decided ? (
        <>
          <div style={{ fontSize: 12.5, color: '#64748B', margin: '12px 2px 6px' }}>Or, if the customer is with you and deciding now:</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" disabled={!!busy || !est} onClick={() => decide('approved')} style={{ ...bigBtn('#16A34A'), flex: 1 }}>{busy === 'approved' ? 'Saving…' : 'Approve'}</button>
            <button type="button" disabled={!!busy || !est} onClick={() => decide('declined')} style={{ ...bigBtn('#DC2626'), flex: 1 }}>{busy === 'declined' ? 'Saving…' : 'Decline'}</button>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 14, fontWeight: 700, margin: '10px 2px', color: '#0B3041' }}>Decision recorded: {est.approval_status}.{est.approval_status === 'Approved' ? ' The install job is in Needs Dispatch and the permit has started.' : ''}</div>
      )}

      {/* Collect Deposit / Email Receipt */}
      <div style={{ marginTop: 14 }}>
        <button type="button" onClick={() => setOpen(open === 'deposit' ? '' : 'deposit')} style={taskRow(depositDone)}>
          <span>Collect Deposit / Email Receipt{depositDone ? ` ✓ ${money(est.deposit)}` : ''}</span><span>{open === 'deposit' ? '▾' : '›'}</span>
        </button>
        {open === 'deposit' && (
          <div style={{ border: '1px solid #CBD5E1', borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 12, background: '#fff' }}>
            {!est ? <div style={{ fontSize: 13.5 }}>Build the estimate first.</div> : (
              <>
                <label style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>DEPOSIT (50% recommended)</label>
                <input type="number" step="0.01" value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)} style={{ ...sel, margin: '4px 0 10px' }} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {[['cash', 'Cash'], ['check', 'Check'], ['card', 'Card'], ['card_phone', 'Card by phone']].map(([k, l]) => (
                    <button key={k} type="button" disabled={!!busy} onClick={() => recordDeposit(k)} style={{ ...bigBtn(est.payment_method === k ? '#1B5FA8' : '#E8EEF6', est.payment_method === k ? '#fff' : '#0B3041'), fontSize: 14, padding: '11px 0' }}>{busy === k ? 'Saving…' : l}</button>
                  ))}
                </div>
                <button type="button" disabled={!!busy || !depositDone} onClick={emailReceipt} style={{ ...bigBtn(NAVY), marginTop: 10, fontSize: 14, opacity: depositDone ? 1 : 0.5 }}>{busy === 'email' ? 'Sending…' : 'Email receipt to the customer'}</button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Apply For Financing */}
      <div style={{ marginTop: 10 }}>
        <button type="button" onClick={() => setOpen(open === 'financing' ? '' : 'financing')} style={taskRow(financingDone)}>
          <span>Apply For Financing{financingDone ? ` ✓ ${est.financing_lender || ''}` : ''}</span><span>{open === 'financing' ? '▾' : '›'}</span>
        </button>
        {open === 'financing' && (
          <div style={{ border: '1px solid #CBD5E1', borderTop: 'none', borderRadius: '0 0 10px 10px', padding: 12, background: '#fff' }}>
            {!est ? <div style={{ fontSize: 13.5 }}>Build the estimate first.</div>
              : lenders.length === 0 ? <div style={{ fontSize: 13.5 }}>No financing companies are set up yet. The office adds them in Settings → Financing Options.</div>
              : lenders.map((o) => (
                <button key={o.id} type="button" disabled={!!busy} onClick={() => applyWith(o)} style={{ display: 'block', width: '100%', textAlign: 'left', fontFamily: 'inherit', background: est.financing_lender === o.name ? '#EAF3FF' : '#fff', border: '1px solid #CBD5E1', borderRadius: 10, padding: '11px 12px', marginBottom: 8, cursor: 'pointer' }}>
                  <div style={{ fontWeight: 800, color: '#0B3041' }}>{o.name}</div>
                  {o.best_for && <div style={{ fontSize: 13, color: '#475569' }}>{o.best_for}</div>}
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#1B5FA8', marginTop: 4 }}>{busy === o.id ? 'Saving…' : o.apply_url ? `Apply with ${o.name} →` : `Choose ${o.name}`}</div>
                </button>
              ))}
          </div>
        )}
      </div>
      {msg && <div style={{ marginTop: 10, background: '#EEF4FB', color: '#0B3041', borderRadius: 8, padding: '8px 10px', fontSize: 13.5 }}>{msg}</div>}
    </div>
  )
}

export default PermitAuthorityPanel
