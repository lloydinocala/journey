import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from './utils/supabase'
import InvoiceDocument from './InvoiceDocument'
import PMReportDocument from './PMReportDocument'

export default function PublicInvoice() {
  const { invoiceId } = useParams()
  const navBack = useNavigate()
  const [qs] = useSearchParams()
  // Opened from the customer portal/app: show a way back (otherwise the page is a dead end in the app).
  const fromPortal = qs.get('from') === 'portal'
  const [downloading, setDownloading] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payingNow, setPayingNow] = useState(false)
  const [payError, setPayError] = useState('')
  const [deciding, setDeciding] = useState(false)
  const [decideError, setDecideError] = useState('')
  const [decidedStatus, setDecidedStatus] = useState('')
  const [methodBusy, setMethodBusy] = useState('')     // which method button is saving
  const [methodDone, setMethodDone] = useState('')     // recorded non-card choice
  const [methodError, setMethodError] = useState('')
  const [finOpen, setFinOpen] = useState(false)        // financing menu shown
  const [finOpts, setFinOpts] = useState([])           // applicable financing options
  const [finLoading, setFinLoading] = useState(false)
  const [explain, setExplain] = useState({ open: false, loading: false, text: '', err: '' })
  const [callBusy, setCallBusy] = useState(false)       // Call Me First saving
  const [callRequested, setCallRequested] = useState(false)

  async function explainCharges() {
    setExplain({ open: true, loading: true, text: '', err: '' })
    const { data: result, error } = await supabase.functions.invoke('explain-invoice', { body: { invoiceId } })
    if (error || result?.error) { setExplain({ open: true, loading: false, text: '', err: result?.error || error?.message || 'Could not load an explanation right now.' }); return }
    setExplain({ open: true, loading: false, text: result?.text || '', err: '' })
  }

  async function handleDecision(d) {
    setDeciding(true); setDecideError('')
    const { data: result, error } = await supabase.rpc('record_customer_estimate_decision', { p_estimate_id: invoiceId, p_decision: d })
    setDeciding(false)
    if (error) setDecideError(error.message)
    else setDecidedStatus(result || (d === 'approved' ? 'Approved' : 'Declined'))
  }

  // Call Me First: record the request (stamps call_requested_at server-side so the office
  // gets its emergency callback alert) and leave the estimate unapproved so it still shows
  // in follow-ups. We show the reassurance message even if the stamp hiccups — the unapproved
  // follow-up is the safety net.
  async function handleCallMe() {
    setCallBusy(true)
    try { await supabase.rpc('record_customer_estimate_decision', { p_estimate_id: invoiceId, p_decision: 'call_requested' }) } catch (_) { /* follow-up safety net still catches it */ }
    setCallBusy(false)
    setCallRequested(true)
  }

  async function handlePayNow() {
    setPayingNow(true)
    setPayError('')
    try {
      const { data: result, error } = await supabase.functions.invoke('create-invoice-checkout', { body: { invoiceId } })
      if (result?.url) { window.location.href = result.url; return }
      // The function returns its real reason (e.g. "already paid", "not yet verified with
      // completion photos") as JSON in a non-2xx response. supabase-js surfaces that as
      // `error` and puts the Response on error.context — the body is NOT auto-parsed — so
      // read it here; otherwise the customer would see a cryptic "non-2xx status code".
      let msg = result?.error || ''
      if (!msg && error?.context && typeof error.context.json === 'function') {
        try { const body = await error.context.json(); msg = body?.error || '' } catch (_) { /* fall through */ }
      }
      setPayError(msg || error?.message || 'We couldn’t start the payment just now. Please try again, or contact us and we’ll be glad to help you take care of it.')
    } catch (e) {
      setPayError('We couldn’t start the payment just now. Please try again, or contact us and we’ll be glad to help you take care of it.')
    } finally {
      setPayingNow(false)
    }
  }

  // Cash / Check / Financing: record the customer's choice (server-side, since this
  // page is unauthenticated). Never marks the invoice paid — the office confirms.
  async function recordMethod(method, lender) {
    setMethodBusy(lender || method); setMethodError('')
    try {
      const { data: result, error } = await supabase.functions.invoke('set-invoice-payment-method', { body: { invoiceId, method, lender } })
      if (error || result?.error) {
        let msg = result?.error || ''
        if (!msg && error?.context && typeof error.context.json === 'function') { try { const b = await error.context.json(); msg = b?.error || '' } catch (_) { /* ignore */ } }
        setMethodError(msg || error?.message || 'We couldn’t save that just now. Please try again, or call us and we’ll take care of it.')
        return
      }
      setMethodDone(method)
    } catch (e) {
      setMethodError('We couldn’t save that just now. Please try again, or call us and we’ll take care of it.')
    } finally { setMethodBusy('') }
  }

  // Financing lane: pull the curated options for this doc, then let the customer
  // pick a lender (which records the choice and opens that lender's application).
  async function openFinancing() {
    setMethodError(''); setFinOpen(true); setFinLoading(true)
    try {
      const { data: result } = await supabase.functions.invoke('list-financing-options', { body: { invoiceId } })
      setFinOpts(result?.options || [])
    } catch (_) { setFinOpts([]) } finally { setFinLoading(false) }
  }
  async function chooseLender(opt) {
    await recordMethod('financing', opt.name)
    if (opt.apply_url) { try { window.open(opt.apply_url, '_blank', 'noopener') } catch (_) { /* ignore */ } }
  }

  useEffect(() => {
    supabase.functions
      .invoke('get-public-invoice', { body: { invoiceId } })
      .then(({ data: result, error: err }) => {
        if (err) {
          setError('This invoice link is invalid or has expired.')
        } else if (result?.error) {
          setError(result.error)
        } else {
          setData(result)
        }
        setLoading(false)
      })
  }, [invoiceId])

  // Download a real PDF of this document (generated by the invoice-pdf edge function).
  async function downloadPdf() {
    setDownloading(true)
    try {
      const { data: pdf, error } = await supabase.functions.invoke('invoice-pdf', { body: { invoiceId } })
      if (error || !pdf) throw error || new Error('no data')
      const bytes = pdf instanceof Blob ? await pdf.arrayBuffer() : pdf
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      const label = data?.invoice?.kind === 'estimate' ? 'Estimate' : 'Invoice'
      a.download = `${label}-${data?.invoice?.invoice_number || invoiceId}.pdf`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 3000)
    } catch (_) {
      try { window.print() } catch (__) { /* last-resort fallback */ }
    } finally { setDownloading(false) }
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: '#8A93A6' }}>
        Loading…
      </div>
    )
  }

  if (error || !data) {
    return (
      <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', color: '#C0392B' }}>
        {error || 'Invoice not found.'}
      </div>
    )
  }

  const isEstimate = data.invoice.kind === 'estimate'

  const estStatus = decidedStatus || data.invoice.approval_status
  const eBrand = data.org?.brand_primary_color || '#2F5DE3'
  const eLane = { width: '100%', maxWidth: 340, minHeight: 48, borderRadius: 10, fontSize: 15.5, fontWeight: 700, cursor: 'pointer', margin: '0 auto', display: 'block' }
  const estDoneMsg = {
    card: 'Great — we’ll take your card for the deposit when we confirm your install date.',
    financing: 'Great — we’ll send you financing options to apply. We’ll schedule your install once financing is approved.',
    cash: 'Great — we’ll arrange your cash deposit when we confirm your install date.',
    check: 'Great — we’ll confirm the deposit amount and your install date shortly.',
  }
  const finCardBtn = { display: 'block', width: '100%', textAlign: 'left', background: '#fff', border: '1px solid #CBD5E1', borderRadius: 10, padding: '12px 14px', marginBottom: 10, cursor: 'pointer' }
  const financingMenu = (
    <div style={{ maxWidth: 380, margin: '0 auto', textAlign: 'left' }}>
      <p style={{ color: '#152238', fontSize: 15, fontWeight: 600, marginBottom: 12, textAlign: 'center' }}>Good Choice — Choose a Financing Option</p>
      {finLoading ? (
        <p style={{ color: '#8A93A6', textAlign: 'center' }}>Loading…</p>
      ) : finOpts.length === 0 ? (
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: '#152238', fontSize: 14 }}>We’ll set you up with financing options.</p>
          <button onClick={() => recordMethod('financing')} disabled={!!methodBusy} style={{ ...eLane, background: eBrand, color: '#fff', border: 'none' }}>{methodBusy ? 'Saving…' : 'Continue with financing'}</button>
        </div>
      ) : finOpts.map((o) => (
        <button key={o.id} onClick={() => chooseLender(o)} disabled={!!methodBusy} style={finCardBtn}>
          <div style={{ fontWeight: 700, color: '#132A4C' }}>{o.name}</div>
          {o.best_for && <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>{o.best_for}</div>}
          {o.terms_note && <div style={{ fontSize: 12, color: '#8A93A6', marginTop: 2 }}>{o.terms_note}</div>}
          <div style={{ fontSize: 13, fontWeight: 700, color: eBrand, marginTop: 6 }}>{methodBusy === o.name ? 'Saving…' : (o.apply_url ? `Apply with ${o.name} →` : `Choose ${o.name}`)}</div>
        </button>
      ))}
      <div style={{ textAlign: 'center', marginTop: 6 }}>
        <button onClick={() => setFinOpen(false)} style={{ background: 'none', border: 'none', color: '#64748B', fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}>← Back to payment options</button>
      </div>
      <p style={{ fontSize: 11, color: '#8A93A6', textAlign: 'center', marginTop: 8 }}>Estimated terms are illustrative — your exact rate and terms are set by the lender.</p>
    </div>
  )
  const callbackPhone = data.org?.callback_phone || data.org?.business_phone || ''
  const estCallMsg = callbackPhone
    ? `Your satisfaction is important. We will call you shortly from phone number ${callbackPhone}.`
    : 'Your satisfaction is important. We will call you shortly.'
  const estimateFooter = (
    <div style={{ textAlign: 'center', marginTop: 28 }}>
      {estStatus === 'Approved' ? (
        <div style={{ color: '#1F7A43', fontWeight: 700, fontSize: 16, maxWidth: 460, margin: '0 auto', lineHeight: 1.45 }}>We will now proceed to complete the repairs you have approved.</div>
      ) : estStatus === 'Declined' ? (
        <div style={{ color: '#64748B', fontWeight: 600, fontSize: 15 }}>You declined this estimate. Contact us any time if you&rsquo;d like to revisit it.</div>
      ) : callRequested ? (
        <div style={{ color: '#1F7A43', fontWeight: 700, fontSize: 16, maxWidth: 460, margin: '0 auto', lineHeight: 1.45 }}>{estCallMsg}</div>
      ) : finOpen ? financingMenu : (
        <div>
          <p style={{ color: '#152238', fontSize: 15, marginBottom: 14 }}>How would you like to proceed?</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <button onClick={() => handleDecision('approved')} disabled={deciding || callBusy} style={{ ...eLane, background: '#1F7A43', color: 'white', border: 'none', opacity: deciding ? 0.7 : 1 }}>{deciding ? 'Saving…' : 'Approve This Estimate'}</button>
            <button onClick={handleCallMe} disabled={deciding || callBusy} style={{ ...eLane, background: '#fff', color: eBrand, border: `1px solid ${eBrand}` }}>{callBusy ? 'Saving…' : 'Call Me First'}</button>
            <button onClick={openFinancing} disabled={deciding || callBusy || !!methodBusy} style={{ ...eLane, background: '#fff', color: eBrand, border: `1px solid ${eBrand}` }}>Apply for Financing</button>
          </div>
          {decideError && <p style={{ color: '#C0392B', fontSize: 13, marginTop: 10 }}>{decideError}</p>}
        </div>
      )}
    </div>
  )

  const brand = data.org?.brand_primary_color || '#2F5DE3'
  const orgName = data.org?.name || 'us'
  const amt = Number(data.invoice.amount_due || 0).toFixed(2)
  const pay = data.payOptions || { card: true, cardPhone: false, cash: false, check: false, financing: true }
  const lane = { width: '100%', maxWidth: 360, minHeight: 50, borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: 'pointer', display: 'block', margin: '0 auto' }

  const paidFooter = (
    <div style={{ textAlign: 'center', marginTop: 28, color: '#4CD97B', fontWeight: 600 }}>
      ✓ Paid on {new Date(data.invoice.paid_at).toLocaleDateString()}
    </div>
  )
  const doneMsg = {
    cash: `Thanks! Please have $${amt} ready in cash — we’ll mark it paid when we collect it.`,
    check: `Thanks! Please make your check for $${amt} out to ${orgName} — we’ll mark it paid when we receive it.`,
    financing: `Great — we’ll send you financing options to apply. Your invoice stays open until financing is approved, then we’ll take care of the rest.`,
    card_phone: `Thanks! Call us at ${callbackPhone || 'our office'} and we’ll take your card payment of $${amt} over the phone.`,
  }
  const doneFooter = (
    <div style={{ textAlign: 'center', marginTop: 28, maxWidth: 420, marginLeft: 'auto', marginRight: 'auto' }}>
      <div style={{ color: '#1F7A43', fontWeight: 700, fontSize: 15, lineHeight: 1.45 }}>{doneMsg[methodDone]}</div>
      {methodDone === 'card_phone' && callbackPhone && (
        <a href={`tel:${callbackPhone.replace(/[^\d+]/g, '')}`} style={{ ...lane, marginTop: 12, background: brand, color: 'white', textDecoration: 'none', lineHeight: '50px' }}>Call {callbackPhone}</a>
      )}
      <button onClick={() => { setMethodDone(''); setMethodError('') }} style={{ marginTop: 12, background: 'none', border: 'none', color: '#64748B', fontSize: 13, textDecoration: 'underline', cursor: 'pointer' }}>Choose a different way to pay</button>
    </div>
  )
  const chooserFooter = (
    <div style={{ textAlign: 'center', marginTop: 28 }}>
      <p style={{ color: '#152238', fontSize: 15, fontWeight: 600, marginBottom: 14 }}>How would you like to pay?</p>
      {finOpen ? financingMenu : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
        {/* Only the payment types this company has set up: online card needs a connected Stripe
            account, financing needs an active financing option, card-by-phone needs a phone number. */}
        {pay.card && (
          <button onClick={handlePayNow} disabled={payingNow || !!methodBusy} style={{ ...lane, background: brand, color: 'white', border: 'none', opacity: payingNow ? 0.7 : 1 }}>
            {payingNow ? 'Loading…' : `Pay by card — $${amt}`}
          </button>
        )}
        {pay.cardPhone && (
          <button onClick={() => recordMethod('card_phone')} disabled={!!methodBusy || payingNow} style={{ ...lane, background: pay.card ? '#fff' : brand, color: pay.card ? brand : 'white', border: `1px solid ${brand}` }}>
            {methodBusy === 'card_phone' ? 'Saving…' : 'Pay by card over the phone'}
          </button>
        )}
        {pay.check && (
          <button onClick={() => recordMethod('check')} disabled={!!methodBusy || payingNow} style={{ ...lane, background: '#fff', color: brand, border: `1px solid ${brand}` }}>
            {methodBusy === 'check' ? 'Saving…' : 'Pay by check'}
          </button>
        )}
        {pay.cash && (
          <button onClick={() => recordMethod('cash')} disabled={!!methodBusy || payingNow} style={{ ...lane, background: '#fff', color: brand, border: `1px solid ${brand}` }}>
            {methodBusy === 'cash' ? 'Saving…' : 'Pay with cash'}
          </button>
        )}
        {pay.financing && (
          <button onClick={openFinancing} disabled={!!methodBusy || payingNow} style={{ ...lane, background: '#fff', color: brand, border: `1px solid ${brand}` }}>
            Apply for financing
          </button>
        )}
      </div>
      )}
      {(payError || methodError) &&<p style={{ color: '#C0392B', fontSize: 14, marginTop: 12, maxWidth: 420, marginLeft: 'auto', marginRight: 'auto', lineHeight: 1.4 }}>{payError || methodError}</p>}
    </div>
  )

  const footer = isEstimate ? estimateFooter
    : data.invoice.paid_at ? paidFooter
      : methodDone ? doneFooter
        : chooserFooter

  // The "Paid on …" stamp is worth keeping in a printed/saved PDF; the pay choosers,
  // approve/decline buttons and the "explain" tool are not — those get .cp-noprint.
  const footerIsPaidStamp = !isEstimate && !!data.invoice.paid_at && !methodDone
  const docFooter = footerIsPaidStamp ? footer : <div className="cp-noprint">{footer}</div>

  return (
    <div style={{
      minHeight: '100dvh',
      // Comfortable gutters that shrink on phones; generous bottom room past the
      // safe-area/home-indicator so the Pay button is never trapped under the
      // browser toolbar (100dvh + this is the fix for the mobile "cut off" report).
      padding: 'clamp(16px, 4vw, 40px) clamp(10px, 4vw, 20px) calc(clamp(24px, 6vw, 56px) + env(safe-area-inset-bottom, 0px))',
      background: '#EEF1F6',
    }}>
      {/* Hide the interactive controls when the document is printed/saved as a PDF. */}
      <style>{`@media print { .cp-noprint { display: none !important; } }`}</style>
      <div className="cp-noprint" style={{ maxWidth: 800, margin: '0 auto 10px', display: 'flex', justifyContent: fromPortal ? 'space-between' : 'flex-end', alignItems: 'center', paddingTop: fromPortal ? 'env(safe-area-inset-top, 0px)' : 0 }}>
        {fromPortal && (
          <button onClick={() => (window.history.length > 1 ? navBack(-1) : navBack('/portal/records'))}
            style={{ background: '#fff', border: '1px solid #D5DCE6', borderRadius: 999, padding: '9px 16px', fontSize: 15, fontWeight: 700, color: '#0F2440', cursor: 'pointer' }}>
            ‹ Back
          </button>
        )}
        <button onClick={downloadPdf} disabled={downloading}
          style={{ border: '1px solid #CBD5E1', background: '#fff', color: '#334155', fontWeight: 700, fontSize: 13.5, borderRadius: 10, padding: '9px 16px', cursor: 'pointer', opacity: downloading ? 0.7 : 1 }}>
          {downloading ? 'Preparing…' : '⬇ Download PDF'}
        </button>
      </div>
      {data.pmReport && <PMReportDocument report={data.pmReport} org={data.org} property={data.property} customer={data.customer} />}
      {(!data.pmReport || (data.lineItems && data.lineItems.length > 0)) ? (
        <InvoiceDocument data={data} footer={docFooter} />
      ) : (
        <div style={{ maxWidth: 800, margin: '0 auto', background: 'white', borderRadius: 12, padding: '24px 28px', textAlign: 'center', color: '#1F7A43', fontWeight: 600, boxShadow: '0 1px 4px rgba(0,0,0,0.10)' }}>
          No repairs are recommended at this time — your system is in good working order.
        </div>
      )}

      {data.lineItems && data.lineItems.length > 0 && (
        <div className="cp-noprint" style={{ maxWidth: 800, margin: '12px auto 0' }}>
          {!explain.open ? (
            <button onClick={explainCharges}
              style={{ border: '1px solid #CBD5E1', background: '#fff', color: '#334155', fontWeight: 600, fontSize: 13.5, borderRadius: 10, padding: '10px 16px', cursor: 'pointer', width: '100%' }}>
              What’s this charge? — explain in plain language
            </button>
          ) : (
            <div style={{ background: '#fff', borderRadius: 12, padding: '16px 20px', boxShadow: '0 1px 4px rgba(0,0,0,0.10)' }}>
              <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 14 }}>About these charges <span style={{ fontWeight: 400, fontSize: 11, color: '#94A3B8' }}>· plain-language summary — ask your contractor for specifics</span></div>
              {explain.loading ? <div style={{ color: '#64748B', fontSize: 13 }}>Reading your {isEstimate ? 'estimate' : 'invoice'}…</div>
                : explain.err ? <div style={{ color: '#B00020', fontSize: 13 }}>{explain.err}</div>
                : <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.5, color: '#1F2A37' }}>{explain.text}</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
