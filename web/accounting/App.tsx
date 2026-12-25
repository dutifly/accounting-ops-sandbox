import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { SiteIcon as Icon } from '../SiteIcon'
import { clients, AS_OF, type AppId, type AppProps } from './types'
import type { LedgerEdit } from './edits'
import { resetPortfolio, loadPortfolio, watchPortfolio, write, type Portfolio } from './state'
import { link } from './common'
import './firm.css'

const Ledger = lazy(() => import('./books'))
const Office = lazy(() => import('./office'))
const sites = [
  ['books', 'Cloud Ledger'], ['bank', 'Banking'], ['mail', 'Work Webmail'], ['drive', 'Document Vault'], ['sheets', 'Work Sheets'],
] as const
const shortcuts = { books: 'Ledger', bank: 'Bank', mail: 'Mail', drive: 'Vault', sheets: 'Sheets' }
const today = new Date(AS_OF + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

function route() {
  const [clientId, appId, section = '', id = ''] = (location.hash.slice(1) || location.pathname.slice('/accounting/'.length)).split('/').map(segment => {
    try { return decodeURIComponent(segment) } catch { return '' }
  })
  const client = clients.find(item => item.id === clientId)
  const [app, site] = sites.find(([key]) => key === appId) ?? sites[0]
  return { client, app, site, section, id }
}

function Oak() {
  return <svg width="30" height="32" viewBox="0 0 30 32" aria-hidden="true" fill="none">
    <path fill="currentColor" d="M15 1C12 1 9 4 9 7 5 7 3 10 3 14c-5 6 0 13 7 12h10c7 1 12-6 7-12 0-4-2-7-6-7 0-3-3-6-6-6Z"/>
    <path d="M15 6v20m-5-15 5 5 5-5M7 17l8 6 8-6" stroke="#133832" strokeWidth="1.5"/>
    <path d="M15 26v4m-5 0h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
}

function SiteMark({ id }: { id: AppId }) {
  return <Icon id={id === 'books' ? 'quickbooks' : id === 'mail' ? 'gmail' : id} size={24}/>
}

function Directory({ portfolio, onReset }: { portfolio?: Portfolio; onReset?: () => void }) {
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const rows = clients.map(client => {
    const checklist = portfolio?.[client.id].books.sheets.find(sheet => sheet.id === 'close')?.rows ?? []
    const done = checklist.filter(row => row.at(-1) === 'Done').length
    const total = checklist.length
    const waiting = checklist.some(row => row.at(-1) === 'Waiting')
    return { client, done, total, waiting }
  })
  const visible = rows.filter(({client, done, total, waiting}) =>
    [client.name, client.industry, client.contact, client.email].join(' ').toLowerCase().includes(query.trim().toLowerCase())
      && (filter === 'open' ? done < total : filter === 'waiting' ? waiting : filter === 'done' ? done === total : true)
  )
  return <main className="oa-directory">
    <div className="oa-directory-content">
      <div className="oa-heading">
        <div><span>Practice management</span><h1>Client directory</h1></div>
        <div className="oa-date">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 11h18"/>
          </svg>
          <time dateTime={AS_OF}>{today}</time>
        </div>
      </div>
      <section className="oa-ledgers" aria-label="Clients">
        <div className="oa-tools">
          <label className="oa-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>
            </svg>
            <input type="search" aria-label="Search clients" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search clients or contacts"/>
          </label>
          {portfolio && <select aria-label="Close progress" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All clients</option><option value="open">Open checklists</option>
            <option value="waiting">Has waiting items</option><option value="done">Completed</option>
          </select>}
          <span role="status">{visible.length} of {rows.length} clients</span>
        </div>
        <div className="oa-colhead oa-line" aria-hidden="true">
          <span>Client</span><span>Primary contact</span><span>November close</span><span>Open an app</span>
        </div>
        {visible.map(({client, done, total}) => (
          <article className="oa-line oa-account" key={client.id} aria-label={client.name}>
            <a className="oa-name" href={link(client.id, 'books')}>
              <span className={'oa-monogram oa-' + client.id} aria-hidden="true">{client.name.split(/ +/).filter(word => word !== '&').map(word => word[0]).join('')}</span>
              <div><h2>{client.name}</h2><small>{client.industry}</small></div>
            </a>
            <div className="oa-contact"><span>{client.contact}</span><small>{client.email}</small></div>
            <a className="oa-close" href={link(client.id, 'sheets', 'close')} aria-label={client.name + ' November close checklist' + (total ? ', ' + done + ' of ' + total + ' complete' : '')}>
              {total ? <>
                <div><span className="oa-month">November close · </span>{done} of {total} done</div>
                <progress max={total} value={done}/>
              </> : 'Open checklist'}
            </a>
            <nav className="oa-tools-links" aria-label={client.name + ' apps'}>
              {sites.map(([id, label]) => <a key={id} href={link(client.id, id)} aria-label={client.name + ' · ' + label} title={label}>
                <SiteMark id={id}/><span>{shortcuts[id]}</span>
              </a>)}
            </nav>
          </article>
        ))}
        {!visible.length && <div className="oa-empty">
          No matching clients. <button onClick={() => { setFilter(''); setQuery('') }}>Clear filters</button>
        </div>}
      </section>
      <footer className="oa-note">
        Use synthetic data only. Edits stay in this browser.
        {onReset && <button type="button" onClick={onReset}>Reset all five clients</button>}
      </footer>
    </div>
  </main>
}

export default function App({ embedded = false }: { embedded?: boolean }) {
  const [{client, app, site, section, id}, setView] = useState(route)
  const [portfolio, setPortfolio] = useState<Portfolio>()
  const current = useRef<Portfolio | undefined>(undefined)
  const [error, setError] = useState('')
  const serial = useRef(Promise.resolve())
  const transact = useCallback((work: () => Promise<Portfolio>) => {
    const task = serial.current.then(async () => {
      const next = await work()
      current.current = next
      setPortfolio(next)
      setError('')
    })
    serial.current = task.catch(reason => {
      const message = reason instanceof Error ? reason.message : 'Try refreshing your browser.'
      setError('Could not access the client records. ' + message)
    })
    return task
  }, [])

  // Only the local sandbox directory and its hash routes use the portfolio bar.
  const standalone = embedded || location.pathname.startsWith('/accounting/') && Boolean(client)
  const showPortfolioBar = !standalone
  const scopedId = standalone ? client?.id : undefined
  const refresh = useCallback((changedId?: string) => {
    if (!standalone) {
      void transact(() => loadPortfolio(current.current, changedId))
      return
    }
    if (!scopedId || (changedId && changedId !== scopedId)) return
    // Passing an empty cache on first load scopes the read to one ledger.
    void transact(() => {
      const prior = current.current?.[scopedId]
      return loadPortfolio(prior ? { [scopedId]: prior } : {}, scopedId)
    })
  }, [standalone, scopedId, transact])

  useEffect(() => {
    const onChange = () => {
      setView(route())
      window.scrollTo(0, 0)
    }
    refresh()
    const stop = watchPortfolio(refresh)
    window.addEventListener('hashchange', onChange)
    return () => {
      stop()
      window.removeEventListener('hashchange', onChange)
    }
  }, [refresh])

  useEffect(() => {
    document.title = (client ? site + ' · ' + client.name : 'Clients') + ' · Oakridge Accounting Services'
    document.querySelector('.oa-bar [aria-current="page"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [client, site])

  const snapshot = client && portfolio?.[client.id]
  const save = useCallback((change: LedgerEdit) => transact(async () => {
    if (!client || !snapshot || !current.current) throw new Error('Select a client before saving.')
    const next = await write(client, snapshot.generation, snapshot.revision, change)
    return { ...current.current, [client.id]: next }
  }), [client, snapshot?.generation, snapshot?.revision, transact])

  function reset() {
    if (!window.confirm('Restore all five Oakridge clients to their initial records? This removes local edits and drafts. Store apps and downloaded files are unaffected.')) return
    void transact(async () => {
      await resetPortfolio()
      return loadPortfolio()
    })
  }

  const Workspace = app === 'books' ? Ledger : Office
  const props: AppProps | undefined = client && snapshot && { client, app, books: snapshot.books, section, id, save, readOnly: document.documentElement.dataset.readOnly === 'true' }
  return <div className={showPortfolioBar ? 'oa-root' : 'oa-root oa-no-bar'}>
    {showPortfolioBar && <header className={'oa-bar' + (client ? '' : ' oa-home-bar')}>
      <a className="oa-brand" href="#" title="Client directory" aria-label="Oakridge Accounting Services · Client directory">
        <Oak/><span>Oakridge <small>{client ? 'Clients' : 'Accounting Services'}</small></span>
      </a>
      {client ? <>
        <select aria-label="Current client" className="oa-picker" value={client.id}
          onChange={e => { location.hash = link(e.target.value, app) }}>
          {clients.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
        <nav aria-label="Client applications">
          {sites.map(([key, label]) => <a key={key} href={link(client.id, key)} aria-current={key === app ? 'page' : undefined}>{label}</a>)}
        </nav>
      </> : <a className="oa-store" href="/">Store portal <span aria-hidden="true">↗</span></a>}
    </header>}
    {error && <div className="oa-error" role="alert">{error} <button onClick={() => refresh()}>Retry</button></div>}
    <Suspense fallback={<div className="oa-loading" role="status">Opening {site}…</div>}>
      {embedded && !client ? <Directory/> : !portfolio || (client && !snapshot)
        ? !error && <div className="oa-loading" role="status">Loading client files…</div>
        : props && snapshot
          ? <Workspace key={props.client.id + '/' + app + '/' + snapshot.generation} {...props}/>
          : <Directory portfolio={portfolio} onReset={document.documentElement.dataset.readOnly ? undefined : reset}/>}
    </Suspense>
  </div>
}
