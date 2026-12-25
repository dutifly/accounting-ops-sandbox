import { businessPage, businessPath, displayPath, statementPage, xeroRoute } from '../../server/pages.mjs'
import { apps, startPath } from '../Home'
import { clients, type AppId } from '../accounting/types'

export { clients }
type Icon = typeof apps[number]['id'] | 'drive'
const accounting: {id: AppId; name: string; icon: Icon}[] = [
  { id: 'books', name: 'Cloud Ledger', icon: 'quickbooks' },
  { id: 'bank', name: 'Clearbend Bank', icon: 'bank' },
  { id: 'mail', name: 'Work Webmail', icon: 'gmail' },
  { id: 'drive', name: 'Document Vault', icon: 'drive' },
  { id: 'sheets', name: 'Work Sheets', icon: 'sheets' },
]

export const stores = apps.map(({ id, name, short }) => ({
  key: 'store/' + id, scope: 'store', icon: id, name: short ?? name,
  title: id === 'xero' ? name : name + ' · Pine & Trail Store', url: startPath(id, true),
}))
export const books = clients.flatMap(client => accounting.map(({ id, name, icon }) => ({
  key: client.id + '/' + id, scope: client.id, icon, name,
  title: name + ' · ' + client.name + ' · Oakridge', url: '/?app=accounting&embedded=1#' + client.id + '/' + id,
})))
const sites = [...stores, ...books]
export type Site = typeof sites[number]

// Only construct frame URLs from entries in the local catalog. Fragment details
// (records, filters, worksheet IDs) are interpreted by the embedded app.
export function resolveSite(input: string): Site | undefined {
  const value = input.trim()
  if (!value) return
  const direct = sites.find(site => site.key === value)
  if (direct) return direct
  let url: URL
  try { url = new URL(value, location.origin) } catch { return }
  if (url.origin !== location.origin || url.username || url.password ||
      url.protocol !== location.protocol) return
  url.pathname = businessPath(url.pathname)
  const params = new URLSearchParams(url.search)
  if (params.has('embedded') && params.get('embedded') !== '1') return
  params.delete('embedded')
  // Normalize top-level business links into the existing embedded routes.
  if (!params.size && !url.hash && /^\/accounting\/[a-z]+\/(books|mail|drive|sheets|bank)(?:\/[\w-]+){0,2}$/.test(url.pathname)) {
    return resolveSite('/?app=accounting#' + url.pathname.slice('/accounting/'.length))
  }
  if (!params.size && !url.hash && /^\/shopify\/(orders|refunds|payouts|returns|purchase-orders)(?:\/[\w-]+){0,2}\/?$/.test(url.pathname)) {
    return resolveSite('/shopify#' + url.pathname.slice('/shopify/'.length))
  }
  const xero = xeroRoute(url.pathname, url.hash)
  if (xero) {
    if ([...params.keys()].some(key => key !== 'view')) return
    const site = stores.find(entry => entry.icon === 'xero')
    // The frame bridge verifies the complete address, including parameter order.
    if (!url.searchParams.has('embedded')) url.searchParams.set('embedded','1')
    return site && { ...site, url: url.pathname + url.search + url.hash }
  }
  if (/^\/xero\/?$/.test(url.pathname)) return
  if (!params.size && (statementPage.test(url.pathname) || businessPage.test(url.pathname) || /^\/(stripe\/payouts(?:\/po_[a-zA-Z0-9]+)?|bank\/transactions(?:\/stripe)?|sheets\/(returns|tickets|close-questions)|shipstation\/(labels|awaiting|shipped|settings)(?:\/[\w-]+)?)$/.test(url.pathname))) {
    const site = stores.find(entry => entry.icon === url.pathname.split('/')[1])
    if (site) {
      const title = url.pathname.startsWith('/quickbooks/banking') ? 'Bank transactions · ' + site.title : site.title
      return { ...site, title, url: url.pathname + '?embedded=1' + url.hash }
    }
  }
  if ((url.pathname === '/' && params.size === 1 && params.get('app') === 'accounting') ||
      (url.pathname === '/accounting' && !params.size)) {
    const key = url.hash.slice(1).split('/', 2).join('/')
    const site = books.find(entry => entry.key === key)
    if (site) return { ...site, url: '/?app=accounting&embedded=1' + url.hash }
  } else if (!params.size) {
    const site = stores.find(entry => url.pathname === '/' + entry.icon)
    if (site) return { ...site, url: site.url + url.hash }
  }
}

export function address(site?: Site) {
  if (!site) return ''
  const url = new URL(site.url, location.origin)
  url.searchParams.delete('embedded')
  url.pathname = displayPath(url.pathname)
  return url.href
}
