// Shared by the local server and the embedded browser's same-origin allowlist.
export const businessPage = /^\/(?:quickbooks(?:\/(?:invoices|banking\/stripe(?:\/match\/po_[a-zA-Z0-9]+)?|overview|banking(?:\/CB-(?:0[1-9]|1\d|2[0-2])(?:\/upload)?)?|bills(?:\/[A-Z]{2,3}-?\d{4,5})?|deposits|accounts|audit|expenses(?:\/EXP-\d+(?:\/audit)?)?|contractors|card-3821|vendors(?:\/(?:VEN-NORTHBOUND|VEN-\d+|[a-z]+(?:-[a-z]+)+))?|reports\/profit-loss(?:-detail)?))?|gmail(?:\/(?:inbox|sent|drafts)(?:\/TH-[\w-]+)?)?)\/?$/
export const statementPage = /^\/bank\/accounts(?:\/CB-(?:0[1-9]|1\d|2[0-2])\/statements)?\/?$/
const directoryPages = ['bank-rules','reports','chart-of-accounts','contacts','business']
const documentPages = ['sales-overview','purchases-overview','purchase-orders','quotes','statements',
  'all-reports','account-transactions','business-snapshot','receivables-aging','payables-aging','cash-flow','invoices','bills']

// Stable public identifiers. The bookkeeping keys stay internal.
const hosts = { pth: '7fG5d', wsc: '3kQ8s' }
export function xeroOrg(host) {
  if (host === hosts.pth) return 'pth'
  if (host === hosts.wsc) return 'wsc'
}
export const xeroApiBase = org => '/host/' + hosts[org]
export function xeroPath(pine, page='homepage', search='') {
  return '/xero/!' + (pine ? hosts.pth : hosts.wsc) + '/' + (page === 'dashboard' ? 'homepage' : page) + search
}

// The company code is case-sensitive. Historical bookmarks encoded the
// organization in a fragment, a /host prefix or a product-specific page name.
export function xeroRoute(pathname, hash='') {
  const shell = /^\/xero\/?$/.test(pathname)
  let match
  if (shell && hash) {
    match = /^#host\/(i3umubi|cyeb65o)\/([\w-]+)(?:\/([\w-]+)\/([\w-]+))?\/?(?:#.*)?$/.exec(hash)
    if (!match) return
    match[1] = match[1] === 'i3umubi' ? 'pth' : 'wsc'
  } else if (pathname.startsWith('/xero/!')) {
    match = /^\/xero\/!([a-zA-Z0-9]{5})(?:\/([\w-]+)(?:\/([\w-]+)\/([\w-]+))?)?\/?$/.exec(pathname)
    if (!match) return
    match[1] = xeroOrg(match[1])
    if (!match[1]) return
  } else {
    match = /^(?:\/host\/(pth|wsc))?\/xero(?:\/([\w-]+)(?:\/([\w-]+)\/([\w-]+))?)?\/?$/.exec(pathname)
  }
  if (!match) return
  const [,company,slug='dashboard',id,tab] = match
  let pine = company === 'pth'
  let page = slug === 'homepage' ? 'dashboard' : slug
  if (!company) {
    pine = shell || slug === 'pine' || slug.startsWith('pine-') || slug === 'bank-accounts' || directoryPages.includes(slug)
    if (slug === 'pine') page = 'dashboard'
    else if (slug === 'demo-banks') page = 'bank-accounts'
    else if (slug.startsWith('pine-') && documentPages.includes(slug.slice(5))) page = slug.slice(5)
    else if (slug.startsWith('demo-') && directoryPages.includes(slug.slice(5))) page = slug.slice(5)
  }
  if (company && page === 'invoicing' && id === 'view' && /^INV-\d+$/.test(tab)) {
    return {pine,page:'invoices',invoiceId:tab}
  }
  if (page === 'bank-accounts') {
    if (!id) return {pine,page}
    if (pine && id === 'stripe' && tab === 'reconcile') return {pine,page,id,tab}
    const account = pine ? /^(?:CB-(?:0[1-9]|1\d|2[0-2])|BA-\d{3})$/ : /^(?:checking|savings|DA-\d+)$/
    if (!account.test(id)) return
    if (['import','statements','reconcile','transactions'].includes(tab) ||
        (!pine && ['cash-coding','period'].includes(tab))) return {pine,page,id,tab}
  } else if (!id && (page === 'dashboard' || directoryPages.includes(page) || documentPages.includes(page))) {
    return {pine,page}
  }
}

const store = /^\/(?:stripe\/payouts(?:\/po_[a-zA-Z0-9]+)?|bank\/transactions\/stripe|shopify(?:\/(?:orders|returns|refunds|payouts|purchase-orders)(?:\/[\w-]+){0,2})?|shipstation(?:\/(?:labels|awaiting|shipped|settings)(?:\/[\w-]+)?)?|bank(?:\/transactions)?|sheets(?:\/(?:tickets|returns|close-questions))?)\/?$/
const firm = /^\/accounting(?:\/[a-z]+\/(?:books|bank|mail|drive|sheets)(?:\/[\w-]+){0,2})?\/?$/
export const isSite = path => !!xeroRoute(path) || statementPage.test(path) || businessPage.test(path) || store.test(path) || firm.test(path)

// Keep bookmarked site routes working while exposing short, generic names
// in the desktop address bar. Query values and document IDs are never rewritten.
const aliases = new Map([
  ['shopify', 'store'], ['shipstation', 'shipping'], ['quickbooks', 'ledger'],
  ['stripe', 'payments'], ['xero', 'books'], ['gmail', 'webmail'],
])
const routes = new Map(Array.from(aliases, ([key, value]) => [value, key]))

function mapPath(pathname, names, from, to) {
  const path = pathname.split('/')
  path[1] = names.get(path[1]) ?? path[1]
  // Payment subpages exist only under the bank, ledger and books.
  if (['bank', 'ledger', 'quickbooks', 'books', 'xero'].includes(path[1])) {
    const panel = path.findIndex(segment => segment === 'transactions' || segment === 'banking' || segment === 'bank-accounts')
    if (panel > 0 && path[panel + 1] === from) path[panel + 1] = to
  }
  return path.join('/')
}

export const businessPath = pathname => mapPath(pathname, routes, 'payments', 'stripe')
export const displayPath = pathname => mapPath(pathname, aliases, 'stripe', 'payments')
