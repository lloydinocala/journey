import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'

// Settings → Extended Warranties.
// A subscriber sells extended labor plans (JB Warranties, Trinity, Noble) on System Estimates.
// Three things must be true before the plan option appears on an estimate:
//   1. Journey has opened that administrator to subscribers (super admin, "Journey partnerships").
//   2. The company has a current service-warranty sales license on file (Florida 2-52).
//   3. The company has switched selling on and has at least one active plan.
// Everything ships switched off.

const STATUS = {
  not_contacted: 'Not contacted', contacted: 'Contacted', in_talks: 'In talks', partner: 'Partner', declined: 'Declined',
}
const ENROLL = { not_started: 'Not signed up', applied: 'Applied', approved: 'Approved dealer' }
const SYSTEMS = {
  any: 'Any system', straight_cool: 'Straight-cool AC', heat_pump: 'Heat pump', gas_furnace: 'Gas furnace', package: 'Package unit', ductless: 'Ductless',
}
const money = (n) => (n == null || n === '' ? '—' : '$' + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 }))
const today = () => new Date().toISOString().slice(0, 10)
const small = { fontSize: 12.5, color: 'var(--mist)' }
const linkBtn = { background: 'none', border: 'none', color: '#215F9A', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontFamily: 'inherit', fontSize: 13 }
const cell = { padding: '6px 8px', borderBottom: '1px solid var(--border)', fontSize: 13, verticalAlign: 'top' }

export function licenseState(org) {
  if (!org?.warranty_license_number || !org?.warranty_license_holder || !org?.warranty_license_expires) return 'missing'
  return org.warranty_license_expires >= today() ? 'current' : 'expired'
}

export default function WarrantySettings({ orgId, isSuperAdmin }) {
  const [admins, setAdmins] = useState([])
  const [outreach, setOutreach] = useState({})
  const [org, setOrg] = useState(null)
  const [programs, setPrograms] = useState([])
  const [plans, setPlans] = useState([])
  const [editPlan, setEditPlan] = useState(null)
  const [msg, setMsg] = useState('')

  async function load() {
    const [a, o, p, pl] = await Promise.all([
      supabase.from('warranty_administrators').select('*').order('sort_order'),
      supabase.from('organizations').select('id, warranty_sales_enabled, warranty_license_number, warranty_license_holder, warranty_license_expires, warranty_license_state').eq('id', orgId).maybeSingle(),
      supabase.from('warranty_programs').select('*').eq('org_id', orgId),
      supabase.from('warranty_plans').select('*').eq('org_id', orgId).order('sort_order'),
    ])
    setAdmins(a.data || [])
    setOrg(o.data || null)
    setPrograms(p.data || [])
    setPlans(pl.data || [])
    if (isSuperAdmin) {
      const { data } = await supabase.from('warranty_partner_outreach').select('*')
      setOutreach(Object.fromEntries((data || []).map((r) => [r.administrator_id, r])))
    }
  }
  useEffect(() => { if (orgId) load() }, [orgId])

  if (!org) return <p style={small}>Loading…</p>

  const shownAdmins = admins.filter((a) => isSuperAdmin || a.available_to_subscribers)
  const lic = licenseState(org)
  const sellablePlans = plans.filter((pl) => {
    if (!pl.active) return false
    const prog = programs.find((p) => p.id === pl.program_id)
    const adm = prog && admins.find((a) => a.id === prog.administrator_id)
    return prog?.active && adm?.available_to_subscribers
  })
  const blockers = []
  if (lic === 'missing') blockers.push('enter your service-warranty sales license below')
  if (lic === 'expired') blockers.push('your sales license has expired — update the expiration date')
  if (!sellablePlans.length) blockers.push(admins.some((a) => a.available_to_subscribers) ? 'add at least one active plan' : 'no warranty company is open to subscribers yet')

  async function saveOrg(patch) {
    setOrg((o) => ({ ...o, ...patch }))
    const { error } = await supabase.from('organizations').update(patch).eq('id', orgId)
    if (error) setMsg(error.message)
  }
  async function saveAdmin(id, patch) {
    setAdmins((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    await supabase.from('warranty_administrators').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  }
  async function saveOutreach(adminId, patch) {
    setOutreach((m) => ({ ...m, [adminId]: { ...(m[adminId] || {}), ...patch } }))
    await supabase.from('warranty_partner_outreach').update({ ...patch, updated_at: new Date().toISOString() }).eq('administrator_id', adminId)
  }
  async function joinProgram(adminId) {
    const { error } = await supabase.from('warranty_programs').insert({ org_id: orgId, administrator_id: adminId })
    if (error) setMsg(error.message)
    load()
  }
  async function saveProgram(id, patch) {
    setPrograms((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    await supabase.from('warranty_programs').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  }
  async function savePlan() {
    const p = editPlan
    if (!p.name?.trim() || !p.term_years) { setMsg('A plan needs a name and a term in years.'); return }
    const row = {
      org_id: orgId, program_id: p.program_id, name: p.name.trim(), plan_code: p.plan_code || null,
      system_type: p.system_type || 'any', coverage: p.coverage || 'labor', term_years: Number(p.term_years),
      our_cost: p.our_cost === '' || p.our_cost == null ? null : Number(p.our_cost),
      price: p.price === '' || p.price == null ? null : Number(p.price),
      labor_rate: p.labor_rate || null, enroll_within_days: p.enroll_within_days ? Number(p.enroll_within_days) : null,
      customer_description: p.customer_description || null, taxable: !!p.taxable, active: p.active !== false,
      maintenance_required: p.maintenance_required !== false, updated_at: new Date().toISOString(),
    }
    const { error } = p.id
      ? await supabase.from('warranty_plans').update(row).eq('id', p.id)
      : await supabase.from('warranty_plans').insert({ ...row, sort_order: plans.length + 1 })
    if (error) { setMsg(error.message); return }
    setEditPlan(null); setMsg(''); load()
  }
  async function deletePlan(p) {
    if (!window.confirm(`Remove the plan “${p.name}”? Estimates that already include it keep their line.`)) return
    await supabase.from('warranty_plans').delete().eq('id', p.id)
    load()
  }

  return (
    <div>
      <p style={{ fontSize: 14, marginTop: 0 }}>
        Sell extended labor plans with new systems. The customer sees the factory warranty and the plan side by side on the System Estimate,
        and Journey tracks enrollment deadlines, contracts and claims.
      </p>

      {isSuperAdmin && (
        <div style={{ border: '1px dashed #C56A00', borderRadius: 10, padding: 14, marginBottom: 20, background: '#FFF8EF' }}>
          <h3 style={{ margin: '0 0 4px', fontSize: 15 }}>Journey partnerships <span style={{ ...small, fontWeight: 400 }}>(only you see this box)</span></h3>
          <p style={{ ...small, margin: '0 0 10px' }}>
            Subscribers don't see Extended Warranties in Settings until at least one company below is open to them.
            Track your partnership talks here; tick “Open to subscribers” when you're ready.
          </p>
          {admins.map((a) => {
            const o = outreach[a.id] || {}
            return (
              <div key={a.id} style={{ borderTop: '1px solid #F0DCC0', padding: '10px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <strong style={{ minWidth: 190 }}>{a.name}</strong>
                  <select value={o.status || 'not_contacted'} onChange={(e) => saveOutreach(a.id, { status: e.target.value })}>
                    {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={a.available_to_subscribers} onChange={(e) => saveAdmin(a.id, { available_to_subscribers: e.target.checked })} />
                    Open to subscribers
                  </label>
                  <span style={small}>Dealer line {a.dealer_phone || '—'}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginTop: 8 }}>
                  {[['contact_name', 'Contact'], ['contact_title', 'Title'], ['contact_phone', 'Phone'], ['contact_email', 'Email']].map(([k, l]) => (
                    <input key={k} placeholder={l} defaultValue={o[k] || ''} onBlur={(e) => e.target.value !== (o[k] || '') && saveOutreach(a.id, { [k]: e.target.value || null })} />
                  ))}
                  <input type="date" title="Last contact" defaultValue={o.last_contact_on || ''} onBlur={(e) => saveOutreach(a.id, { last_contact_on: e.target.value || null })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, marginTop: 8 }}>
                  <input placeholder="Next step" defaultValue={o.next_step || ''} onBlur={(e) => e.target.value !== (o.next_step || '') && saveOutreach(a.id, { next_step: e.target.value || null })} />
                  <input placeholder="Notes (what they offer partners, terms…)" defaultValue={o.notes || ''} onBlur={(e) => e.target.value !== (o.notes || '') && saveOutreach(a.id, { notes: e.target.value || null })} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      <h3 style={{ fontSize: 15, margin: '0 0 6px' }}>Sales license</h3>
      <p style={{ ...small, margin: '0 0 8px' }}>
        Selling service warranties takes a state license. In Florida it's the 2-52 Service Warranty Sales Representative license, with an appointment from the warranty company.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8, maxWidth: 760 }}>
        <div className="field" style={{ margin: 0 }}><label>Licensed person</label>
          <input defaultValue={org.warranty_license_holder || ''} onBlur={(e) => saveOrg({ warranty_license_holder: e.target.value.trim() || null })} /></div>
        <div className="field" style={{ margin: 0 }}><label>License number</label>
          <input defaultValue={org.warranty_license_number || ''} onBlur={(e) => saveOrg({ warranty_license_number: e.target.value.trim() || null })} /></div>
        <div className="field" style={{ margin: 0 }}><label>State</label>
          <input maxLength={2} defaultValue={org.warranty_license_state || 'FL'} onBlur={(e) => saveOrg({ warranty_license_state: e.target.value.trim().toUpperCase() || null })} /></div>
        <div className="field" style={{ margin: 0 }}><label>Expires</label>
          <input type="date" defaultValue={org.warranty_license_expires || ''} onBlur={(e) => saveOrg({ warranty_license_expires: e.target.value || null })} /></div>
      </div>
      <p style={{ fontSize: 13, margin: '6px 0 18px', fontWeight: 700, color: lic === 'current' ? '#1E6B3A' : '#A33A2A' }}>
        {lic === 'current' ? '✓ License on file and current' : lic === 'expired' ? '✗ License expired' : 'No license on file'}
      </p>

      <h3 style={{ fontSize: 15, margin: '0 0 6px' }}>Warranty companies and plans</h3>
      {!shownAdmins.length && <p style={small}>No warranty companies are available yet.</p>}
      {shownAdmins.map((a) => {
        const prog = programs.find((p) => p.administrator_id === a.id)
        const progPlans = prog ? plans.filter((p) => p.program_id === prog.id) : []
        return (
          <div key={a.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, marginBottom: 14, background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>{a.name}</strong>
              {!a.available_to_subscribers && <span style={{ fontSize: 11, fontWeight: 800, color: '#8A6D0B', background: '#FCF6E9', borderRadius: 999, padding: '2px 8px' }}>Not open to subscribers yet</span>}
              {a.website && <a href={a.website} target="_blank" rel="noreferrer" style={{ fontSize: 13 }}>Website</a>}
              {a.dealer_phone && <span style={small}>Dealer line {a.dealer_phone}</span>}
            </div>
            {a.description && <p style={{ ...small, margin: '4px 0 8px' }}>{a.description}</p>}

            {!prog ? (
              <button className="auth-button" style={{ width: 'auto', padding: '7px 16px', margin: 0 }} onClick={() => joinProgram(a.id)}>We sell {a.name}</button>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, margin: '6px 0 10px' }}>
                  <div className="field" style={{ margin: 0 }}><label>Dealer status</label>
                    <select value={prog.enrollment_status} onChange={(e) => saveProgram(prog.id, { enrollment_status: e.target.value })}>
                      {Object.entries(ENROLL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select></div>
                  <div className="field" style={{ margin: 0 }}><label>Dealer number</label>
                    <input defaultValue={prog.dealer_number || ''} onBlur={(e) => saveProgram(prog.id, { dealer_number: e.target.value.trim() || null })} /></div>
                  <div className="field" style={{ margin: 0 }}><label>Bought through</label>
                    <input placeholder="Direct, or a distributor" defaultValue={prog.buy_through || ''} onBlur={(e) => saveProgram(prog.id, { buy_through: e.target.value.trim() || null })} /></div>
                  <div className="field" style={{ margin: 0 }}><label>Rep phone</label>
                    <input defaultValue={prog.rep_phone || ''} onBlur={(e) => saveProgram(prog.id, { rep_phone: e.target.value.trim() || null })} /></div>
                  <div className="field" style={{ margin: 0 }}><label>Rep email</label>
                    <input defaultValue={prog.rep_email || ''} onBlur={(e) => saveProgram(prog.id, { rep_email: e.target.value.trim() || null })} /></div>
                </div>
                <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13, marginBottom: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={prog.active} onChange={(e) => saveProgram(prog.id, { active: e.target.checked })} />
                  Offer {a.name} plans on estimates
                </label>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead><tr style={{ textAlign: 'left', fontSize: 12, color: 'var(--mist)' }}>
                      {['Plan', 'System', 'Term', 'Our cost', 'We charge', 'Profit', 'Labor paid', ''].map((h) => <th key={h} style={cell}>{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {progPlans.map((p) => (
                        <tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}>
                          <td style={cell}>{p.name}{p.plan_code && <div style={small}>{p.plan_code}</div>}</td>
                          <td style={cell}>{SYSTEMS[p.system_type]}</td>
                          <td style={cell}>{p.term_years} yr</td>
                          <td style={cell}>{money(p.our_cost)}</td>
                          <td style={cell}>{money(p.price)}</td>
                          <td style={{ ...cell, fontWeight: 700, color: '#1E6B3A' }}>{p.price != null && p.our_cost != null ? money(p.price - p.our_cost) : '—'}</td>
                          <td style={cell}>{p.labor_rate || '—'}</td>
                          <td style={{ ...cell, whiteSpace: 'nowrap' }}>
                            <button style={linkBtn} onClick={() => setEditPlan({ ...p })}>Edit</button>{' · '}
                            <button style={linkBtn} onClick={() => deletePlan(p)}>Remove</button>
                          </td>
                        </tr>
                      ))}
                      {!progPlans.length && <tr><td style={cell} colSpan={8}><span style={small}>No plans yet.</span></td></tr>}
                    </tbody>
                  </table>
                </div>
                <button style={{ ...linkBtn, marginTop: 8 }} onClick={() => setEditPlan({ program_id: prog.id, system_type: 'any', coverage: 'labor', active: true, maintenance_required: true })}>+ Add a plan</button>

                {editPlan && editPlan.program_id === prog.id && (
                  <div style={{ background: '#F6F8FB', borderRadius: 8, padding: 12, marginTop: 10 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
                      <div className="field" style={{ margin: 0, gridColumn: 'span 2' }}><label>Plan name (customer sees this)</label>
                        <input value={editPlan.name || ''} onChange={(e) => setEditPlan({ ...editPlan, name: e.target.value })} placeholder="10-year labor plan — heat pump" /></div>
                      <div className="field" style={{ margin: 0 }}><label>Plan code</label>
                        <input value={editPlan.plan_code || ''} onChange={(e) => setEditPlan({ ...editPlan, plan_code: e.target.value })} /></div>
                      <div className="field" style={{ margin: 0 }}><label>System</label>
                        <select value={editPlan.system_type} onChange={(e) => setEditPlan({ ...editPlan, system_type: e.target.value })}>
                          {Object.entries(SYSTEMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select></div>
                      <div className="field" style={{ margin: 0 }}><label>Covers</label>
                        <select value={editPlan.coverage} onChange={(e) => setEditPlan({ ...editPlan, coverage: e.target.value })}>
                          <option value="labor">Labor</option><option value="parts_and_labor">Parts and labor</option>
                        </select></div>
                      <div className="field" style={{ margin: 0 }}><label>Term (years)</label>
                        <input type="number" min="1" max="30" value={editPlan.term_years || ''} onChange={(e) => setEditPlan({ ...editPlan, term_years: e.target.value })} /></div>
                      <div className="field" style={{ margin: 0 }}><label>Our cost</label>
                        <input type="number" step="0.01" value={editPlan.our_cost ?? ''} onChange={(e) => setEditPlan({ ...editPlan, our_cost: e.target.value })} /></div>
                      <div className="field" style={{ margin: 0 }}><label>We charge</label>
                        <input type="number" step="0.01" value={editPlan.price ?? ''} onChange={(e) => setEditPlan({ ...editPlan, price: e.target.value })} /></div>
                      <div className="field" style={{ margin: 0 }}><label>Labor paid</label>
                        <input value={editPlan.labor_rate || ''} onChange={(e) => setEditPlan({ ...editPlan, labor_rate: e.target.value })} placeholder="$100/hr" /></div>
                      <div className="field" style={{ margin: 0 }}><label>Enroll within (days of install)</label>
                        <input type="number" min="1" value={editPlan.enroll_within_days || ''} onChange={(e) => setEditPlan({ ...editPlan, enroll_within_days: e.target.value })} /></div>
                    </div>
                    <div className="field" style={{ margin: '8px 0 0' }}><label>What the customer reads on the estimate</label>
                      <textarea rows={3} value={editPlan.customer_description || ''} onChange={(e) => setEditPlan({ ...editPlan, customer_description: e.target.value })}
                        placeholder="If a covered part fails in years 2–10, the manufacturer supplies the part and this plan pays our labor. Requires spring and fall maintenance." /></div>
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', margin: '8px 0', fontSize: 13 }}>
                      <label><input type="checkbox" checked={editPlan.maintenance_required !== false} onChange={(e) => setEditPlan({ ...editPlan, maintenance_required: e.target.checked })} /> Needs twice-a-year maintenance</label>
                      <label><input type="checkbox" checked={!!editPlan.taxable} onChange={(e) => setEditPlan({ ...editPlan, taxable: e.target.checked })} /> Charge sales tax</label>
                      <label><input type="checkbox" checked={editPlan.active !== false} onChange={(e) => setEditPlan({ ...editPlan, active: e.target.checked })} /> Active</label>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="auth-button" style={{ width: 'auto', padding: '7px 18px', margin: 0 }} onClick={savePlan}>Save plan</button>
                      <button className="logout-button" onClick={() => setEditPlan(null)}>Cancel</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )
      })}

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14, marginTop: 6 }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 14, cursor: blockers.length && !org.warranty_sales_enabled ? 'not-allowed' : 'pointer' }}>
          <input type="checkbox" style={{ width: 18, height: 18 }} checked={!!org.warranty_sales_enabled}
            disabled={!org.warranty_sales_enabled && blockers.length > 0}
            onChange={(e) => saveOrg({ warranty_sales_enabled: e.target.checked })} />
          Offer labor plans on System Estimates
        </label>
        <p style={{ ...small, margin: '4px 0 0' }}>
          {org.warranty_sales_enabled
            ? blockers.length ? `On, but estimates won't show plans until you ${blockers.join(' and ')}.` : 'On — sellers see the Labor Protection Plan option on System Estimates.'
            : blockers.length ? `To switch this on, ${blockers.join(' and ')}.` : 'Off — estimates don’t show plans.'}
        </p>
      </div>
      {msg && <div className="auth-error" style={{ marginTop: 10 }}>{msg}</div>}
    </div>
  )
}

// For System Estimates: the plans this company can offer right now (empty when anything is off).
export async function loadSellablePlans(orgId) {
  const { data: org } = await supabase.from('organizations')
    .select('warranty_sales_enabled, warranty_license_number, warranty_license_holder, warranty_license_expires').eq('id', orgId).maybeSingle()
  if (!org?.warranty_sales_enabled || licenseState(org) !== 'current') return []
  const { data } = await supabase.from('warranty_plans')
    .select('*, warranty_programs!inner(active, warranty_administrators!inner(name, available_to_subscribers))')
    .eq('org_id', orgId).eq('active', true).order('sort_order')
  return (data || []).filter((p) => p.warranty_programs?.active && p.warranty_programs?.warranty_administrators?.available_to_subscribers)
    .map((p) => ({ ...p, administrator: p.warranty_programs.warranty_administrators.name }))
}
