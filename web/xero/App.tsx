import { AccountLink, Match } from '../stripe/Ledger'
import { useEffect } from 'react'
import type { AppProps } from '../../contract'
import { xeroRoute } from '../../server/pages.mjs'
import { accountPath, path, remaining, reportPages, setXeroHash, xeroQuery } from './common'
import './xero.css'
import { Balances, Manage, Menu } from './Controls'
import BankAccounts from './BankAccounts'
import Directory from './Directory'
import ImportStatement from './ImportStatement'
import Reconcile from './Reconcile'
import { Statements, Transactions } from './Ledger'

import Header from './Header'
import Homepage from './Homepage'
import Documents from './Documents'
import SalesOverview from './SalesOverview'
import PurchasesOverview from './PurchasesOverview'
import SalesLists from './SalesLists'
import Reports from './Reports'
import DemoBanks from './DemoBanks'
import { demoBooks } from './demo'

export default function Xero({store,save}:AppProps) {
  const {page,id,tab='reconcile',pine}=xeroRoute(location.pathname,location.hash)!
  const demo=store.xeroDemo
  const books=demoBooks(demo,save)
  const {banks,bankRules}=books
  const bank=page==='bank-accounts' && banks.find(b=>b.account.id===id)
  useEffect(()=>{
    function dismiss(event:Event) {
      const target=event.target
      if (event instanceof KeyboardEvent && event.key!=='Escape') return
      for (const menu of document.querySelectorAll<HTMLDetailsElement>('.xr-dropdown[open]')) {
        if (event instanceof KeyboardEvent || !(target instanceof Element) || !menu.contains(target) || target.closest('button,a')) menu.open=false
      }
    }
    // Filter changes keep the list's local sort and search state.
    function filter(event:MouseEvent) {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      const anchor = event.target instanceof Element && event.target.closest('a')
      if (!anchor || anchor.origin!==location.origin || anchor.pathname!==location.pathname || anchor.target || anchor.hasAttribute('download')) return
      const query = new URLSearchParams(anchor.search)
      if (!query.has('view') && !new URLSearchParams(location.search).has('view')) return
      event.preventDefault()
      setXeroHash(query.get('view') ?? '')
    }
    document.addEventListener('click',filter)
    document.addEventListener('click',dismiss)
    document.addEventListener('keydown',dismiss)
    return ()=>{document.removeEventListener('click',filter);document.removeEventListener('click',dismiss);document.removeEventListener('keydown',dismiss)}
  },[])
  const importing=tab==='import' && bank && bank.account.disconnected && (!bank.batch || bank.account.bank)
  const active=tab==='import'?'statements':tab
  return <div className="xr">
    <Header page={page} banks={banks}/>
    {page==='dashboard' ? <Homepage banks={banks} demo={demo} save={save}/> :
     page==='sales-overview' ? <SalesOverview demo={demo} pine={pine?store:undefined}/> :
     page==='purchases-overview' || page==='purchase-orders' ? <PurchasesOverview save={save} demo={demo} page={page}/> :
     page==='statements' || page==='quotes' ? <SalesLists save={save} demo={demo} page={page}/> :
     reportPages.includes(page) ? <Reports demo={demo} page={page}/> :
     page==='bank-accounts' && !pine ? <DemoBanks {...books} id={id} tab={tab}/> :
     page==='invoices' || page==='bills' ? <Documents save={save} page={page} demo={demo} pine={pine?store:undefined}/> :
     page==='bank-accounts' && id==='stripe' ? <main className="xr-wrap"><Match store={store} save={save} xero/></main> :
     bank ? <>
      <div className="xr-detail">
        <div className="xr-wrap">
          <a href={path()}>Bank accounts ›</a>
          <div className="xr-choose">
            {importing && <h1>Import a bank statement</h1>}
            <Menu label={bank.account.name+' ▾'} align="left">
              {banks.map(({account:a,batch})=>{
                const target=tab==='import' && !(a.disconnected && (!batch || a.bank))?'statements':tab
                return <a key={a.id} href={accountPath(a.id,target)}>{a.name}</a>
              })}
            </Menu>
            <small>••{bank.account.last4} · {id} · USD</small>
          </div>
          {!importing && <>
            <div className="xr-row xr-totals"><Balances {...bank}/>
              <a href={path('reports')+xeroQuery(bank.account.id)}>Reconciliation report</a><Manage {...bank}/>
            </div>
            <nav className="xr-tabs">
              <a aria-current={active==='reconcile'} href={accountPath(bank.account.id,'reconcile')}>Reconcile ({remaining(bank.batch)})</a>
              <a aria-current={active==='statements'} href={accountPath(bank.account.id,'statements')}>Bank statements</a>
              <a aria-current={active==='transactions'} href={accountPath(bank.account.id,'transactions')}>Account transactions</a>
            </nav>
          </>}
        </div>
      </div>
      <main className="xr-wrap">
        {importing ? <ImportStatement {...bank} save={save}/> :
         active==='transactions' ? <Transactions {...bank} save={save}/> :
         active==='reconcile' ? <Reconcile key={bank.batch?.id} {...bank} save={save} bankRules={bankRules}/> :
         <Statements {...bank} save={save}/>}
      </main>
    </> : id ? <main className="xr-wrap">Account unavailable. <a href={path()}>Bank accounts</a></main> :
      page==='bank-accounts' ? <BankAccounts banks={banks} save={save} stripe={<AccountLink store={store} xero/>}/> :
      <Directory page={page} banks={banks} bankRules={bankRules} save={pine?save:books.save} demo={demo}/>}
  </div>
}
