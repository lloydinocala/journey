// Prospecting — Journey Platform's own outbound pipeline (super admins only).
// Florida HVAC contractors come from public DBPR license records, refreshed weekly by the
// prospect-import edge function. Nothing here is ever deleted: the database refuses deletes,
// keeps every change of license holder, and blocks any send to an opted-out address.
import { Fragment, useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import { supabase } from '../../utils/supabase'
import ProspectCompanies from './ProspectCompanies'
import OutreachQueue from './OutreachQueue'
import ProspectVisits from './ProspectVisits'
import QuincyBrief from '../../QuincyBrief'
import './marketing.css'

const JOURNEY_ORG = '5bb0e0a2-9a0a-4f45-96b9-69e7fe31ba8b'
const STAGES = [
  ['found', 'Found'], ['researched', 'Researched'], ['contacted', 'Emailed'], ['replied', 'Replied'],
  ['interested', 'Interested'], ['demo_booked', 'Demo booked'], ['subscribed', 'Subscribed'],
]
const fmt = (n) => (n ?? 0).toLocaleString()
const money = (n) => (n == null ? '—' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const per100 = (cost, count) => (count ? money((Number(cost) / count) * 100) : '—')
const phoneFmt = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p }
const day = (ts) => (ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 11.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.02em', borderBottom: '1px solid var(--line)', whiteSpace: 'nowrap' }
const td = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid var(--line-2)' }
const num = { ...td, textAlign: 'right', fontFamily: 'var(--mono)' }
const input = { padding: '8px 11px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14 }

function saveXlsx(rows, sheet, filename) {
  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!cols'] = rows[0].map((h) => ({ wch: Math.max(12, String(h).length + 4) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheet)
  XLSX.writeFile(wb, filename)
}

export default function Prospecting({ profile }) {
  const isSuper = profile?.role === 'super_admin'
  const [summary, setSummary] = useState(null)
  const [settings, setSettings] = useState(null)
  const [runs, setRuns] = useState([])
  const [counts, setCounts] = useState({})
  const [optouts, setOptouts] = useState([])
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState('')
  const [form, setForm] = useState({ email: '', person: '', kind: 'personal' })
  const [county, setCounty] = useState(null)        // county code shown in the Companies list (null = all of Florida)
  const [reloadKey, setReloadKey] = useState(0)
  const [pb, setPb] = useState(null)                  // playbook decisions being edited
  const [progress, setProgress] = useState(null)
  const [costs, setCosts] = useState(null)         // month-to-date AI costs for research and email
  const [waiting, setWaiting] = useState(null)       // drafts, replies and sending status for Quincy's summary

  async function load() {
    const [{ data: s }, { data: st }, { data: r }, { data: o }] = await Promise.all([
      supabase.rpc('marketing_outreach_pipeline_summary', { p_org: JOURNEY_ORG }),
      supabase.from('marketing_outreach_settings').select('*').eq('org_id', JOURNEY_ORG).maybeSingle(),
      supabase.from('marketing_prospect_import_runs').select('id, state, status, rows_total, rows_kept, companies_new, licenses_new, licenses_changed, licenses_missing, error, started_at, finished_at')
        .order('started_at', { ascending: false }).limit(6),
      supabase.from('marketing_outreach_suppression').select('id, email, person_name, email_kind, reason, status, created_at')
        .eq('org_id', JOURNEY_ORG).order('created_at', { ascending: false }).limit(200),
    ])
    setSummary(s || [])
    supabase.rpc('marketing_outreach_research_progress', { p_org: JOURNEY_ORG }).then(({ data }) => setProgress(data || null))
    supabase.rpc('marketing_prospecting_costs').then(({ data }) => setCosts(data || null))
    Promise.all([
      supabase.rpc('marketing_outreach_queue', { p_status: 'draft', p_limit: 1 }),
      supabase.rpc('marketing_outreach_replies_list', { p_open_only: true, p_limit: 1 }),
      supabase.rpc('marketing_outreach_sending_status'),
    ]).then(([qq, rr, ss]) => setWaiting({
      emails: qq.data?.counts || {}, candidates: qq.data?.candidates ?? null,
      openReplies: rr.data?.open ?? null,
      sending: ss.data ? { paused: ss.data.paused, window: ss.data.window, approvedWaiting: ss.data.approved_waiting,
        mailboxes: (ss.data.mailboxes || []).map((m) => ({ address: m.address, active: m.active, warmup: m.warmup_status, sentToday: m.sent_today, limitToday: m.cap_today, passwordSaved: m.has_password, lastTest: m.last_test_result || null })) } : null,
    }))
    setSettings(st || null)
    setRuns(r || [])
    setOptouts(o || [])
    const c = async (t, f) => { let x = supabase.from(t).select('*', { count: 'exact', head: true }); x = f ? f(x) : x; return (await x).count || 0 }
    setCounts({
      active: await c('marketing_prospect_companies', (x) => x.eq('status', 'active')),
      licenses: await c('marketing_prospect_licenses', (x) => x.eq('is_active', true)),
      changes: await c('marketing_prospect_license_history'),
      contacts: await c('marketing_prospect_contacts'),
    })
  }
  useEffect(() => { if (isSuper) load() }, [isSuper])

  // County rollup: one row per county, a column per stage
  const counties = useMemo(() => {
    const m = {}
    for (const r of summary || []) {
      const k = r.county_code ?? ''
      m[k] = m[k] || { code: k, name: r.county_name, total: 0 }
      m[k][r.stage] = (m[k][r.stage] || 0) + Number(r.companies)
      m[k].total += Number(r.companies)
    }
    // Florida counties A-Z, then companies with no address, then out-of-state companies A-Z
    const rank = (c) => (String(c.name).startsWith('Out of state') ? 2 : (c.code === '' || c.code === '99') ? 1 : 0)
    return Object.values(m).sort((a, b) => rank(a) - rank(b) || String(a.name).localeCompare(String(b.name)))
  }, [summary])
  const excluded = new Set(settings?.exclude_counties || [])
  const inPipeline = counties.reduce((t, c) => t + c.total, 0)
  const reachable = counties.filter((c) => !excluded.has(c.code)).reduce((t, c) => t + c.total, 0)

  async function search(e) {
    e?.preventDefault()
    if (q.trim().length < 2) return
    setBusy('search')
    const { data } = await supabase.from('marketing_prospect_companies')
      .select('id, name, city, county_name, status, is_sole_proprietor, marketing_prospect_licenses(license_key, occupation, license_class, licensee_name, is_active), marketing_outreach_targets(stage, org_id)')
      .ilike('name', `%${q.trim()}%`).order('name').limit(50)
    setResults(data || [])
    setBusy('')
  }

  async function runImport() {
    setBusy('import'); setNote('')
    const { data, error } = await supabase.functions.invoke('prospect-import', { body: { state: 'FL' } })
    setBusy('')
    if (error) { setNote('The check failed: ' + error.message); return }
    setNote(data?.skipped ? 'Florida has not published new license data since the last import.'
      : `Imported: ${fmt(data?.result?.companies_new)} new companies, ${fmt(data?.result?.licenses_changed)} license changes, ${fmt(data?.new_pipeline_entries)} added to the pipeline.`)
    load()
  }

  async function saveSetting(patch) {
    const { error } = await supabase.from('marketing_outreach_settings').update({ ...patch, updated_by: profile?.id }).eq('org_id', JOURNEY_ORG)
    if (error) { setNote(error.message); return }
    setSettings({ ...settings, ...patch })
  }

  function toggleAutopilot() {
    const on = !settings?.research_autopilot
    if (on && !window.confirm(`Turn on research autopilot?\n\nQuincy will research up to ${settings?.research_daily_cap ?? 100} companies a day in the background, at roughly 20–30 cents each (an estimate). You can turn it off at any time.`)) return
    saveSetting({ research_autopilot: on })
  }

  function toggleCounty(code) {
    const next = excluded.has(code) ? [...excluded].filter((c) => c !== code) : [...excluded, code]
    saveSetting({ exclude_counties: next })
  }

  async function addOptout(e) {
    e.preventDefault()
    const email = form.email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setNote('Enter a valid email address.'); return }
    const { error } = await supabase.from('marketing_outreach_suppression').insert({
      org_id: JOURNEY_ORG, email, person_name: form.person.trim() || null, email_kind: form.kind, reason: 'manual', created_by: profile?.id,
    })
    if (error) { setNote(error.message); return }
    setForm({ email: '', person: '', kind: 'personal' }); setNote(`${email} is on the do-not-contact list.`)
    load()
  }

  async function exportCounties() {
    const head = ['County', 'Companies', ...STAGES.map((s) => s[1]), 'Excluded from first campaign']
    const rows = counties.map((c) => [c.name, c.total, ...STAGES.map((s) => c[s[0]] || 0), excluded.has(c.code) ? 'Yes' : ''])
    saveXlsx([head, ...rows], 'Counties', 'Journey Prospecting - Florida counties.xlsx')
  }

  function showCounty(code) {
    setCounty(code)
    setTimeout(() => document.getElementById('prospect-companies')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  const countyName = county == null ? 'Florida' : (counties.find((c) => c.code === county)?.name || 'this county')

  async function runResearch(recheck) {
    setBusy(recheck ? 'recheck' : 'research'); setNote('')
    const body = recheck ? { recheck: true, limit: 5 } : { limit: 5 }
    if (county != null) body.county_code = county
    if (recheck) {
      const { data: d } = await supabase.rpc('marketing_prospect_company_rows', { p_county: county, p_researched_only: true, p_search: null, p_missing: 'any', p_limit: 200, p_offset: 0 })
      body.company_ids = (d?.rows || []).filter((c) => (c.research_pass ?? 1) < 2 && ['found', 'no_web_presence'].includes(c.research_status)).slice(0, 5).map((c) => c.id)
      if (!body.company_ids.length) { setBusy(''); setNote(`No companies in ${countyName} are waiting for a second look.`); return }
    }
    const { data, error } = await supabase.functions.invoke('prospect-research', { body })
    setBusy('')
    if (error || data?.error) { setNote('Research failed: ' + (error?.message || data?.error)); return }
    const done = data?.done || []
    setNote(done.length ? (recheck ? 'Second look: ' : 'Researched: ') + done.map((d) => d.error ? `${d.company} (failed)` : `${d.company} (${[d.phone && 'phone', d.website && 'website', d.form && 'contact form', d.emails && `${d.emails} email${d.emails > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'nothing found'})`).join('; ') + '.'
      : (data?.note || 'Nothing left to research here.'))
    setReloadKey((k) => k + 1)
    load()
  }

  function editPlaybook() {
    setPb({
      fit_cutoff: settings?.fit_cutoff ?? 60, sequence_emails: settings?.sequence_emails ?? 3, sign_name: settings?.sign_name || 'Lloyd Brooks',
      sign_title: settings?.sign_title || 'Founder, Journey-HVAC', sign_phone: settings?.sign_phone || '(844) 625-1351',
      mention_offer: 'trial', playbook_notes: settings?.playbook_notes || '',
    })
  }
  async function savePlaybook(approve) {
    const patch = { ...pb, fit_cutoff: Math.max(0, Math.min(100, Number(pb.fit_cutoff) || 60)), sequence_emails: Number(pb.sequence_emails) === 2 ? 2 : 3 }
    if (approve) { patch.playbook_approved_at = new Date().toISOString(); patch.playbook_approved_by = profile?.id }
    await saveSetting(patch)
    setPb(null)
    setNote(approve ? 'Playbook approved. Quincy will draft emails this way once drafting is built.' : 'Playbook decisions saved.')
  }

  if (!isSuper) {
    return <div className="mkt mkt--permit"><div className="view-head"><h2>Prospecting</h2><p>This page is for Journey Platform administrators.</p></div></div>
  }

  const last = runs.find((r) => r.status === 'imported')
  const lastRun = runs[0]
  const quincyContext = {
    floridaCompaniesActive: counts.active, activeLicenses: counts.licenses, companiesInPipeline: inPipeline,
    companiesInIncludedCounties: reachable, companiesInExcludedCounties: inPipeline - reachable,
    numberOfExcludedCounties: excluded.size, excludedCountyNames: counties.filter((c) => excluded.has(c.code)).map((c) => c.name),
    doNotContact: optouts.filter((o) => o.status === 'active').length,
    playbook: settings?.playbook_approved_at ? `approved ${day(settings.playbook_approved_at)}` : 'not approved yet',
    sendingPaused: !!settings?.sending_paused, dailySendLimit: settings?.daily_cap ?? 20,
    researchAutopilot: settings?.research_autopilot ? 'on' : 'off', researchPerDay: settings?.research_daily_cap ?? 100,
    research: progress || {},
    emailsByStatus: waiting?.emails || {}, companiesReadyForAFirstEmail: waiting?.candidates == null ? null : (waiting.candidates >= 20 ? '20 or more (counting stops at 20)' : waiting.candidates),
    prospectRepliesNotHandled: waiting?.openReplies, sending: waiting?.sending,
    stateData: { lastSuccessfulImport: last ? day(last.finished_at) : 'none yet', lastCheck: lastRun ? { started: day(lastRun.started_at), result: lastRun.status, error: lastRun.error || null } : null },
    today: day(new Date()),
    costsThisMonth: costs ? { companiesResearched: costs.research_count, researchCost: money(costs.research_cost), researchCostPer100: per100(costs.research_cost, costs.research_count),
      emailsDrafted: costs.emails_drafted, emailCost: money(costs.email_cost), emailCostPer100: per100(costs.email_cost, costs.emails_drafted) } : null,
  }
  const monthName = new Date().toLocaleDateString('en-US', { month: 'long' })
  const est = (v) => (Number(v) > 0 ? `includes ${money(v)} estimated for days before cost tracking began (Dec 10)` : null)
  return (
    <div className="mkt mkt--permit">
      <div className="view-head">
        <h2>Prospecting</h2>
        <p>Every licensed HVAC contractor in Florida, from the state's public license records, refreshed every week. Quincy researches each one and drafts an email; nothing is sent until you approve it. Records are never deleted, and anyone who opts out is never emailed again.</p>
      </div>

      <div className="kpis">
        <div className="kpi"><div className="label">Active FL HVAC companies</div><div className="val">{fmt(counts.active)}</div><div className="sub">{fmt(counts.licenses)} active licenses</div></div>
        <div className="kpi"><div className="label">In Journey's pipeline</div><div className="val">{fmt(inPipeline)}</div><div className="sub">{fmt(reachable)} outside excluded counties</div></div>
        <div className="kpi"><div className="label">Researched</div><div className="val">{fmt(progress?.researched)}</div><div className="sub">{fmt(progress?.with_email)} with a published email</div></div>
        <div className="kpi"><div className="label">License changes logged</div><div className="val">{fmt(counts.changes)}</div><div className="sub">new holders, status, class</div></div>
        <div className="kpi"><div className="label">Do not contact</div><div className="val">{fmt(optouts.filter((o) => o.status === 'active').length)}</div><div className="sub">permanent</div></div>
      </div>

      <div className="kpis kpis--costs">
        <div className="kpi"><div className="label">Companies researched · {monthName}</div><div className="val">{fmt(costs?.research_count)}</div><div className="sub">{costs?.research_second_looks ? `incl. ${fmt(costs.research_second_looks)} second looks` : 'research by Quincy'}</div></div>
        <div className="kpi"><div className="label">Research cost per 100 companies</div><div className="val">{costs ? per100(costs.research_cost, costs.research_count) : '—'}</div><div className="sub">AI + web searches</div></div>
        <div className="kpi" title={est(costs?.research_estimated_cost) || ''}><div className="label">Research cost · month to date</div><div className="val">{money(costs?.research_cost)}</div><div className="sub">{Number(costs?.research_estimated_cost) > 0 ? `${money(costs.research_estimated_cost)} of it estimated (before Dec 10)` : 'from each AI call'}</div></div>
        <div className="kpi"><div className="label">Emails drafted · {monthName}</div><div className="val">{fmt(costs?.emails_drafted)}</div><div className="sub">first emails + follow-ups</div></div>
        <div className="kpi"><div className="label">Email cost per 100 emails</div><div className="val">{costs ? per100(costs.email_cost, costs.emails_drafted) : '—'}</div><div className="sub">drafting + reply sorting</div></div>
        <div className="kpi" title={est(costs?.email_estimated_cost) || ''}><div className="label">Email cost · month to date</div><div className="val">{money(costs?.email_cost)}</div><div className="sub">{Number(costs?.email_estimated_cost) > 0 ? `${money(costs.email_estimated_cost)} of it estimated (before Dec 10)` : 'sending itself is free'}</div></div>
      </div>

      <div className="mb16">
        <QuincyBrief kind="prospecting" context={quincyContext} title="Quincy's summary of this page" label="✦ Quincy: summarize this page for me" textSize={17} />
      </div>

      {note && <div className="card mb16"><div className="card-body" style={{ padding: '12px 18px' }}>{note}</div></div>}

      {settings?.playbook_approved_at && <OutreachQueue settings={settings} saveSetting={saveSetting} />}

      <ProspectVisits />

      <div className="card mb16">
        <div className="card-head">
          <h3>Sending</h3>
          <span className="tag" style={settings?.sending_paused ? { background: 'var(--amber-soft)', color: 'var(--amber)' } : { background: 'var(--green-soft)', color: 'var(--green)' }}>
            {settings?.sending_paused ? 'Paused' : 'On'}
          </span>
          <div className="spacer" />
          <label className="muted" style={{ fontSize: 13 }}>Daily limit&nbsp;
            <input type="number" min="0" max="60" value={settings?.daily_cap ?? 20} style={{ ...input, width: 80 }}
              onChange={(e) => setSettings({ ...settings, daily_cap: e.target.value })}
              onBlur={(e) => saveSetting({ daily_cap: Math.max(0, Math.min(60, Number(e.target.value) || 0)) })} />
          </label>
        </div>
        <div className="card-body">
          <p className="muted" style={{ margin: 0 }}>
            Sending stays paused until the outreach mailboxes are warmed and the first emails are approved. The database itself refuses to send anything while this is paused, or to any address that has opted out.
          </p>
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Research autopilot</h3>
          <span className="tag" style={settings?.research_autopilot ? { background: 'var(--green-soft)', color: 'var(--green)' } : { background: 'var(--amber-soft)', color: 'var(--amber)' }}>
            {settings?.research_autopilot ? 'On' : 'Off'}
          </span>
          <div className="spacer" />
          <label className="muted" style={{ fontSize: 13 }}>Companies per day&nbsp;
            <input type="number" min="0" max="2000" step="25" value={settings?.research_daily_cap ?? 100} style={{ ...input, width: 90 }}
              onChange={(e) => setSettings({ ...settings, research_daily_cap: e.target.value })}
              onBlur={(e) => saveSetting({ research_daily_cap: Math.max(0, Math.min(2000, Number(e.target.value) || 0)) })} />
          </label>
          <button className={'btn' + (settings?.research_autopilot ? ' reject' : ' approve')} onClick={toggleAutopilot}>
            {settings?.research_autopilot ? 'Turn off' : 'Turn on'}
          </button>
        </div>
        <div className="card-body">
          <p className="muted" style={{ margin: '0 0 12px' }}>
            Quincy researches companies in the background every 15 minutes until the daily number is reached: home counties first (Marion, Lake, Sumter, Citrus, Levy, Alachua), then the rest of Florida.
            In each county it first researches every company, then gives a deeper second look to any still missing a phone, website or email.
            At about 20–30 cents per company (an estimate; check your Anthropic bill), {fmt(Number(settings?.research_daily_cap ?? 100))} a day is roughly ${fmt(Math.round(Number(settings?.research_daily_cap ?? 100) * 0.20))}–${fmt(Math.round(Number(settings?.research_daily_cap ?? 100) * 0.30))} a day
            {progress?.waiting ? `, and the remaining ${fmt(progress.waiting)} companies would take about ${fmt(Math.ceil(progress.waiting / Math.max(1, Number(settings?.research_daily_cap ?? 100))))} days` : ''}.
          </p>
          <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', fontSize: 13 }}>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.today)}</b><div className="muted">researched today</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.researched)}</b><div className="muted">researched in all</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.operating)}</b><div className="muted">operating HVAC companies</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.operating_with_phone)}</b><div className="muted">of those with a business phone</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.with_website)}</b><div className="muted">with a website</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.with_email)}</b><div className="muted">with a published email</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.with_form)}</b><div className="muted">with a website contact form</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.with_facebook)}</b><div className="muted">with a Facebook page</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.no_presence)}</b><div className="muted">no web presence found</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.set_aside)}</b><div className="muted">closed or not HVAC</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.second_look_waiting)}</b><div className="muted">waiting for a second look</div></div>
            <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18 }}>{fmt(progress?.waiting)}</b><div className="muted">still waiting</div></div>
            {progress?.errors > 0 && <div><b style={{ fontFamily: 'var(--mono)', fontSize: 18, color: 'var(--red)' }}>{fmt(progress.errors)}</b><div className="muted">couldn't be researched</div></div>}
          </div>
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Outreach playbook decisions</h3>
          <span className="sub">From "Journey Outreach Playbook Draft"; how Quincy will write and who gets emailed</span>
          <span className="tag" style={settings?.playbook_approved_at ? { background: 'var(--green-soft)', color: 'var(--green)' } : { background: 'var(--amber-soft)', color: 'var(--amber)' }}>
            {settings?.playbook_approved_at ? `Approved ${day(settings.playbook_approved_at)}` : 'Not approved yet'}
          </span>
          <div className="spacer" />
          {!pb && <button className="btn" onClick={editPlaybook}>Edit</button>}
        </div>
        <div className="card-body">
          {!pb ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 13 }}>
              <div><div className="muted">Who gets an email</div><b>Fit score {settings?.fit_cutoff ?? 60} or higher</b></div>
              <div><div className="muted">Emails per company</div><b>{(settings?.sequence_emails ?? 3) === 2 ? 'First email + 1 follow-up' : 'First email + 2 follow-ups'}</b></div>
              <div><div className="muted">Signed as</div><b>{settings?.sign_name || 'Lloyd Brooks'}, {settings?.sign_title || 'Founder, Journey-HVAC'}</b></div>
              <div><div className="muted">Phone in signature</div><b>{settings?.sign_phone || '(844) 625-1351'}</b></div>
              <div style={{ gridColumn: '1 / -1' }}><div className="muted">How the emails work</div>
                <div><b>First email:</b> your exact words, every time: "Do you have time to help?" / "With the holidays here, do you have room in your schedule for one more job? Permit required." signed Lloyd Brooks. "I visited your Facebook page." is added only after a recorded visit. The only goal is a reply.</div>
                <div><b>Follow-up:</b> a polite nudge with a different easy question and one line on who you are.</div>
                <div><b>Last email:</b> closes the loop politely and makes the one offer: a short demo, the website and the Free Trial.</div>
                <div className="muted" style={{ fontSize: 12 }}>Emails never mention price, and never pose as a customer.</div></div>
              {settings?.playbook_notes && <div style={{ gridColumn: '1 / -1' }}><div className="muted">Your changes to the offer and tone</div><div style={{ whiteSpace: 'pre-wrap' }}>{settings.playbook_notes}</div></div>}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12, fontSize: 13, maxWidth: 760 }}>
              <label>1. Changes to the offer and tone (leave empty if the draft is right)<br />
                <textarea rows={3} style={{ ...input, width: '100%' }} value={pb.playbook_notes} onChange={(e) => setPb({ ...pb, playbook_notes: e.target.value })} /></label>
              <label>2. Email companies with a fit score of at least&nbsp;
                <input type="number" min="0" max="100" style={{ ...input, width: 80 }} value={pb.fit_cutoff} onChange={(e) => setPb({ ...pb, fit_cutoff: e.target.value })} /></label>
              <label>3. Emails per company&nbsp;
                <select style={input} value={pb.sequence_emails} onChange={(e) => setPb({ ...pb, sequence_emails: Number(e.target.value) })}>
                  <option value={3}>First email + 2 follow-ups</option><option value={2}>First email + 1 follow-up</option>
                </select></label>
              <div>4. Signed as&nbsp;
                <input style={{ ...input, width: 180 }} value={pb.sign_name} onChange={(e) => setPb({ ...pb, sign_name: e.target.value })} />&nbsp;
                <input style={{ ...input, width: 240 }} value={pb.sign_title} onChange={(e) => setPb({ ...pb, sign_title: e.target.value })} /></div>
              <div>5. The offer: <b>A short demo, and mention the free trial.</b> <span className="muted">Emails never mention price.</span></div>
              <label>6. Phone number in the signature&nbsp;
                <input style={{ ...input, width: 180 }} value={pb.sign_phone} onChange={(e) => setPb({ ...pb, sign_phone: e.target.value })} /></label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn approve" onClick={() => savePlaybook(true)}>Save and approve</button>
                <button className="btn" onClick={() => savePlaybook(false)}>Save without approving</button>
                <button className="btn ghost" onClick={() => setPb(null)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Florida by county</h3>
          <span className="sub">Click a county's name to see its companies below</span>
          <div className="spacer" />
          <button className="btn" onClick={exportCounties} disabled={!counties.length}>Download counties (Excel)</button>
        </div>
        <div style={{ maxHeight: 460, overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ position: 'sticky', top: 0, background: '#fff' }}>
              <tr><th style={th}>County</th><th style={{ ...th, textAlign: 'right' }}>Companies</th>
                {STAGES.slice(1).map((s) => <th key={s[0]} style={{ ...th, textAlign: 'right' }}>{s[1]}</th>)}
                <th style={th}>First campaign</th></tr>
            </thead>
            <tbody>
              {summary === null && <tr><td style={td} colSpan={9}>Loading…</td></tr>}
              {counties.map((c) => (
                <tr key={c.code} style={excluded.has(c.code) ? { color: 'var(--ink-3)' } : null}>
                  <td style={td}>
                    <button onClick={() => showCounty(c.code)} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--azure)', fontWeight: county === c.code ? 700 : 500, fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}>{c.name}</button>
                  </td>
                  <td style={num}>{fmt(c.total)}</td>
                  {STAGES.slice(1).map((s) => <td key={s[0]} style={num}>{c[s[0]] ? fmt(c[s[0]]) : ''}</td>)}
                  <td style={td}>
                    <button className={'btn' + (excluded.has(c.code) ? ' reject' : ' ghost')} style={{ padding: '3px 10px' }} onClick={() => toggleCounty(c.code)}>
                      {excluded.has(c.code) ? 'Excluded' : 'Included'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ProspectCompanies counties={counties} county={county} setCounty={setCounty} onChanged={load} reloadKey={reloadKey}
        actions={<>
          <button className="btn approve" onClick={() => runResearch(false)} disabled={!!busy} title={`Research the next 5 not-yet-researched companies in ${countyName}`}>{busy === 'research' ? 'Researching… (about a minute)' : 'Research next 5'}</button>
          <button className="btn" onClick={() => runResearch(true)} disabled={!!busy} title={`A deeper search for companies in ${countyName} still missing a phone, website or email`}>{busy === 'recheck' ? 'Looking again… (about 2 minutes)' : 'Second look (5)'}</button>
        </>} />

      <div className="card mb16">
        <div className="card-head"><h3>Find a company</h3></div>
        <div className="card-body">
          <form onSubmit={search} style={{ display: 'flex', gap: 10 }}>
            <input style={{ ...input, flex: 1 }} placeholder="Company name, e.g. Absolute Air" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn" disabled={busy === 'search'}>Search</button>
          </form>
          {results && (
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 14 }}>
              <thead><tr><th style={th}>Company</th><th style={th}>City</th><th style={th}>County</th><th style={th}>Licenses (holder)</th><th style={th}>Stage</th></tr></thead>
              <tbody>
                {!results.length && <tr><td style={td} colSpan={5}>No matching companies.</td></tr>}
                {results.map((c) => {
                  const stage = (c.marketing_outreach_targets || []).find((t) => t.org_id === JOURNEY_ORG)?.stage
                  return (
                    <tr key={c.id}>
                      <td style={td}><b>{c.name}</b>{c.status !== 'active' && <span className="muted"> · {c.status}</span>}</td>
                      <td style={td}>{c.city}</td>
                      <td style={td}>{c.county_name}</td>
                      <td style={td}>{(c.marketing_prospect_licenses || []).map((l) => (
                        <div key={l.license_key} style={l.is_active ? null : { color: 'var(--ink-3)' }}>
                          {l.license_key}{l.license_class ? ` (Class ${l.license_class})` : ''} · {l.licensee_name}{l.is_active ? '' : ' · inactive'}
                        </div>))}</td>
                      <td style={td}>{(STAGES.find((s) => s[0] === stage) || [stage, stage || '—'])[1]}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>Do not contact</h3>
          <span className="sub">Opt-outs are permanent and cannot be removed</span>
        </div>
        <div className="card-body">
          <form onSubmit={addOptout} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <input style={{ ...input, flex: 2, minWidth: 220 }} placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input style={{ ...input, flex: 2, minWidth: 180 }} placeholder="Person's name (if known)" value={form.person} onChange={(e) => setForm({ ...form, person: e.target.value })} />
            <select style={input} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="personal">Personal address (bob@…)</option>
              <option value="shared">Shared address (office@…)</option>
            </select>
            <button className="btn reject">Add to do-not-contact</button>
          </form>
          {!optouts.length ? <p className="muted" style={{ margin: 0 }}>No opt-outs yet.</p> : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr><th style={th}>Email</th><th style={th}>Person</th><th style={th}>Address type</th><th style={th}>Reason</th><th style={th}>Added</th><th style={th}>Status</th></tr></thead>
              <tbody>{optouts.map((o) => (
                <tr key={o.id}><td style={td}>{o.email}</td><td style={td}>{o.person_name || '—'}</td><td style={td}>{o.email_kind}</td>
                  <td style={td}>{o.reason.replace(/_/g, ' ')}</td><td style={td}>{day(o.created_at)}</td>
                  <td style={td}>{o.status === 'active' ? 'Do not contact' : 'License holder changed'}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card mb16">
        <div className="card-head">
          <h3>State data</h3>
          <span className="sub">Florida DBPR construction licensees · checked every Monday · last import {day(last?.finished_at)}</span>
          <div className="spacer" />
          <button className="btn" onClick={runImport} disabled={busy === 'import'}>{busy === 'import' ? 'Checking…' : 'Check for new data now'}</button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Started</th><th style={th}>Result</th><th style={{ ...th, textAlign: 'right' }}>HVAC licenses</th><th style={{ ...th, textAlign: 'right' }}>New companies</th><th style={{ ...th, textAlign: 'right' }}>License changes</th><th style={{ ...th, textAlign: 'right' }}>No longer listed</th></tr></thead>
          <tbody>{runs.map((r) => (
            <tr key={r.id}><td style={td}>{day(r.started_at)}</td>
              <td style={td}>{r.status === 'imported' ? 'Imported' : r.status === 'failed' ? <span style={{ color: 'var(--red)' }} title={r.error || ''}>Failed</span> : 'Loading'}</td>
              <td style={num}>{fmt(r.rows_kept)}</td><td style={num}>{fmt(r.companies_new)}</td><td style={num}>{fmt(r.licenses_changed)}</td><td style={num}>{fmt(r.licenses_missing)}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
