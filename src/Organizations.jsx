import { useState, useEffect } from 'react'
import { supabase } from './utils/supabase'
import { exportToCSV } from './utils/csvExport'
import { browserTz } from './utils/tz'
import NewSubscriber from './NewSubscriber'

const US_TIMEZONES = [
  { value: 'America/New_York', label: 'Eastern Time (New York)' },
  { value: 'America/Chicago', label: 'Central Time (Chicago)' },
  { value: 'America/Denver', label: 'Mountain Time (Denver)' },
  { value: 'America/Phoenix', label: 'Arizona (no daylight saving)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (Los Angeles)' },
  { value: 'America/Anchorage', label: 'Alaska Time' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time' },
]

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

const COLUMNS = [
  { key: 'name', label: 'Name', required: true },
  { key: 'slug', label: 'Slug' },
  { key: 'status', label: 'Status', required: true },
  { key: 'created_at', label: 'Created' },
]

export default function Organizations() {
  const [orgs, setOrgs] = useState([])
  const [entitled, setEntitled] = useState({})   // Elements-HVAC entitlement by org_id
  const [hrEntitled, setHrEntitled] = useState({})        // HR module entitlement by org_id
  const [payrollEntitled, setPayrollEntitled] = useState({})   // Payroll module entitlement by org_id
  const [toolsEnabled, setToolsEnabled] = useState({})    // Tools Management module entitlement by org_id
  const [statusFilter, setStatusFilter] = useState('current')

  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [trialDays, setTrialDays] = useState(7)
  const [graceDays, setGraceDays] = useState(2)
  const [newTz, setNewTz] = useState(() => {
    const b = browserTz()
    return US_TIMEZONES.some((z) => z.value === b) ? b : 'America/New_York'
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Provision a new org's first administrator (super-admin action).
  const [inviteOrg, setInviteOrg] = useState(null)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteSaving, setInviteSaving] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteSuccess, setInviteSuccess] = useState('')

  const [searchText, setSearchText] = useState('')
  const [sortField, setSortField] = useState('created_at')
  const [sortDirection, setSortDirection] = useState('desc')
  const [showColumnPicker, setShowColumnPicker] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const saved = localStorage.getItem('organizations_visible_columns')
    return saved ? JSON.parse(saved) : COLUMNS.map((c) => c.key)
  })

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)

  async function inviteAdmin(e) {
    e?.preventDefault()
    if (!inviteName.trim() || !inviteEmail.trim() || !inviteOrg) return
    setInviteSaving(true); setInviteError(''); setInviteSuccess('')
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    const { data, error } = await supabase.functions.invoke('create-team-member', {
      body: {
        action: 'invite',
        email: inviteEmail.trim(),
        full_name: inviteName.trim(),
        role: 'org_admin',
        org_id: inviteOrg.id,
        calendar_color: '#2F5DE3',
        permission_keys: [],
      },
      headers: { Authorization: `Bearer ${token}` },
    })
    setInviteSaving(false)
    if (error) {
      let msg = error.message
      try { const b = await error.context?.json(); if (b?.error) msg = b.error } catch (_) { /* keep generic */ }
      setInviteError(msg)
    } else if (data?.error) {
      setInviteError(data.error)
    } else {
      setInviteSuccess(`Admin invite sent to ${inviteEmail.trim()}.`)
      setInviteName(''); setInviteEmail('')
    }
  }

  async function loadOrgs() {
    setLoading(true)
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, slug, billing_status, created_at, frozen_reason, canceled_reason, field_pricebook, clara_allowed')
      .order('created_at', { ascending: false })
    if (!error) setOrgs(data)
    const { data: es } = await supabase.from('elements_settings').select('org_id, entitled')
    const map = {}
    ;(es || []).forEach((r) => { map[r.org_id] = !!r.entitled })
    setEntitled(map)
    const { data: rs } = await supabase.from('rewards_settings').select('org_id, entitled, hr_entitled, payroll_entitled')
    const hrMap = {}, prMap = {}
    ;(rs || []).forEach((r) => {
      hrMap[r.org_id] = !!(r.hr_entitled ?? r.entitled)
      prMap[r.org_id] = !!(r.payroll_entitled ?? r.entitled)
    })
    setHrEntitled(hrMap); setPayrollEntitled(prMap)
    const { data: ts } = await supabase.from('tools_settings').select('org_id, enabled')
    const toolsMap = {}
    ;(ts || []).forEach((r) => { toolsMap[r.org_id] = !!r.enabled })
    setToolsEnabled(toolsMap)
    setLoading(false)
  }

  async function toggleElements(org) {
    const now = !!entitled[org.id]
    await supabase
      .from('elements_settings')
      .upsert({ org_id: org.id, entitled: !now, updated_at: new Date().toISOString() }, { onConflict: 'org_id' })
    loadOrgs()
  }

  async function toggleHr(org) {
    const now = !!hrEntitled[org.id]
    await supabase
      .from('rewards_settings')
      .upsert({ org_id: org.id, hr_entitled: !now, updated_at: new Date().toISOString() }, { onConflict: 'org_id' })
    loadOrgs()
  }

  async function togglePayroll(org) {
    const now = !!payrollEntitled[org.id]
    await supabase
      .from('rewards_settings')
      .upsert({ org_id: org.id, payroll_entitled: !now, updated_at: new Date().toISOString() }, { onConflict: 'org_id' })
    loadOrgs()
  }

  async function toggleTools(org) {
    const now = !!toolsEnabled[org.id]
    await supabase
      .from('tools_settings')
      .upsert({ org_id: org.id, enabled: !now, updated_at: new Date().toISOString() }, { onConflict: 'org_id' })
    loadOrgs()
  }

  useEffect(() => {
    loadOrgs()
  }, [])

  useEffect(() => {
    localStorage.setItem('organizations_visible_columns', JSON.stringify(visibleColumns))
  }, [visibleColumns])

  function toggleColumn(key) {
    setVisibleColumns((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  function toggleSort(field) {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  function sortArrow(field) {
    if (sortField !== field) return ''
    return sortDirection === 'asc' ? ' ↑' : ' ↓'
  }

  async function handleAdd(e) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return

    setSaving(true)
    const nowMs = Date.now()
    const trialEnds = new Date(nowMs + (Number(trialDays) || 7) * 86400000)
    const graceEnds = new Date(trialEnds.getTime() + (Number(graceDays) || 2) * 86400000)
    const { error } = await supabase.from('organizations').insert({
      name: name.trim(),
      slug: slugify(name),
      billing_status: 'trial',
      timezone: newTz,
      trial_ends_at: trialEnds.toISOString(),
      grace_ends_at: graceEnds.toISOString(),
    })
    setSaving(false)

    if (error) {
      setError(error.message)
    } else {
      setName('')
      loadOrgs()
    }
  }

  async function toggleFreeze(org) {
    if (org.billing_status === 'suspended') {
      if (!window.confirm(`Unfreeze ${org.name}? Access will be restored immediately.`)) return
      await supabase.from('organizations').update({ billing_status: 'active' }).eq('id', org.id)
      loadOrgs()
      return
    }

    const reason = window.prompt(
      `Freeze ${org.name}? Every user there will be locked out immediately.\n\nA reason is required and will be kept on record:`
    )
    if (reason === null) return
    if (!reason.trim()) {
      alert('A reason is required to freeze an organization.')
      return
    }

    const { data: userData } = await supabase.auth.getUser()
    await supabase
      .from('organizations')
      .update({
        billing_status: 'suspended',
        frozen_reason: reason.trim(),
        frozen_at: new Date().toISOString(),
        frozen_by: userData.user.id,
      })
      .eq('id', org.id)
    loadOrgs()
  }

  async function archiveOrg(org) {
    const reason = window.prompt(
      `Archive ${org.name}? This ends their license permanently (they can still be reinstated later if they return).\n\nA reason is required and will be kept on record:`
    )
    if (reason === null) return
    if (!reason.trim()) {
      alert('A reason is required to archive an organization.')
      return
    }

    const { data: userData } = await supabase.auth.getUser()
    await supabase
      .from('organizations')
      .update({
        billing_status: 'canceled',
        canceled_reason: reason.trim(),
        canceled_at: new Date().toISOString(),
        canceled_by: userData.user.id,
      })
      .eq('id', org.id)
    loadOrgs()
  }

  async function reinstateOrg(org) {
    if (!window.confirm(`Reinstate ${org.name}? They'll be restored to active status.`)) return
    await supabase.from('organizations').update({ billing_status: 'active' }).eq('id', org.id)
    loadOrgs()
  }

  function startEdit(org) {
    setEditingId(org.id)
    setEditName(org.name)
    setEditSlug(org.slug)
    setSlugTouched(false)
  }

  function handleEditNameChange(value) {
    setEditName(value)
    if (!slugTouched) setEditSlug(slugify(value))
  }

  async function saveEdit(id) {
    await supabase
      .from('organizations')
      .update({ name: editName.trim(), slug: editSlug.trim() })
      .eq('id', id)
    setEditingId(null)
    loadOrgs()
  }

  const statusFiltered = orgs.filter((org) => {
    if (statusFilter === 'all') return true
    if (statusFilter === 'frozen') return org.billing_status === 'suspended'
    if (statusFilter === 'archived') return org.billing_status === 'canceled'
    return org.billing_status !== 'canceled'
  })

  const searched = statusFiltered.filter((org) => {
    if (!searchText) return true
    const q = searchText.toLowerCase()
    return org.name?.toLowerCase().includes(q) || org.slug?.toLowerCase().includes(q)
  })

  const sorted = [...searched].sort((a, b) => {
    let aVal, bVal
    if (sortField === 'status') {
      aVal = a.billing_status || ''
      bVal = b.billing_status || ''
    } else {
      aVal = a[sortField] || ''
      bVal = b[sortField] || ''
    }
    if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
    if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
    return 0
  })

  function handleExport() {
    exportToCSV(
      sorted,
      [
        { key: 'name', label: 'Name' },
        { key: 'slug', label: 'Slug' },
        { key: 'billing_status', label: 'Status' },
        { label: 'Created', value: (o) => new Date(o.created_at).toLocaleDateString() },
      ],
      'organizations-' + new Date().toISOString().slice(0, 10) + '.csv'
    )
  }

  return (
<div>
      <h2 className="page-title">Organizations</h2>

      <NewSubscriber onDone={loadOrgs} />

      <details style={{ marginBottom: 28 }}>
      <summary style={{ cursor: 'pointer', fontSize: 14, color: 'var(--mist)', marginBottom: 12 }}>Add a company without the subscriber setup (house or test accounts)</summary>
      <form className="inline-form" onSubmit={handleAdd} style={{ marginBottom: 8 }}>
        <div className="field">
          <label htmlFor="orgName">Organization name</label>
          <input
            id="orgName"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Comfort Zone HVAC"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="orgTz">Time zone</label>
          <select id="orgTz" value={newTz} onChange={(e) => setNewTz(e.target.value)}>
            {US_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
          </select>
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>The subscriber's operating zone (they can change it later)</span>
        </div>
        <div className="field">
          <label htmlFor="orgTrial">Trial length (days)</label>
          <input id="orgTrial" type="number" min="1" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} style={{ width: 100 }} />
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>Full access for this many days, then a grace freeze.</span>
        </div>
        <div className="field">
          <label htmlFor="orgGrace">Grace freeze (days)</label>
          <input id="orgGrace" type="number" min="0" value={graceDays} onChange={(e) => setGraceDays(e.target.value)} style={{ width: 100 }} />
          <span style={{ fontSize: 12, color: 'var(--mist)' }}>After the trial ends: locked, data preserved, pay to continue — then archived.</span>
        </div>
        <button className="auth-button" type="submit" disabled={saving}>
          {saving ? 'Adding…' : 'Add organization'}
        </button>
      </form>
      </details>

      {error && <div className="auth-error">{error}</div>}

      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ maxWidth: 220, marginBottom: 0 }}>
          <label htmlFor="statusFilter">Show</label>
          <select id="statusFilter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="current">Active &amp; frozen</option>
            <option value="frozen">Frozen only</option>
            <option value="archived">Archived only</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="field" style={{ marginBottom: 0, minWidth: 220 }}>
          <label htmlFor="searchBox">Search</label>
          <input
            id="searchBox"
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Name or slug…"
          />
        </div>
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <button className="logout-button" onClick={() => setShowColumnPicker(!showColumnPicker)}>
            Columns ▾
          </button>
          {showColumnPicker && (
            <div className="org-picker-list" style={{ right: 0, left: 'auto', minWidth: 180 }}>
              {COLUMNS.filter((c) => !c.required).map((col) => (
                <label key={col.key} className="org-picker-item" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={visibleColumns.includes(col.key)}
                    onChange={() => toggleColumn(col.key)}
                  />
                  {col.label}
                </label>
              ))}
            </div>
          )}
        </div>
        <button className="logout-button" style={{ marginBottom: 10 }} onClick={handleExport}>
          Export CSV
        </button>
        <p style={{ color: 'var(--mist)', fontSize: 14, margin: '0 0 12px' }}>
          {sorted.length} organization{sorted.length !== 1 ? 's' : ''}
        </p>
      </div>

      {loading ? (
        <p style={{ color: 'var(--mist)' }}>Loading…</p>
      ) : (
        <table className="org-table">
          <thead>
            <tr>
              <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('name')}>Name{sortArrow('name')}</th>
              {visibleColumns.includes('slug') && (
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('slug')}>Slug{sortArrow('slug')}</th>
              )}
              <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('status')}>Status{sortArrow('status')}</th>
              {visibleColumns.includes('created_at') && (
                <th style={{ cursor: 'pointer' }} onClick={() => toggleSort('created_at')}>Created{sortArrow('created_at')}</th>
              )}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((org) =>
              editingId === org.id ? (
                <tr key={org.id}>
                  <td><input type="text" value={editName} onChange={(e) => handleEditNameChange(e.target.value)} /></td>
                  {visibleColumns.includes('slug') && (
                    <td><input type="text" value={editSlug} onChange={(e) => { setEditSlug(e.target.value); setSlugTouched(true) }} /></td>
                  )}
                  <td>
                    <span className={`status-pill status-${org.billing_status}`}>
                      {org.billing_status}
                    </span>
                  </td>
                  {visibleColumns.includes('created_at') && <td>{new Date(org.created_at).toLocaleDateString()}</td>}
                  <td style={{ display: 'flex', gap: 8 }}>
                    <button className="auth-button" style={{ width: 'auto', padding: '6px 14px', margin: 0 }} onClick={() => saveEdit(org.id)}>Save</button>
                    <button className="logout-button" onClick={() => setEditingId(null)}>Cancel</button>
                  </td>
                </tr>
              ) : (
                <tr key={org.id}>
                  <td>{org.name}</td>
                  {visibleColumns.includes('slug') && <td>{org.slug}</td>}
                  <td>
                    <span
                      className={`status-pill status-${org.billing_status}`}
                      title={
                        org.billing_status === 'suspended'
                          ? (org.frozen_reason || 'No reason recorded')
                          : org.billing_status === 'canceled'
                          ? (org.canceled_reason || 'No reason recorded')
                          : ''
                      }
                    >
                      {org.billing_status}
                    </span>
                  </td>
                  {visibleColumns.includes('created_at') && <td>{new Date(org.created_at).toLocaleDateString()}</td>}
                  <td style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="logout-button" onClick={() => startEdit(org)}>Edit</button>
                    <button
                      className="logout-button"
                      title="Open this subscriber's setup page (agreement, payment, password, business details) in a new tab"
                      onClick={async () => {
                        const w = window.open('', '_blank')
                        const { data, error } = await supabase.functions.invoke('platform-billing', { body: { action: 'link', org_id: org.id } })
                        if (data?.url) { if (w) w.location.href = data.url; else window.open(data.url, '_blank') }
                        else { if (w) w.close(); alert(data?.error || error?.message || "Couldn't get the setup link.") }
                      }}
                    >
                      Setup page ↗
                    </button>
                    <button className="logout-button" onClick={() => { setInviteOrg(org); setInviteName(''); setInviteEmail(''); setInviteError(''); setInviteSuccess('') }}>Invite Admin</button>
                    <button
                      className="logout-button"
                      onClick={async () => {
                        const v = !org.clara_allowed
                        if (!v && !window.confirm(`Lock Clara for ${org.name}? Do this only if they haven't paid yet.`)) return
                        setOrgs((os) => os.map((x) => (x.id === org.id ? { ...x, clara_allowed: v } : x)))
                        await supabase.from('organizations').update({ clara_allowed: v }).eq('id', org.id)
                      }}
                      title={org.clara_allowed ? 'Clara is unlocked: OK to set up their Clara and texting number' : "Clara is locked until their first payment (free trial). Click to unlock early."}
                      style={org.clara_allowed ? { background: '#1B3A6B', color: '#fff', borderColor: '#1B3A6B' } : undefined}
                    >
                      {org.clara_allowed ? 'Clara ✓' : 'Clara 🔒'}
                    </button>
                    <button
                      className="logout-button"
                      onClick={() => toggleElements(org)}
                      title={entitled[org.id] ? 'Elements-HVAC Inventory is granted to this org' : 'Grant Elements-HVAC Inventory to this org'}
                      style={entitled[org.id] ? { background: '#1B3A6B', color: '#fff', borderColor: '#1B3A6B' } : undefined}
                    >
                      {entitled[org.id] ? 'Elements ✓' : 'Elements'}
                    </button>
                    <button
                      className="logout-button"
                      onClick={() => toggleHr(org)}
                      title={hrEntitled[org.id] ? 'HR module is granted to this org' : 'Grant the HR module to this org (includes Payroll)'}
                      style={hrEntitled[org.id] ? { background: '#1B3A6B', color: '#fff', borderColor: '#1B3A6B' } : undefined}
                    >
                      {hrEntitled[org.id] ? 'HR ✓' : 'HR'}
                    </button>
                    <button
                      className="logout-button"
                      onClick={() => togglePayroll(org)}
                      title={payrollEntitled[org.id] ? 'Payroll module is granted to this org' : 'Grant the standalone Payroll module to this org'}
                      style={payrollEntitled[org.id] ? { background: '#1B3A6B', color: '#fff', borderColor: '#1B3A6B' } : undefined}
                    >
                      {payrollEntitled[org.id] ? 'Payroll ✓' : 'Payroll'}
                    </button>
                    <select
                      title="Field App → Admin → Edit Pricebook works on this one pricebook"
                      value={org.field_pricebook || 'res_flat_rate'}
                      onChange={async (e) => {
                        const v = e.target.value
                        setOrgs((os) => os.map((x) => (x.id === org.id ? { ...x, field_pricebook: v } : x)))
                        await supabase.from('organizations').update({ field_pricebook: v }).eq('id', org.id)
                      }}
                      style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 12.5 }}
                    >
                      <option value="res_flat_rate">Field pricebook: Res Flat Rate</option>
                      <option value="duct_cleaning">Field pricebook: Duct Cleaning</option>
                      <option value="time_materials">Field pricebook: Time &amp; Materials</option>
                    </select>
                    <button
                      className="logout-button"
                      onClick={() => toggleTools(org)}
                      title={toolsEnabled[org.id] ? 'Tools & Office Equipment Management is granted to this org' : 'Grant the Tools & Office Equipment Management module to this org'}
                      style={toolsEnabled[org.id] ? { background: '#1B3A6B', color: '#fff', borderColor: '#1B3A6B' } : undefined}
                    >
                      {toolsEnabled[org.id] ? 'Tools ✓' : 'Tools'}
                    </button>
                    {org.billing_status === 'canceled' ? (
                      <button className="logout-button" onClick={() => reinstateOrg(org)}>Reinstate</button>
                    ) : (
                      <>
                        <button className="logout-button" onClick={() => toggleFreeze(org)}>
                          {org.billing_status === 'suspended' ? 'Unfreeze' : 'Freeze'}
                        </button>
                        <button className="logout-button" onClick={() => archiveOrg(org)}>Archive</button>
                      </>
                    )}
                  </td>
                </tr>
              )
            )}
            {sorted.length === 0 && (
              <tr><td colSpan="5" style={{ color: 'var(--mist)' }}>No organizations found.</td></tr>
            )}
          </tbody>
        </table>
      )}

      {inviteOrg && (
        <div onClick={() => setInviteOrg(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 24, width: '100%', maxWidth: 440, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
            <h3 style={{ margin: '0 0 4px' }}>Invite Admin — {inviteOrg.name}</h3>
            <p style={{ color: 'var(--mist, #667)', fontSize: 14, marginTop: 0 }}>
              Creates the first administrator for this organization and emails them an invite to set their password. They&apos;ll run this company independently.
            </p>
            <form onSubmit={inviteAdmin}>
              <div className="field">
                <label>Full name</label>
                <input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="e.g. Stacy Jones" autoFocus />
              </div>
              <div className="field">
                <label>Email</label>
                <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="admin@company.com" />
                <p style={{ color: 'var(--mist, #667)', fontSize: 12.5, marginTop: 4 }}>Must be unique across all organizations — an email can only belong to one account.</p>
              </div>
              {inviteError && <p style={{ color: '#C0392B', fontSize: 13.5 }}>{inviteError}</p>}
              {inviteSuccess && <p style={{ color: '#1F7A43', fontSize: 13.5, fontWeight: 600 }}>{inviteSuccess}</p>}
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="auth-button" style={{ width: 'auto' }} type="submit" disabled={inviteSaving}>{inviteSaving ? 'Sending…' : 'Send admin invite'}</button>
                <button className="logout-button" type="button" onClick={() => setInviteOrg(null)}>Close</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

