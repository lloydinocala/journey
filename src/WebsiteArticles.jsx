// WebsiteArticles — Quincy writes question-answer articles for a company's website; a person reviews,
// edits and publishes them. Publishing makes the page live on the website at once: the website reads
// published articles straight from Journey (site_public_articles), so nothing needs to be pushed.
// Super admins see every website (journey-hvac.com, air-careconnect.com …); a company admin sees their own.
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './utils/supabase'
import { mdToHtml } from './utils/articleMarkdown'

const BRAND = '#163E64'
const card = { background: '#fff', border: '1px solid var(--border, #E2E6ED)', borderRadius: 12 }
const input = { padding: '8px 11px', border: '1px solid #cdd7e1', borderRadius: 8, fontSize: 14, width: '100%', fontFamily: 'inherit' }
const btn = (kind) => ({
  padding: '7px 14px', borderRadius: 8, fontSize: 13.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
  border: kind === 'primary' ? `1px solid ${BRAND}` : kind === 'go' ? '1px solid #15803D' : kind === 'warn' ? '1px solid #B42318' : '1px solid #cdd7e1',
  background: kind === 'primary' ? BRAND : kind === 'go' ? '#15803D' : '#fff',
  color: kind === 'primary' || kind === 'go' ? '#fff' : kind === 'warn' ? '#B42318' : '#1E2A36',
})
const when = (ts) => (ts ? new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const STATUS = { draft: ['Waiting for you', '#9C6A12', '#FAF2E0'], published: ['Live on the website', '#15803D', '#E5F5EC'], unpublished: ['Taken down', '#5C6B7A', '#EEF2F6'], rejected: ['Rejected', '#5C6B7A', '#EEF2F6'] }
const KIND = { question: 'Question', comparison: 'Comparison', guide: 'How-to', local: 'Local', data: 'Data' }

function Counter({ n, max }) {
  return <span style={{ fontSize: 11.5, color: n > max ? '#B42318' : '#7a8798', marginLeft: 6 }}>{n}/{max}</span>
}

function Editor({ a, site, onClose, onChanged }) {
  const [f, setF] = useState({ title: a.title, slug: a.slug, meta_description: a.meta_description, summary: a.summary, body_md: a.body_md, faq: a.faq || [] })
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState(false)
  const [note, setNote] = useState(null)   // null = closed; string = instructions for Quincy's rewrite
  const changed = JSON.stringify(f) !== JSON.stringify({ title: a.title, slug: a.slug, meta_description: a.meta_description, summary: a.summary, body_md: a.body_md, faq: a.faq || [] })
  const words = (f.body_md || '').trim().split(/\s+/).filter(Boolean).length
  const base = `https://${site.domain}${a.lang === 'es' ? site.path_es : site.path_en}`
  const live = a.status === 'published'
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const cleanSlug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

  async function save(extra = {}) {
    setBusy(extra.status || 'save'); setErr('')
    const patch = { ...f, slug: cleanSlug(f.slug) || a.slug, edited: a.edited || changed, ...extra }
    const { error } = await supabase.from('site_articles').update(patch).eq('id', a.id)
    setBusy('')
    if (error) { setErr(/duplicate|unique/i.test(error.message) ? 'Another article already uses that web address (slug). Change it slightly.' : error.message); return false }
    onChanged(); return true
  }
  async function publish() {
    if (!f.title.trim() || !f.summary.trim() || words < 150) { setErr('An article needs a title, a short answer and a real body before it can go live.'); return }
    const { data: { user } } = await supabase.auth.getUser()
    if (await save({ status: 'published', published_at: a.published_at || new Date().toISOString(), approved_by: user?.id || null })) onClose()
  }
  async function rewrite() {
    setBusy('rewrite'); setErr('')
    const { data, error } = await supabase.functions.invoke('article-writer', { body: { action: 'rewrite', article_id: a.id, instruction: note || '' } })
    setBusy('')
    if (error || data?.error) { setErr(data?.error || error.message); return }
    setNote(null); onChanged(true)
  }

  return (
    <div style={{ ...card, padding: 18, marginBottom: 16, borderLeft: `4px solid ${BRAND}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <b style={{ fontSize: 16 }}>{live ? 'Live article' : 'Review this article'}</b>
        <span style={{ fontSize: 12.5, color: '#5C6B7A' }}>{a.lang === 'es' ? 'Spanish' : 'English'} · {words} words{a.question ? ` · answers: “${a.question}”` : ''}</span>
        <div style={{ flex: 1 }} />
        <button style={btn()} onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
        <button style={btn()} onClick={onClose}>Close</button>
      </div>

      {preview ? (
        <div style={{ maxWidth: 760, margin: '0 auto', padding: '6px 4px 10px', lineHeight: 1.65, fontSize: 16 }}>
          <h1 style={{ fontSize: 30, lineHeight: 1.15, margin: '0 0 12px' }}>{f.title}</h1>
          <div style={{ background: '#F2F7FC', borderLeft: `4px solid ${BRAND}`, padding: '12px 16px', borderRadius: 8, fontSize: 17 }}>{f.summary}</div>
          <div className="article-preview" dangerouslySetInnerHTML={{ __html: mdToHtml(f.body_md) }} />
          {!!f.faq.length && <><h2>Frequently asked questions</h2>{f.faq.map((x, i) => <div key={i} style={{ marginBottom: 12 }}><b>{x.q}</b><div>{x.a}</div></div>)}</>}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Title <Counter n={f.title.length} max={65} /><input style={input} value={f.title} onChange={set('title')} /></label>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Web address
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ fontSize: 13, color: '#5C6B7A', whiteSpace: 'nowrap' }}>{base}/</span><input style={input} value={f.slug} onChange={set('slug')} disabled={live} title={live ? 'Unpublish to change the address' : ''} /></div>
          </label>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Google description <Counter n={f.meta_description.length} max={155} /><input style={input} value={f.meta_description} onChange={set('meta_description')} /></label>
          <label style={{ fontSize: 13, fontWeight: 700 }}>The short answer (shown first; what Google and AI assistants quote)<textarea style={{ ...input, minHeight: 80 }} value={f.summary} onChange={set('summary')} /></label>
          <label style={{ fontSize: 13, fontWeight: 700 }}>Article <span style={{ fontWeight: 400, color: '#5C6B7A' }}>(## starts a heading, - starts a bullet, **bold**)</span><textarea style={{ ...input, minHeight: 360, fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 13.5, lineHeight: 1.55 }} value={f.body_md} onChange={set('body_md')} /></label>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Frequently asked questions</div>
            {f.faq.map((x, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 8, marginBottom: 6 }}>
                <input style={input} value={x.q} onChange={(e) => setF({ ...f, faq: f.faq.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)) })} />
                <input style={input} value={x.a} onChange={(e) => setF({ ...f, faq: f.faq.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)) })} />
                <button style={btn()} onClick={() => setF({ ...f, faq: f.faq.filter((_, j) => j !== i) })}>Remove</button>
              </div>
            ))}
            {f.faq.length < 6 && <button style={btn()} onClick={() => setF({ ...f, faq: [...f.faq, { q: '', a: '' }] })}>+ Add a question</button>}
          </div>
          {a.basis && <div style={{ fontSize: 12.5, color: '#5C6B7A', background: '#F6F8FB', borderRadius: 8, padding: '8px 10px' }}><b>What Quincy based it on:</b> {a.basis}</div>}
        </div>
      )}

      {err && <div style={{ color: '#B42318', marginTop: 10, fontSize: 13.5 }}>{err}</div>}
      {note !== null && (
        <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input style={{ ...input, flex: 1, minWidth: 260 }} placeholder="What should Quincy change? (optional, e.g. more about humidity, shorter, mention the Club)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button style={btn('primary')} onClick={rewrite} disabled={!!busy}>{busy === 'rewrite' ? 'Quincy is rewriting… (about a minute)' : 'Rewrite it'}</button>
          <button style={btn()} onClick={() => setNote(null)}>Cancel</button>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        {!live && <button style={btn('go')} onClick={publish} disabled={!!busy}>{busy === 'published' ? 'Publishing…' : 'Approve and publish'}</button>}
        <button style={btn('primary')} onClick={() => save()} disabled={!!busy || !changed}>{busy === 'save' ? 'Saving…' : live ? 'Save changes (live at once)' : 'Save changes'}</button>
        {!live && note === null && <button style={btn()} onClick={() => setNote('')} disabled={!!busy}>✦ Have Quincy rewrite it</button>}
        {live && <a href={`${base}/${a.slug}`} target="_blank" rel="noreferrer" style={{ ...btn(), textDecoration: 'none' }}>View on the website ↗</a>}
        {live && <button style={btn('warn')} onClick={() => save({ status: 'unpublished' })} disabled={!!busy}>Take it down</button>}
        {a.status === 'draft' && <button style={btn('warn')} onClick={() => save({ status: 'rejected' }).then((ok) => ok && onClose())} disabled={!!busy}>Reject</button>}
      </div>
    </div>
  )
}

export default function WebsiteArticles({ profile }) {
  const [sites, setSites] = useState(null)
  const [siteKey, setSiteKey] = useState('')
  const [lang, setLang] = useState('en')
  const [articles, setArticles] = useState([])
  const [topics, setTopics] = useState([])
  const [tab, setTab] = useState('draft')
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [question, setQuestion] = useState('')
  const site = (sites || []).find((s) => s.key === siteKey)

  useEffect(() => {
    supabase.from('content_sites').select('*').eq('active', true).order('name').then(({ data }) => {
      const l = data || []
      setSites(l)
      const saved = localStorage.getItem('articles_site')
      setSiteKey((saved && l.find((s) => s.key === saved)?.key) || l[0]?.key || '')
    })
  }, [])

  async function load() {
    if (!siteKey) return
    const [a, t] = await Promise.all([
      supabase.from('site_articles').select('*').eq('site_key', siteKey).eq('lang', lang).order('updated_at', { ascending: false }),
      supabase.from('site_article_topics').select('*').eq('site_key', siteKey).eq('lang', lang).eq('status', 'idea').order('priority', { ascending: false }),
    ])
    setArticles(a.data || []); setTopics(t.data || [])
  }
  useEffect(() => { setOpenId(null); load() }, [siteKey, lang])   // eslint-disable-line react-hooks/exhaustive-deps

  async function call(body, label) {
    setBusy(label); setErr('')
    const { data, error } = await supabase.functions.invoke('article-writer', { body })
    setBusy('')
    if (error || data?.error) { setErr(data?.error || error.message); return null }
    await load()
    return data
  }
  async function write(topic) {
    const d = await call(topic ? { action: 'write', site_key: siteKey, lang, topic_id: topic.id } : { action: 'write', site_key: siteKey, lang, question }, topic ? 'w-' + topic.id : 'w-typed')
    if (d?.id) { setQuestion(''); setTab('draft'); setOpenId(d.id) }
  }
  async function dismiss(t) {
    await supabase.from('site_article_topics').update({ status: 'dismissed' }).eq('id', t.id)
    load()
  }

  const counts = useMemo(() => articles.reduce((m, a) => ({ ...m, [a.status]: (m[a.status] || 0) + 1 }), {}), [articles])
  const shown = articles.filter((a) => (tab === 'other' ? ['unpublished', 'rejected'].includes(a.status) : a.status === tab))
  const open = articles.find((a) => a.id === openId)

  if (sites && !sites.length) return <div><h2 className="page-title">Website Articles</h2><p>No website is set up for articles yet.</p></div>

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: 25, fontWeight: 800, margin: 0 }}>Website Articles</h2>
          <p style={{ margin: '6px 0 0', color: 'var(--mist)', fontSize: 14.5, maxWidth: 680 }}>
            Quincy writes articles that answer the exact questions your customers ask Google and AI assistants. Nothing goes live until you approve it; then it's on the website at once.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {sites && sites.length > 1 && (
            <select value={siteKey} onChange={(e) => { setSiteKey(e.target.value); setLang('en'); localStorage.setItem('articles_site', e.target.value) }} style={{ ...input, width: 'auto' }}>
              {sites.map((s) => <option key={s.key} value={s.key}>{s.name} ({s.key})</option>)}
            </select>
          )}
          {site?.langs?.includes('es') && (
            <div style={{ display: 'inline-flex', border: '1px solid #cdd7e1', borderRadius: 8, overflow: 'hidden' }}>
              {[['en', 'English'], ['es', 'Español']].map(([k, l]) => (
                <button key={k} onClick={() => setLang(k)} style={{ border: 'none', padding: '8px 14px', cursor: 'pointer', fontWeight: lang === k ? 700 : 500, background: lang === k ? BRAND : '#fff', color: lang === k ? '#fff' : '#1E2A36' }}>{l}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tiles: each one opens the list it counts. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, margin: '18px 0' }}>
        {[
          ['draft', 'Waiting for your review', counts.draft || 0, (counts.draft || 0) > 0],
          ['published', 'Live on the website', counts.published || 0, false],
          ['ideas', 'Question ideas', topics.length, false],
        ].map(([k, label, n, alert]) => (
          <div key={k} onClick={() => (k === 'ideas' ? document.getElementById('art-ideas')?.scrollIntoView({ behavior: 'smooth' }) : (setTab(k), setOpenId(null)))}
            style={{ ...card, padding: '14px 16px', cursor: 'pointer', borderTop: `3px solid ${alert ? '#C78320' : BRAND}`, background: alert ? '#FFFBF2' : '#fff' }}>
            <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '.03em', color: '#7a8798', fontWeight: 600 }}>{label}</div>
            <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{n}</div>
            <div style={{ fontSize: 12.5, color: alert ? '#9C6A12' : '#7a8798', fontWeight: alert ? 700 : 400 }}>{alert ? 'Open →' : k === 'ideas' ? 'pick one for Quincy to write' : 'see the list'}</div>
          </div>
        ))}
      </div>

      {err && <div style={{ ...card, padding: '10px 14px', marginBottom: 12, color: '#B42318', borderColor: '#F3C4BF' }}>{err}</div>}

      {open && <Editor key={open.id + open.updated_at} a={open} site={site} onClose={() => setOpenId(null)} onChanged={() => load()} />}

      <div style={{ ...card, marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 6, padding: '12px 14px', borderBottom: '1px solid var(--border, #E2E6ED)', flexWrap: 'wrap' }}>
          {[['draft', 'Waiting for you'], ['published', 'Live'], ['other', 'Taken down / rejected']].map(([k, l]) => (
            <button key={k} style={tab === k ? btn('primary') : btn()} onClick={() => setTab(k)}>{l} ({k === 'other' ? (counts.unpublished || 0) + (counts.rejected || 0) : counts[k] || 0})</button>
          ))}
        </div>
        {!shown.length && <div style={{ padding: 16, color: 'var(--mist)' }}>{tab === 'draft' ? 'Nothing waiting. Pick a question below and Quincy will write it.' : 'None yet.'}</div>}
        {shown.map((a) => {
          const [l, c, bg] = STATUS[a.status] || STATUS.draft
          return (
            <div key={a.id} onClick={() => setOpenId(a.id)} style={{ padding: '12px 16px', borderBottom: '1px solid #EEF2F7', cursor: 'pointer', display: 'flex', gap: 12, alignItems: 'center', background: a.id === openId ? '#F2F7FC' : '#fff' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{a.title}</div>
                <div style={{ fontSize: 12.5, color: '#5C6B7A' }}>/{a.slug} · {a.status === 'published' ? `live since ${when(a.published_at)}` : `written ${when(a.created_at)}`}{a.edited ? ' · edited by you' : ''}{/\[check:/.test(a.basis || '') ? ' · ⚠ check flagged' : ''}</div>
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: c, background: bg, borderRadius: 999, padding: '3px 10px', whiteSpace: 'nowrap' }}>{l}</span>
            </div>
          )
        })}
      </div>

      <div id="art-ideas" style={{ ...card }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--border, #E2E6ED)', flexWrap: 'wrap' }}>
          <b style={{ fontSize: 15.5 }}>Question ideas</b>
          <span style={{ fontSize: 12.5, color: '#5C6B7A' }}>The questions your {siteKey === 'journey-hvac.com' ? 'contractors' : 'customers'} type into Google or ask an AI. Best first.</span>
          <div style={{ flex: 1 }} />
          <button style={btn('primary')} onClick={() => call({ action: 'suggest', site_key: siteKey, lang }, 'suggest')} disabled={!!busy}>{busy === 'suggest' ? 'Quincy is thinking… (about 30 seconds)' : '✦ Quincy: suggest more questions'}</button>
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderBottom: '1px solid #EEF2F7' }}>
          <input style={input} placeholder={lang === 'es' ? 'O escriba una pregunta, por ejemplo: ¿Cada cuánto debo darle mantenimiento a mi aire acondicionado?' : 'Or type your own question, e.g. How often should I service my AC in Florida?'} value={question} onChange={(e) => setQuestion(e.target.value)} />
          <button style={btn('primary')} onClick={() => write(null)} disabled={!!busy || question.trim().length < 8}>{busy === 'w-typed' ? 'Writing… (about a minute)' : 'Write it'}</button>
        </div>
        {!topics.length && <div style={{ padding: 16, color: 'var(--mist)' }}>No ideas waiting. Click “Quincy: suggest more questions”.</div>}
        {topics.map((t) => (
          <div key={t.id} style={{ padding: '11px 16px', borderBottom: '1px solid #EEF2F7', display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{t.question}</div>
              <div style={{ fontSize: 12.5, color: '#5C6B7A' }}><span style={{ fontWeight: 700 }}>{KIND[t.kind] || t.kind}</span>{t.angle ? ` · ${t.angle}` : ''}</div>
            </div>
            <button style={btn('primary')} onClick={() => write(t)} disabled={!!busy}>{busy === 'w-' + t.id ? 'Writing… (about a minute)' : 'Write it'}</button>
            <button style={btn()} onClick={() => dismiss(t)} disabled={!!busy}>Not this one</button>
          </div>
        ))}
      </div>
    </div>
  )
}
