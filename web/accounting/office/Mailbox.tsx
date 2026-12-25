import { SiteIcon } from '../../SiteIcon'
import { useEffect, useState } from 'react'
import { baseSubject, forwardFields, mailRequest, replyHeaders } from '../../../business/mail.mjs'
import { Icon, Search } from '../../office/Icons'
import { MailPreview } from '../../office/MailPreview'
import type { AppProps, Mail } from '../types'
import { AS_OF } from '../types'
import { link } from '../common'
import { day } from './Common'
import { Attachment } from './Documents'

const folders = {Inbox:'inbox', Sent:'sent', Drafts:'draft'} as const
const address = 'team@oakridge.example'
const newest = (a:Mail,b:Mail) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)
const clock = (m:Mail) => new Date(m.date+'T'+m.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})

function makeDraft(reply?: Mail): Mail {
  return {
    id:'',thread:reply?.thread || '',date:AS_OF,time:'',read:true,folder:'Drafts',attachments:[],
    from:address,to:reply ? (reply.folder === 'Inbox' ? reply.replyTo || reply.from : reply.to) : '',
    ...(reply ? replyHeaders(reply) : {mode:'compose'}),
    subject:reply ? 'Re: ' + baseSubject(reply.subject) : '',body:'',
  }
}

function matches(m:Mail, terms:string[], files:string[]) {
  return terms.every(raw => {
    const word = raw.replaceAll('"','')
    const [key,value] = word.split(':',2)
    if (value) {
      if (key === 'to' || key === 'from' || key === 'subject') return m[key].toLowerCase().includes(value)
      if (key === 'in') return m.folder.toLowerCase() === value
      if (word === 'is:read') return m.read
      if (word === 'is:unread') return !m.read
      if (word === 'has:attachment') return files.length > 0
      if (key === 'after') return m.date >= value.replaceAll('/','-')
      if (key === 'before') return m.date < value.replaceAll('/','-')
    }
    return [m.subject,m.from,m.to,m.body,...files].some(v=>v.toLowerCase().includes(word))
  })
}

export default function Mailbox({books,client,section,id,save,readOnly}:AppProps) {
  const [query,setQuery] = useState('')
  const [draft,setDraft] = useState<Mail>()
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [attachments,setAttachments] = useState(false)
  const [unreadOnly,setUnreadOnly] = useState(false)
  const folder = (Object.keys(folders) as Mail['folder'][]).find(f => f.toLowerCase() === section) || 'Inbox'
  const terms = query.toLowerCase().match(/(?:[^"\s]+|"[^"]*")+/g) ?? []
  const documents = new Map(books.files.map(f => [f.id,f]))
  const mail = [...books.mail].sort(newest)
  const active = mail.find(m => m.id === id)?.thread || id
  const messages = mail.filter(m => m.thread === active).reverse()
  const threads = new Map<string,Mail[]>()
  for (const m of mail) {
    if (!threads.has(m.thread)) threads.set(m.thread,[])
    threads.get(m.thread)!.push(m)
  }
  const conversations = [...threads.values()].map(group => group.find(m =>
    (!unreadOnly || !m.read) && (!attachments || m.attachments.length) &&
    (terms.length ? matches(m,terms,m.attachments.map(a => documents.get(a)?.name || a)) : m.folder === folder)
  )).filter((m):m is Mail => Boolean(m)).sort(newest)
  const unread = new Set(mail.filter(m => !m.read && m.folder === 'Inbox').map(m => m.thread))
  const browse = (f:Mail['folder'],message='') => {
    location.hash = link(client.id,'mail',f.toLowerCase(),message)
  }
  const resetSearch = (f:Mail['folder']) => {
    setQuery('')
    setAttachments(false)
    setUnreadOnly(false)
    setNotice('')
    browse(f)
  }
  useEffect(() => {
    if (!active) return
    if (unread.has(active) && !readOnly) {
      void save({ kind: 'read', thread: active }).catch(() => {})
    }
    requestAnimationFrame(() => {
      document.getElementById('oak-mail-' + id)?.scrollIntoView({block:'nearest'})
    })
  },[active,id])
  function compose(next:Mail) {
    if (busy || (next.thread && draft?.thread === next.thread)) return
    if (draft && !confirm('Discard unsaved edits?')) return
    setDraft(mail.find(m => m.folder === 'Drafts' && m.thread === next.thread) || next)
    setNotice('')
  }
  async function saveDraft(discard=false) {
    if (!draft || busy || (discard && !confirm('Discard this draft?'))) return
    setBusy(true)
    try {
      if (draft.id || !discard) await save({ kind: 'draft', draft: mailRequest(mail, draft), discard })
      setDraft(undefined)
      setNotice(discard ? 'Draft discarded' : 'Draft saved')
    } catch { /* The firm shell presents write failures. */ }
    finally { setBusy(false) }
  }

  return <div className="pt-office pt-gmail">
    <header className="gm-header">
      <div className="gm-brand">
        <SiteIcon id="gmail" size={34}/>Work Webmail
      </div>
      <Search label="Search mail" value={query} change={q => {setQuery(q); if (id) browse(folder); setNotice('')}}/>
      <span className="gm-account" title={address}>OA</span>
    </header>
    <nav className="gm-folders" aria-label="Mailbox">
      {!readOnly && <button className="gm-compose" onClick={() => compose(makeDraft())}><Icon name="compose"/>Compose</button>}
      {(Object.keys(folders) as Mail['folder'][]).map(f => {
        const count = f === 'Inbox' ? unread.size : f === 'Drafts' ? mail.filter(m => m.folder === f).length : 0
        return <button key={f} aria-pressed={!terms.length && f === folder} onClick={() => resetSearch(f)}>
          <Icon name={folders[f]} size={18}/>{f}{count > 0 && <small>{count}</small>}
        </button>
      })}
      <p>{address}</p>
    </nav>
    <main className="gm-pane">
      {notice && <div className="gm-notice" role="status">{notice}
        <button onClick={() => resetSearch('Drafts')}>View drafts</button>
      </div>}
      {messages.length ? <section key={active} className="gm-thread">
        <button className="gm-back" onClick={() => browse(folder)}><Icon name="back"/>Back to {terms.length ? 'results' : folder}</button>
        <h1>{messages[0].subject || '(no subject)'}</h1>
        {messages.map(m => <article id={'oak-mail-' + m.id} key={m.id}>
          <div className="gm-avatar">{m.from.charAt(0).toUpperCase()}</div>
          <div>
            <div className="gm-address"><b>{m.folder === 'Drafts' && <em>Draft · </em>}{m.from}</b><time>{day(m.date)} · {clock(m)}</time></div>
            <small>To {m.to}</small>
            {m.subject !== messages[0].subject && <div className="gm-subject">{m.subject}</div>}
            <p>{m.body}</p>
            {m.attachments.map(a => {
              const file = documents.get(a)
              return file && <Attachment key={a} client={client} books={books} file={file}/>
            })}
            {!readOnly && m.folder !== 'Drafts' &&
              <button className="gm-reply" onClick={() => compose({...makeDraft(), ...forwardFields(m)})}>
                <Icon name="forward" size={17}/>Forward</button>}
            {!readOnly && <button className="gm-reply" onClick={() => compose(m.folder === 'Drafts' ? m : makeDraft(m))}>
              {m.folder === 'Drafts' ? <><Icon name="compose" size={17}/>Edit draft</> : <><Icon name="reply" size={17}/>Reply</>}
            </button>}
          </div>
        </article>)}
      </section> : <>
        <div className="gm-count">
          <b>{terms.length ? 'Search results' : folder}</b>
          {(terms.length > 0 || folder === 'Inbox') && <button aria-pressed={unreadOnly} onClick={() => setUnreadOnly(!unreadOnly)}>Unread</button>}
          <button aria-pressed={attachments} onClick={() => setAttachments(!attachments)}>Has attachment</button>
          <span>{conversations.length} conversations</span>
        </div>
        {!conversations.length && <p className="gm-empty">No conversations found.</p>}
        {conversations.map(m => {
          const group = threads.get(m.thread)!
          return <button className={'gm-row' + (unread.has(m.thread) ? ' unread' : '')} key={m.thread} onClick={() => browse(folder,m.id)}>
            <span title={m.folder === 'Inbox' ? m.from : m.to}>{m.folder === 'Drafts' ? <em>Draft</em> : m.folder === 'Inbox' ? m.from : 'To: ' + m.to}
              {group.length > 1 && <small> ({group.length})</small>}
            </span>
            <span>
              <MailPreview mail={m}/>
              {m.attachments.map(a => <small className="oak-chip" key={a}>{documents.get(a)?.name}</small>)}
            </span>
            <time>{m.date === AS_OF ? clock(m) : day(m.date).slice(0,-6)}</time>
          </button>
        })}
      </>}
    </main>
    {draft && <form className="gm-editor" aria-label={draft.mode === 'forward' ? 'Forward message' : draft.inReplyTo ? 'Reply in conversation' : 'Draft message'} onSubmit={e => {e.preventDefault(); void saveDraft()}}>
      <div>{draft.mode === 'forward' ? 'Forward' : draft.inReplyTo ? 'Reply' : 'Draft message'} <button type="button" aria-label="Close draft" disabled={busy} onClick={() => {
        if (confirm('Discard unsaved edits?')) setDraft(undefined)
      }}><Icon name="close" size={17}/></button></div>
      <label className="gm-to">To
        <input aria-label="To" autoFocus={!draft.inReplyTo} value={draft.to} maxLength={500} disabled={busy} onChange={e => setDraft({...draft,to:e.target.value})}/>
      </label>
      <input aria-label="Subject" placeholder="Subject" value={draft.subject} maxLength={500} disabled={busy} onChange={e => setDraft({...draft,subject:e.target.value})}/>
      <textarea aria-label="Message" autoFocus={!!draft.inReplyTo} value={draft.body} maxLength={12000} disabled={busy} onChange={e => setDraft({...draft,body:e.target.value})}/>
      {draft.attachments.length > 0 && <small className="gm-delivery">{draft.attachments.map(id=>documents.get(id)?.name).join(', ')}</small>}
      <footer><button disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button><small>Drafts only · Delivery disabled</small>
        <button type="button" aria-label="Discard draft" disabled={busy} onClick={() => saveDraft(true)}><Icon name="trash" size={18}/></button>
      </footer>
    </form>}
  </div>
}
