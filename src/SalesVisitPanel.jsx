import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './utils/supabase'

// New System Sales Visit — shown on the field job card for a sales visit. The salesperson picks the
// building authority for the address and builds the New System Estimate with the customer, in the home.
// The building authority is kept on the job and on the estimate; when the estimate is approved, the
// permit package starts on its own and Step 5 already knows the authority.
export const isSalesVisitType = (t) => /sales visit/i.test(t || '') || /^system estimates?$/i.test((t || '').trim())

const money = (v) => '$' + Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function SalesVisitPanel({ job, onJobChange }) {
  const navigate = useNavigate()
  const [authorities, setAuthorities] = useState([])
  const [estimate, setEstimate] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!job?.org_id) return
    supabase.from('building_authorities').select('id, name, is_active').eq('org_id', job.org_id).order('name')
      .then(({ data }) => setAuthorities((data || []).filter((a) => a.is_active !== false)))
    supabase.from('invoices').select('id, invoice_number, job_total, approval_status, building_authority_id')
      .eq('job_id', job.id).eq('kind', 'estimate').eq('estimate_type', 'system').is('deleted_at', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => setEstimate(data || null))
  }, [job?.id, job?.org_id])

  async function setAuthority(id) {
    setMsg('')
    const v = id || null
    const { error } = await supabase.from('jobs').update({ building_authority_id: v }).eq('id', job.id)
    if (error) { setMsg(error.message); return }
    onJobChange?.({ building_authority_id: v })
    if (estimate?.id) {
      await supabase.from('invoices').update({ building_authority_id: v }).eq('id', estimate.id)
      setEstimate((e) => ({ ...e, building_authority_id: v }))
    }
  }

  async function openEstimate() {
    if (estimate?.id) { navigate(`/tech/system-estimate-guided/${estimate.id}`); return }
    setBusy(true); setMsg('')
    const { count } = await supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('org_id', job.org_id).eq('kind', 'estimate')
    const { data, error } = await supabase.from('invoices').insert({
      org_id: job.org_id,
      invoice_number: 'EST-' + String((count || 0) + 1).padStart(4, '0'),
      kind: 'estimate',
      estimate_type: 'system',
      job_id: job.id,
      property_id: job.property_id,
      bills_to_customer_id: job.customer_id,
      building_authority_id: job.building_authority_id || null,
      invoice_date: new Date().toISOString().slice(0, 10),
      discount_type: 'dollar',
    }).select('id').single()
    setBusy(false)
    if (error || !data) { setMsg(error?.message || 'Could not start the estimate.'); return }
    navigate(`/tech/system-estimate-guided/${data.id}`)
  }

  const approved = String(estimate?.approval_status || '').toLowerCase() === 'approved'
  return (
    <div style={{ background: '#1170B8', color: '#fff', borderRadius: 12, padding: '14px 14px 16px', margin: '0 0 14px' }}>
      <div style={{ fontSize: 17, fontWeight: 800 }}>New System Sales Visit</div>
      <div style={{ fontSize: 13, color: '#DCEBFA', margin: '2px 0 12px' }}>Build the New System Estimate with the customer. Once it's approved, permitting starts on its own.</div>

      <label style={{ display: 'block', fontSize: 11.5, fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 4 }}>Building authority</label>
      <select value={job.building_authority_id || ''} onChange={(e) => setAuthority(e.target.value)}
        style={{ width: '100%', boxSizing: 'border-box', fontSize: 16, padding: '10px 10px', borderRadius: 8, border: job.building_authority_id ? '2px solid #0F2A44' : '2px solid #E0A526', background: job.building_authority_id ? '#fff' : '#FFF4DC', color: '#10213D', marginBottom: 12 }}>
        <option value="">Choose the building authority…</option>
        {authorities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>

      {estimate && (
        <div style={{ background: '#fff', color: '#10213D', borderRadius: 8, padding: '9px 11px', marginBottom: 10, fontSize: 14 }}>
          <b>{estimate.invoice_number}</b> · {money(estimate.job_total)} · <span style={{ fontWeight: 800, color: approved ? '#1B7A3E' : '#8A5A00' }}>{estimate.approval_status || 'Not approved yet'}</span>
        </div>
      )}
      <button type="button" disabled={busy} onClick={openEstimate}
        style={{ width: '100%', fontFamily: 'inherit', fontSize: 15, fontWeight: 800, letterSpacing: '.02em', padding: '13px 0', borderRadius: 10, border: '2px solid #fff', background: '#0F2A44', color: '#fff', cursor: 'pointer' }}>
        {busy ? 'Starting…' : estimate ? 'Open the New System Estimate' : 'Build the New System Estimate'}
      </button>
      {msg && <div style={{ marginTop: 8, background: '#FDECEC', color: '#9B1C1C', borderRadius: 8, padding: '7px 10px', fontSize: 13 }}>{msg}</div>}
    </div>
  )
}
