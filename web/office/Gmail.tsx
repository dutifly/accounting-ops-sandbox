import { SiteIcon } from '../SiteIcon'
import { CardStageSelector } from '../finance/CardStageSelector'
import { Glyph, Menu } from '../finance/controls'
import { claire } from '../../business/bookkeeping.mjs'
import { baseSubject, forwardFields, mailRequest, replyAddresses, replyContext, replyHeaders, splitRecipients } from '../../business/mail.mjs'
import { Attachments } from '../finance/Documents'
import { asOf } from '../finance/shared'
import { useEffect, useRef, useState } from 'react'
import type { AppProps, Mail, Store } from '../../contract'
import { Icon, Search } from './Icons'
import { MailPreview } from './MailPreview'
import './office.css'

const readOnly = document.documentElement.dataset.readOnly === 'true'
const folders = { Inbox: 'inbox', Sent: 'sent', Drafts: 'draft' } as const
const support = 'Pine & Trail Support <support@pineandtrail.example>'
const person = (address: string) => address.split('<')[0].trim() || address
// Earlier drafts can have single-digit hours. Keep the stored timestamp for edit checks.
const mailTime = (m:Mail) => m.time?.padStart(5,'0') || ''
const newest = (a:Mail,b:Mail) => b.date.localeCompare(a.date) || mailTime(b).localeCompare(mailTime(a))
function stamp(m:Mail, full = false) {
  const date = new Date(m.date + 'T' + (mailTime(m) || '12:00'))
  const day = date.toLocaleDateString('en-US', {month:'short', day:'numeric', year:full || date.getFullYear() !== 2026 ? 'numeric' : undefined})
  if (!m.time) return day
  const clock = date.toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'})
  if (full) return day + ' · ' + clock + ' CT'
  return m.date === asOf ? clock : day
}

// Combine free text, quoted phrases and common Work Webmail search operators.
function matches(m:Mail, terms:string[], store:Store) {
  const names = store.documents.filter(d=>m.attachments?.includes(d.id)).map(d=>d.name.toLowerCase())
  return terms.every(raw => {
    const term = raw.replaceAll('"','')
    const [op, value] = term.split(':',2)
    if (value) {
      if (op === 'thread') return m.thread.toLowerCase() === value
      if (op === 'label') return m.label === value
      if (op === 'has' && value === 'attachment') return names.length > 0
      if (op === 'filename') return names.some(name=>name.includes(value))
      if (op === 'cc') return m.cc?.toLowerCase().includes(value) ?? false
      if (op === 'from' || op === 'to' || op === 'subject') return m[op].toLowerCase().includes(value)
      if (op === 'is' && ['unread','read'].includes(value)) return m.read === (value === 'read')
      if (op === 'in') return m.folder.toLowerCase() === (value === 'draft' ? 'drafts' : value)
      if (op === 'after') return m.date >= value.replaceAll('/','-')
      if (op === 'before') return m.date < value.replaceAll('/','-')
    }
    return [m.thread,m.from,m.to,m.cc || '',m.subject,m.body,...names].some(v => v.toLowerCase().includes(term))
  })
}

function newDraft(reply?: Mail, defaultFrom = claire, defaultDate = asOf): Mail {
  return {
    id: '', thread: reply?.thread || '', folder: 'Drafts', read: true, date:reply && reply.date > defaultDate ? reply.date : defaultDate, body:'',
    ...(reply ? { ...replyAddresses(reply), ...replyHeaders(reply) } : { from: defaultFrom, to: '', mode: 'compose' }),
    subject: reply ? 'Re: ' + baseSubject(reply.subject) : '',
  }
}

export default function Gmail({store, save}: AppProps) {
  const owner = store.mailboxOwner
  const ownerAddress = owner ? `${owner.name} <${owner.email}>` : claire
  const ownerInitials = owner?.initials || 'CL'
  const isCustomClient = Boolean(owner)
  const defaultDraftDate = isCustomClient ? '2026-12-28' : asOf
  const currentFolder = () => (Object.keys(folders) as Mail['folder'][]).find(f=>f.toLowerCase()===location.pathname.split('/')[2]) || 'Inbox'
  const [folder, setFolder] = useState<Mail['folder']>(currentFolder)
  const [query, setQuery] = useState('')
  const [active, setThread] = useState(location.pathname.split('/')[3] || '')
  useEffect(()=>{
    function restore() {
      setFolder(currentFolder())
      setThread(location.pathname.split('/')[3] || '')
      setQuery('')
      setFilters(false)
      setUnreadOnly(false)
    }
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[])
  useEffect(()=>{ document.querySelector('.gm-pane')?.scrollTo(0,0) },[active,folder])
  function setActive(thread:string, target=folder) {
    const currentClient = new URLSearchParams(location.search).get('client')
    const path = '/gmail/'+target.toLowerCase()+(thread ? '/'+thread : '')
      + (currentClient ? '?client=' + encodeURIComponent(currentClient) : '')
    if (location.pathname + location.search !== path) history.pushState({},'',path)
    setThread(thread)
  }
  const [draft, setDraft] = useState<Mail>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [compact, setCompact] = useState(false)
  const [filters, setFilters] = useState(false)
  const terms = query.toLowerCase().match(/(?:[^"\s]+|"[^"]*")+/g) ?? []
  const search = terms.length > 0
  const threads = new Map<string, Mail[]>()
  const unread = new Set<string>()
  const mail = [...store.mail].sort(newest)
  for (const m of mail) {
    if (!threads.has(m.thread)) threads.set(m.thread, [])
    threads.get(m.thread)!.push(m)
    if (!m.read && m.folder === 'Inbox') unread.add(m.thread)
  }
  const messages = [...(threads.get(active) || [])].reverse()
  const latestMessage = threads.get(active)?.find(m => m.folder !== 'Drafts')
  const latestInbox = [...messages].reverse().find(m => m.folder === 'Inbox')
  // Saved standalone drafts also have a thread. Only a conversation with another message is a reply.
  const { original, changed } = draft ? replyContext(mail, draft) : {}
  const forwarding = draft?.mode === 'forward'
  const contacts = new Set(mail.filter(m => m.folder !== 'Drafts')
    .flatMap(m => m.folder === 'Inbox' ? [m.from] : splitRecipients(m.to)))
  const conversations = [...threads.values()]
    .map(group => group.find(m => (!unreadOnly || !m.read) && (search ? matches(m,terms,store) : m.folder === folder)))
    .filter((m): m is Mail => Boolean(m))
    .sort(newest)

  function browse(f:Mail['folder']) {
    setFolder(f)
    setQuery('')
    setActive('',f)
    setNotice('')
    setUnreadOnly(false)
    setFilters(false)
  }
  const stage = store.cardStage
  const lastStage = useRef(stage)
  useEffect(()=>{
    if (lastStage.current === stage) return
    lastStage.current = stage
    browse('Inbox')
    setDraft(current => current?.thread && !store.mail.some(m=>m.thread===current.thread) ? undefined : current)
  },[stage])
  function open(m: Mail) {
    setActive(m.thread, search ? m.folder : folder)
    if (search) setFolder(m.folder)
    setNotice('')
    for (const msg of threads.get(m.thread) || []) {
      if (!readOnly && !msg.read && msg.folder === 'Inbox') save({type:'mail.read',id:msg.id,thread:msg.thread}).catch(() => {})
    }
  }
  function compose(m: Mail) {
    if (busy) return
    const current = draft && m.thread && draft.thread === m.thread ? draft : undefined
    if (draft && !current && !window.confirm('Discard unsaved changes?')) return
    const existing = m.folder === 'Drafts' ? m : threads.get(m.thread)?.find(d => d.folder === 'Drafts')
    setDraft(current || existing || newDraft(m, ownerAddress, defaultDraftDate))
    setCompact(false)
    setNotice('')
  }
  async function saveDraft(send=false) {
    if (!draft || busy) return
    setBusy(true)
    try {
      const payload: Mail = {
        id: draft.id,
        thread: draft.thread,
        ...(draft.mode && {mode:draft.mode}),
        ...(draft.inReplyTo && {inReplyTo:draft.inReplyTo}),
        ...(draft.forwardedFrom && {forwardedFrom:draft.forwardedFrom}),
        from: draft.from,
        folder: 'Drafts',
        read: true,
        date: draft.date,
        body: draft.body,
        to: draft.to,
        subject: draft.subject,
        ...(draft.time ? {time:draft.time} : {}),
        ...(draft.attachments ? {attachments:draft.attachments} : {}),
      }
      await save({type: send ? 'mail.send' : 'mail.draft', mail: mailRequest(mail, payload)})
      setDraft(undefined)
      setNotice(send ? (original && !changed ? 'Reply sent' : 'Message sent') : (original && !changed ? 'Reply draft saved' : 'Draft saved'))
    } catch { /* The shared shell displays API failures. */ }
    finally { setBusy(false) }
  }
  async function discard() {
    if (!draft || busy || !window.confirm('Discard this draft?')) return
    setBusy(true)
    try {
      if (draft.id) await save({type:'mail.discard',id:draft.id})
      setDraft(undefined)
      setNotice('Draft discarded')
    } catch { /* Keep the editor open for retry. */ }
    finally { setBusy(false) }
  }
  return <div className="pt-office pt-gmail">
    <header className="gm-header">
      <div className="gm-brand">
        <SiteIcon id="gmail" size={34}/>Work Webmail
      </div>
      <Search label="Search mail" value={query} change={q => {setQuery(q); setActive(''); setNotice('')}}/>
      <div className="gm-settings">
        {!readOnly && !isCustomClient && <Menu label={<Glyph name="gear"/>} title="Settings">
          <CardStageSelector store={store} save={save}/>
        </Menu>}
        <span className="gm-account" title={ownerAddress}>{ownerInitials}</span>
      </div>
    </header>
    <nav className="gm-folders" aria-label="Mailbox">
      {!readOnly && <button className="gm-compose" onClick={() => compose(newDraft(undefined, ownerAddress, defaultDraftDate))}><Icon name="compose"/>Compose</button>}
      {(Object.keys(folders) as Mail['folder'][]).map(f => {
        const count = f === 'Inbox' ? unread.size : f === 'Drafts' ? mail.filter(m => m.folder === f).length : 0
        return <button key={f} aria-pressed={!search && f === folder} onClick={() => browse(f)}>
          <Icon name={folders[f]} size={18}/>{f}{count > 0 && <small>{count}</small>}
        </button>
      })}
      {isCustomClient ? (
        <button className="gm-label" aria-pressed={query==='has:attachment'} onClick={()=>{
          setQuery('has:attachment');setActive('');setNotice('');setFilters(false);setUnreadOnly(false)
        }}><span aria-hidden="true"/>Receipts</button>
      ) : <>
        <button className="gm-label" aria-pressed={query==='"Cedar Box Supply"'} onClick={()=>{
          setQuery('"Cedar Box Supply"');setActive('');setNotice('');setFilters(false);setUnreadOnly(false)
        }}><span aria-hidden="true"/>Cedar Box Supply</button>
        <button className="gm-label" aria-pressed={query==='label:1099-w9'} onClick={()=>{
          setQuery('label:1099-w9');setActive('');setNotice('');setFilters(false);setUnreadOnly(false)
        }}><span aria-hidden="true"/>1099 &amp; W-9</button>
        <button className="gm-label" aria-pressed={query==='label:card-3821'} onClick={()=>{
          setQuery('label:card-3821');setActive('');setNotice('');setFilters(false);setUnreadOnly(false)
        }}><span aria-hidden="true"/>Card ••3821 &amp; Draw</button>
      </>}
    </nav>
    <main className="gm-pane">
      {notice && <div className="gm-notice" role="status">{notice}
        {notice==='Message sent' || notice==='Reply sent' ? <button onClick={()=>browse('Sent')}>View sent mail</button>
          : <button onClick={() => browse('Drafts')}>View drafts</button>}
      </div>}
      {messages.length > 0 ? <section key={active} className="gm-thread">
        <button className="gm-back" onClick={() => setActive('')}><Icon name="back"/>Back to {search ? 'results' : folder}</button>
        {!readOnly && latestInbox && <button className="gm-unread" onClick={() => {
          save({type:'mail.unread',id:latestInbox.id,thread:latestInbox.thread}).then(() => setActive('')).catch(() => {})
        }}><Icon name="unread" size={17}/>Mark unread</button>}
        <h1>{messages[0].subject || '(no subject)'}</h1>
        {messages.map(m => <article key={m.id}>
          <div className="gm-avatar">{person(m.from).charAt(0)}</div>
          <div>
            <div className="gm-address"><b>{m.folder === 'Drafts' && <em>Draft · </em>}{m.from}</b><time>{stamp(m,true)}</time></div>
            <small>To {m.to}{m.cc && <> · Cc {m.cc}</>}</small>
            {m.subject !== messages[0].subject && <div className="gm-subject">{m.subject}</div>}
            <p>{m.body}</p>
            <Attachments store={store} ids={m.attachments || []}/>
            {!readOnly && m.folder !== 'Drafts' &&
              <button className="gm-reply" onClick={()=>compose({...newDraft(undefined, ownerAddress, defaultDraftDate), ...forwardFields(m)})}>
                <Icon name="forward" size={17}/>Forward</button>}
            {!readOnly && <button className="gm-reply" onClick={() => compose(m)}
              aria-label={m.folder === 'Drafts' || m === latestMessage ? undefined : 'Reply to ' + person(replyAddresses(m).to) + ' · ' + stamp(m,true)}>
              {m.folder === 'Drafts' ? <><Icon name="compose" size={17}/>Edit draft</> : <><Icon name="reply" size={17}/>Reply</>}
            </button>}
          </div>
        </article>)}
      </section> : <>
        <div className="gm-count">
          <b>{search ? 'Search results' : folder}</b>
          {(search || folder === 'Inbox') && <button aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>Unread</button>}
          <button aria-expanded={filters} onClick={() => setFilters(!filters)}>Filters</button>
          <span>{conversations.length} {conversations.length === 1 ? 'conversation' : 'conversations'}</span>
        </div>
        {filters && <form className="gm-filter" onSubmit={e => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const terms = ['from','to','subject','after','before'].map(key => {
            const value = String(data.get(key)).trim().replaceAll('"','')
            return value ? key+':"'+value+'"' : ''
          })
          setQuery(terms.filter(Boolean).join(' '))
          setFilters(false)
        }}>
          <label>From<input name="from"/></label>
          <label>To<input name="to"/></label>
          <label>Subject<input name="subject"/></label>
          <label>On or after<input name="after" type="date"/></label>
          <label>Before<input name="before" type="date"/></label>
          <button>Search all mail</button>
        </form>}
        {!conversations.length && <p className="gm-empty">{search || unreadOnly ? 'No conversations match your search.' : 'This folder is empty.'}</p>}
        {conversations.map(m => {
          const group = threads.get(m.thread)!
          const ids = group.flatMap(item=>item.attachments || [])
          return <div key={m.thread} className="gm-conversation">
            <button className={'gm-row' + (unread.has(m.thread) ? ' unread' : '')} onClick={() => open(m)}>
              <span title={m.folder === 'Inbox' ? m.from : m.to}>{m.folder === 'Drafts' ? <em>Draft</em> : m.folder === 'Inbox' ? person(m.from) : 'To: ' + person(m.to)}
                {group.length > 1 && <small> ({group.length})</small>}
                {m.folder !== 'Drafts' && group.some(item => item.folder === 'Drafts') && <em> Draft</em>}
              </span>
              <span><MailPreview mail={m}/></span>
              <time title={stamp(m,true)}>{stamp(m)}</time>
            </button>
            <Attachments store={store} ids={ids}/>
          </div>
        })}
      </>}
    </main>
    {draft && <form className={'gm-editor' + (compact ? ' minimized' : '')} aria-label={forwarding ? 'Forward message' : original ? 'Reply in conversation' : 'Draft message'} onSubmit={e => {e.preventDefault(); void saveDraft(true)}}>
      <div>
        <button type="button" onClick={() => setCompact(!compact)}>{forwarding ? 'Forward · ' + draft.subject
          : original ? (draft.id ? 'Edit reply draft · ' : 'Reply · ') + ((changed ? draft.subject : original.subject) || '(no subject)')
          : draft.subject || 'Draft message'}</button>
        <button type="button" aria-label={compact ? 'Restore draft' : 'Minimize draft'} onClick={() => setCompact(!compact)}>{compact ? '↗' : '−'}</button>
        <button type="button" aria-label="Close draft" disabled={busy} onClick={() => {
          if (window.confirm('Discard unsaved changes?')) setDraft(undefined)
        }}><Icon name="close" size={17}/></button>
      </div>
      {!compact && <>
        <label className="gm-from">From
          {isCustomClient ? (
            <select aria-label="From" disabled={busy} value={ownerAddress} onChange={e=>setDraft({...draft,from:e.target.value})}>
              <option>{ownerAddress}</option>
            </select>
          ) : (
            <select aria-label="From" disabled={busy} value={draft.from===claire?claire:support} onChange={e=>setDraft({...draft,from:e.target.value})}>
              <option>{claire}</option><option>{support}</option>
            </select>
          )}
        </label>
        <label className="gm-to">To
          <input list={original && draft.to === replyAddresses(original).to ? undefined : 'gm-contacts'}
            aria-label="To" autoFocus={!original} value={draft.to} maxLength={500} disabled={busy}
            onChange={e => setDraft({...draft,to:e.target.value})}/>
        </label>
        <datalist id="gm-contacts">{[...contacts].map(address => <option key={address} value={address}/>)}</datalist>
        <input aria-label="Subject" placeholder="Subject" value={draft.subject} maxLength={500} disabled={busy} onChange={e => setDraft({...draft,subject:e.target.value})}/>
        <textarea aria-label="Message" autoFocus={!!original} value={draft.body} maxLength={12000} disabled={busy} onChange={e => setDraft({...draft,body:e.target.value})}/>
        {draft.attachments?.length ? <small className="gm-delivery">Attached documents: {store.documents
          .filter(doc => draft.attachments!.includes(doc.id)).map(doc => doc.name).join(', ')}</small> : null}
        <footer>
          <button type="submit" disabled={busy}>{original ? 'Send reply' : 'Send'}</button>
          <button type="button" disabled={busy} onClick={()=>saveDraft()}>Save draft</button>
          <button type="button" aria-label="Discard draft" disabled={busy} onClick={discard}><Icon name="trash" size={18}/></button>
        </footer>
      </>}
    </form>}
  </div>
}
