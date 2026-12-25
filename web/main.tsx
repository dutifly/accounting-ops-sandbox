import Stripe from './stripe/App'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Action, Store } from '../contract'
import './base.css'
import Home, { apps } from './Home'
import Shopify from './shopify/App'
import ShipStation from './shipstation/App'
import QuickBooks from './finance/QuickBooks'
import Xero from './xero/App'
import { organizationName } from './xero/common'
import { xeroRoute, xeroApiBase, xeroPath } from '../server/pages.mjs'
import Bank from './finance/Bank'
import Gmail from './office/Gmail'
import Sheets from './office/Sheets'

const sites = { stripe: Stripe, xero: Xero, shopify: Shopify, shipstation: ShipStation, quickbooks: QuickBooks, bank: Bank, gmail: Gmail, sheets: Sheets }
// Upgrade existing Business Books bookmarks without adding an extra browser history entry.
const initial = xeroRoute(location.pathname, location.hash)
if (initial) {
  const { pine, page, id, tab, invoiceId } = initial
  const view = location.hash.startsWith('#host/') ? location.hash.split('#').slice(2).join('#') : location.hash.slice(1)
  const params = new URLSearchParams(location.search)
  const invoice = invoiceId ?? (page === 'invoices' && /^INV-\d+$/.test(view) ? view : undefined)
  if (view && !invoice) params.set('view', view)
  const route = invoice ? 'invoicing/view/' + invoice : id ? page + '/' + id + '/' + tab : page
  const target = xeroPath(pine, route, params.size ? '?' + params : '')
  if (target !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', target)
}

const currentSite = () => {
  const name = location.pathname.split('/')[1]
  return apps.find(({ id }) => id === name)
}
const query = new URLSearchParams(location.search)
const desktop = query.get('app') === 'desktop'
const accounting = query.get('app') === 'accounting' || /^\/accounting(?:\/|$)/.test(location.pathname)
const currentClient = () => new URLSearchParams(location.search).get('client') || ''
const initialClient = currentClient()
const channel = !desktop && !accounting && typeof BroadcastChannel === 'function'
  ? new BroadcastChannel(initialClient ? `pine-trail:store:${initialClient}` : 'pine-trail:store')
  : null
const Accounting = lazy(() => import('./accounting/App'))

const Desktop = lazy(() => import('./desktop/Desktop'))

function isDesktopChild() {
  if (desktop || window.parent === window || query.get('embedded') !== '1') return false
  try { return window.parent.location.origin === location.origin } catch { return false }
}

const embedded = isDesktopChild()
if (embedded) {
  document.documentElement.dataset.embedded = '1'
  let lastHref = ''
  const notifyLocation = (replace = false) => {
    if (location.href === lastHref) return
    lastHref = location.href
    window.parent.postMessage({ type: 'sandbox:navigation', href: lastHref, replace }, location.origin)
  }
  window.addEventListener('pointerdown', () => {
    window.parent.postMessage({ type: 'sandbox:focus' }, location.origin)
  }, true)
  window.addEventListener('hashchange', () => notifyLocation())
  window.addEventListener('popstate', () => notifyLocation())
  window.addEventListener('pageshow', event => {
    if (event.persisted) lastHref = ''
    notifyLocation()
  })
  // The store portal pushes paths and Store Admin replaces filters without hashchange.
  for (const method of ['pushState', 'replaceState'] as const) {
    const update = history[method].bind(history)
    history[method] = (data: unknown, title: string, url?: string | URL | null) => {
      const target = new URL(url ?? location.href, location.href)
      if (target.origin !== location.origin || target.searchParams.get('app') === 'desktop') return
      target.searchParams.set('embedded', '1')
      update(data, title, target)
      notifyLocation(method === 'replaceState')
    }
  }
  notifyLocation()
}

function currentOrganization() {
  const route = xeroRoute(location.pathname, location.hash)
  return route ? route.pine ? 'pth' : 'wsc' : undefined
}

async function request(org: Store['xeroOrganization'], action?: Action): Promise<Store> {
  const base = org ? xeroApiBase(org) : ''
  const client = org ? '' : currentClient()
  const qs = client ? '?client=' + encodeURIComponent(client) : ''
  const headers: Record<string, string> = org ? { 'X-Xero-Organization': org } : {}
  const response = action
    ? await fetch(base + (action.type.startsWith('expense.') ? '/api/store' : '/api/action') + qs, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(action),
      })
    : await fetch(base + '/api/store' + qs, { cache: 'no-store', headers })
  const data: Store | { error: string } = await response.json()
  if ('error' in data) throw new Error(data.error)
  if (!response.ok) throw new Error('The server is unavailable.')
  if (org !== data.xeroOrganization) throw new Error('Unexpected organization. Refresh to try again.')
  return data
}

// Page transitions remount the view. Filters and detail views are handled
// by the active page so they can retain its local search and editor state.
const xeroPage = () => location.pathname.startsWith('/xero/') ? location.pathname : ''

function Sandbox() {
  const [site, setSite] = useState(currentSite)
  const [page, setPage] = useState(xeroPage)
  const [store, setStore] = useState<Store>()
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [resetting, setResetting] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const queue = useRef(Promise.resolve())
  const lastStore = useRef<Store | undefined>(undefined)

  // Serialize reads and writes. A slow refresh must never replace a newer saved edit.
  const sync = useCallback((action?: Action) => {
    const org = currentOrganization()
    if (!org && currentSite()?.id === 'xero') return Promise.resolve()
    const next = queue.current.then(async () => {
      try {
        const value = await request(org, action)
        if (org !== currentOrganization()) return
        if (JSON.stringify(value) !== JSON.stringify(lastStore.current)) {
          lastStore.current = value
          setStore(value)
        }
        setError('')
        if (action) channel?.postMessage(action.type)
        if (action?.type === 'reset') setRevision(n => n + 1)
      } catch (cause) {
        if (org !== currentOrganization()) return
        // A background read receipt must not block access to the message.
        if (action?.type === 'mail.read') return
        setError(cause instanceof Error ? cause.message : 'Could not connect to the server.')
        throw cause
      }
    })
    queue.current = next.catch(() => {})
    return next
  }, [])
  const refresh = useCallback(() => { void sync().catch(() => {}) }, [sync])

  useEffect(() => {
    let lastPage = xeroPage()
    function onRoute() {
      const nextPage = xeroPage()
      if (nextPage && nextPage === lastPage) return
      lastPage = nextPage
      setSite(currentSite())
      setPage(nextPage)
      window.scrollTo(0, 0)
      refresh()
    }
    function onMessage(event: MessageEvent) {
      if (event.data === 'reset') setRevision(n => n + 1)
      refresh()
    }
    function onPageShow(event: PageTransitionEvent) { if (event.persisted) refresh() }
    refresh()
    window.addEventListener('popstate', onRoute)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', onPageShow)
    channel?.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('popstate', onRoute)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', onPageShow)
      channel?.removeEventListener('message', onMessage)
    }
  }, [refresh])

  const companyLabel = store?.companyName || (currentClient() === 'summit' ? 'Summit Ridge Contracting LLC' : 'Pine & Trail')
  useEffect(() => {
    document.title = site?.id === 'xero' ? (currentOrganization() ? 'Business Books · ' + organizationName() : 'Business Books')
      : site ? site.name + ' · ' + companyLabel : companyLabel + ' · Company portal'
  }, [site, page, companyLabel])

  function navigate(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    if (location.href !== event.currentTarget.href) history.pushState({}, '', event.currentTarget.href)
    setSite(currentSite())
    setPage(xeroPage())
    window.scrollTo(0, 0)
    refresh()
  }

  async function reset() {
    setResetting(true)
    try { await sync({ type: 'reset' }) }
    catch { /* The error banner offers a refresh. */ }
    finally {
      setResetting(false)
      dialog.current?.close()
    }
  }

  if (site?.id === 'xero' && !currentOrganization()) {
    return <div className="pt-error" role="alert">Unknown Business Books organization or page.</div>
  }
  const Site = site && sites[site.id]
  const canReset = !Site && !embedded && !document.documentElement.dataset.readOnly
  return <>
    {error && <div className="pt-error" role="alert">
      <strong>{site?.name ?? companyLabel}</strong> {error} <button onClick={refresh}>Refresh data</button>
    </div>}
    {!store || store.xeroOrganization !== currentOrganization()
      ? <div className="pt-loading" role="status">{error ? 'Waiting for a connection.' : site?.id === 'xero' ? 'Opening Business Books…' : `Opening ${companyLabel}…`}</div>
      : Site ? <Site key={revision + ':' + page} store={store} save={sync}/> : <Home navigate={navigate} embedded={embedded} onReset={canReset ? () => dialog.current?.showModal() : undefined}/>}
    {canReset && <dialog className="pt-dialog" ref={dialog} aria-labelledby="pt-reset-title" onCancel={e => resetting && e.preventDefault()}>
      <h2 id="pt-reset-title">Reset the store workspace?</h2>
      <p>This restores the original records across all store apps and removes your changes, including drafts. Oakridge client records and downloaded files are unaffected.</p>
      <div>
        <button disabled={resetting} onClick={() => dialog.current?.close()}>Cancel</button>
        <button disabled={resetting} onClick={reset}>{resetting ? 'Resetting…' : 'Reset store apps'}</button>
      </div>
    </dialog>}
  </>
}

function Entry() {
  if (desktop) {
    if (window.self !== window.top) return <div className="pt-loading">Open the desktop in its own tab.</div>
    return <Suspense fallback={<div className="pt-loading" role="status">Opening desktop…</div>}><Desktop/></Suspense>
  }
  if (accounting) return <Suspense fallback={<div className="pt-loading" role="status">Opening Oakridge…</div>}><Accounting embedded={embedded}/></Suspense>
  return <Sandbox/>
}

createRoot(document.getElementById('root')!).render(<Entry/>)
