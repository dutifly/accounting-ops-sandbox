import { xeroRoute, xeroPath } from '../../server/pages.mjs'
import { clientName } from '../../business/statementAccounts.mjs'
import type { StatementAccount } from '../../business/statementAccounts.mjs'
import type { AppProps, StatementBatch } from '../../contract'
import { desktopHost } from '../desktopTransfer'

export type Context = Pick<AppProps,'save'> & { account: StatementAccount, batch?: StatementBatch }
export { statementReadOnly as readOnly, rules, remaining } from '../finance/statement'

export const reportPages=['all-reports','account-transactions','business-snapshot','receivables-aging','payables-aging','cash-flow']
export const demoName='Westhaven Supply Co.'
export const demoInitials='WSC'
export const isPine=()=>xeroRoute(location.pathname,location.hash)?.pine===true
export const organizationName=()=>isPine()?clientName:demoName
export const organizationInitials=()=>isPine()?'PTH':demoInitials

function link(page:string,pine=isPine()) {
  return xeroPath(pine,page,desktopHost()?'?embedded=1':'')
}
export const invoicePath = (id:string) => path('invoicing/view/'+encodeURIComponent(id))
export function xeroHash() {
  return xeroRoute(location.pathname)?.invoiceId ?? new URLSearchParams(location.search).get('view') ?? ''
}
export function xeroQuery(value:string) {
  return value ? (desktopHost()?'&':'?') + new URLSearchParams({view:value}) : ''
}
export function xeroAnchor(value:string) {
  const url = new URL(location.href)
  if (xeroRoute(url.pathname)?.invoiceId) url.pathname = xeroPath(isPine(),'invoices')
  if (value) url.searchParams.set('view',value)
  else url.searchParams.delete('view')
  return url.pathname + url.search
}
export function setXeroHash(value:string, replace=false) {
  const target=xeroAnchor(value)
  if (replace) history.replaceState(history.state,'',target)
  else if (target !== location.pathname + location.search) {
    history.pushState(null,'',target)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
}
export const homePath=(pine=isPine())=>link('dashboard',pine)
export const path=(page='bank-accounts')=>link(page)
export const demoId = (id:string) => id==='checking' || id==='savings' || id.startsWith('DA-')
export const accountPath = (id:string, tab:string) => path('bank-accounts/'+id+'/'+tab)
