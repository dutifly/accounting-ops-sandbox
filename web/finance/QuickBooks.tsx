import { Invoices, Match } from '../stripe/Ledger'
import { useEffect, useState } from 'react'
import { operating } from '../../business/bank.mjs'
import type { AppProps, Entry, Expense } from '../../contract'
import { SiteIcon as Brand } from '../SiteIcon'
import { Icon, money, Sheet } from './shared'
import { Glyph, Menu, NewMenu, matches, readOnly, reportPath, type Go, type Page } from './controls'
import { Bills, BillSheet, findBill } from './Bills'
import Card3821 from './Card3821'
import { CardStageSelector } from './CardStageSelector'
import Contractors from './Contractors'
import Banking from './Banking'
import Deposits from './Deposits'
import { Register, Vendors, Audit, ExpenseSheet } from './Expenses'
import { Accounts, Dashboard, Reports } from './Reports'
import { NewTransaction, transactionKinds } from './NewTransaction'
import './quickbooks.css'

const links = [
  ['Dashboards','overview','dashboard'], ['Bank transactions','banking','bank'], ['Invoices','invoices','bill'], ['Bills','bills','bill'], ['Expenses','expenses','expense'], ['Vendors','vendors','vendors'],
  ['Bank deposits','deposits','bank'], ['Chart of accounts','accounts','ledger'], ['Reports',reportPath,'reports'],
] as const

function Search({store,go}:Page) {
  const [query,set] = useState('')
  const transactions:(Expense|Entry)[] = [...store.expenses,...store.entries]
  const bills = store.bills.filter(b=>findBill(b,query))
  const results = transactions.filter(e=>matches(e,query))
  const contractors = store.contractors.filter(c=>{
    const vendor = store.vendors.find(v=>v.id===c.id)!
    const term = query.trim().toLowerCase()
    return [vendor.name,vendor.email,...c.payments.flatMap(p=>[p.method,p.category,p.account,money(p.amount)])]
      .some(value=>value.toLowerCase().includes(term))
  })
  const cardCharges = store.cardCharges.filter(c=>{
    const term = query.trim().toLowerCase()
    return [c.id,c.merchant,c.category,c.bankMemo,money(c.amount)].some(v=>v.toLowerCase().includes(term))
  })
  return <div className="q-search" onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget)) set('')}}>
    <Icon name="search"/><input type="search" placeholder="Search transactions" aria-label="Search transactions"
      value={query} onChange={e=>set(e.target.value)} onKeyDown={e=>{
        if (e.key==='Escape') set('')
        if (e.key==='Enter' && query.trim() && !e.nativeEvent.isComposing) {
          const choices=e.currentTarget.parentElement!.querySelectorAll('button')
          if (choices.length===1) choices[0].click()
        }
      }}/>
    {query && <div className="q-pop">{bills.map(b=>
      <button key={b.id} onClick={()=>{set('');go('bills/'+b.id)}}>
        {b.reference ?? b.id} · {b.vendor} · {money(b.amount)} · {b.status}</button>)}
      {cardCharges.map(c=>
      <button key={c.id} onClick={()=>{set('');go('card-3821#'+c.id)}}>
        {c.id} · {c.merchant} · {money(c.amount)} · {c.category}</button>)}
      {results.map(e=>
      <button key={e.id} onClick={()=>{set('');go('payee' in e?'expenses/'+e.id:'deposits#'+e.id)}}>
        {e.reference} · {'payee' in e ? e.payee : e.id} · {money(e.amount)}</button>)}
      {contractors.map(c=><button key={c.id} onClick={()=>{set('');go('contractors#'+c.id)}}>
        {store.vendors.find(v=>v.id===c.id)!.name} · 1099 payments</button>)}
      {!bills.length && !cardCharges.length && !results.length && !contractors.length && <p>No transactions found</p>}</div>}
  </div>
}

function Settings({go,store,save}:Page) {
  const [show,setShow] = useState(false)
  const company = store.companyName || 'Pine & Trail'
  return <>
    <Menu label={<Glyph name="gear"/>} title="Settings" side="settings">
      <strong>YOUR COMPANY</strong>
      <button onClick={()=>setShow(true)}>Account and settings</button>
      <button onClick={()=>go('accounts')}>Chart of accounts</button>
      <button onClick={()=>go('audit')}>Audit history overview</button>
      {!readOnly && !store.companyName && <CardStageSelector store={store} save={save}/>}
    </Menu>
    {show && <div className="fin-site q-dialog"><Sheet title="Account and settings" close={()=>setShow(false)}>
      <dl><dt>Company</dt><dd>{company}</dd><dt>Plan</dt><dd>Cloud Ledger Plus</dd>
        <dt>Accounting method</dt><dd>Accrual</dd><dt>Currency</dt><dd>USD</dd></dl>
    </Sheet></div>}
  </>
}

export default function QuickBooks(props:AppProps) {
  const [route,setRoute] = useState(location.href)
  const [small,collapse] = useState(false)
  useEffect(()=>{
    function restore(){setRoute(location.href)}
    window.addEventListener('popstate',restore)
    return ()=>window.removeEventListener('popstate',restore)
  },[])
  const url = new URL(route)
  const [, , section, id, action, reference] = url.pathname.split('/')
  const path = section || 'expenses'
  const hash = url.hash.slice(1)
  const go:Go = target=>{
    const currentClient = new URLSearchParams(location.search).get('client')
    const [targetPath, targetHash] = target.split('#', 2)
    const next = '/quickbooks/' + targetPath
      + (currentClient ? '?client=' + encodeURIComponent(currentClient) : '')
      + (targetHash !== undefined ? '#' + targetHash : '')
    history.pushState({},'',next)
    setRoute(location.href)
    window.scrollTo(0,0)
  }
  const companyHeader = props.store.companyName || 'Pine & Trail Store'
  const owner = props.store.mailboxOwner || { name: 'Claire Lin', email: 'books@pineandtrail.example', initials: 'CL' }
  const isCustomClient = Boolean(props.store.companyName)
  const missingReceipts = props.store.expenses.filter(e=>!e.attachment).length
  const page = {...props,go}
  const creating = !readOnly && transactionKinds.get(hash)
  const bill = props.store.bills.find(b=>b.id===id)
  if (path==='bills' && bill) return <BillSheet {...page} key={bill.id} bill={bill} fromVendor={hash==='vendor'}/>
  const expense = props.store.expenses.find(e=>e.id===id)
  if (id && ((path==='bills' && !bill) || (path==='expenses' && !expense) ||
      (path==='vendors' && !props.store.vendors.some(v=>v.id===id)))) {
    return <p role="alert">Record not found. <button onClick={()=>go(path)}>Return to list</button></p>
  }
  if (path==='expenses' && expense && !action) return <ExpenseSheet {...page} key={expense.id} expense={expense}/>
  return <div className={'qbo'+(small?' mini':'')}>
    {creating && <NewTransaction key={hash} {...page} kind={creating}/>}
    <aside className="q-side">
      <div className="q-brand"><Brand id="quickbooks"/><span><small>Cloud Accounting</small>Ledger</span></div>
      {!readOnly && <NewMenu go={go} sidebar/>}
      <nav>{links.map(([label,target,icon])=><div key={label}>
        {label==='Bank transactions' && <small>Transactions</small>}
        {label==='Reports' && <small>Business overview</small>}
        <button title={label} aria-label={label} aria-current={target.split('/')[0]===(path==='contractors'?'vendors':path==='card-3821'?'expenses':path)?'page':undefined} onClick={()=>go(target)}>
          {icon==='bank'||icon==='ledger'?<Icon name={icon}/>:<Glyph name={icon}/>}<span>{label}</span>
        </button></div>)}</nav>
    </aside>
    <div className="q-work">
      <header className="q-head">
        <button aria-label="Toggle sidebar" onClick={()=>collapse(!small)}><Glyph name="menu"/></button>
        <b>{companyHeader}</b><small>Plus</small>
        <Search {...page}/>
        <Menu label={<Glyph name="bell"/>} title="Notifications"><strong>Notifications</strong>
          {isCustomClient
            ? <button onClick={()=>go('expenses')}>December close: {missingReceipts} expenses missing receipts</button>
            : <button onClick={()=>go(reportPath)}>November Profit and Loss is available</button>}
        </Menu>
        <Menu label="?" title="Help" style="q-help"><p>Open a bill and choose More to delete a duplicate. Choose View/Edit to open an expense. Find Audit Log under Settings or More, or select an amount in Reports to see its transactions.</p></Menu>
        <Settings {...page}/>
        <Menu label={owner.initials} title={owner.name} style="q-user"><strong>{owner.name}</strong><p>{owner.email}</p></Menu>
      </header>
      {path==='deposits' ? <Deposits key={hash} {...props} selectedId={hash}/> :
        <main className="q-ui" key={path==='contractors'||path==='card-3821'?path:path+id+action+hash}>
          {path==='invoices' ? <Invoices {...props}/> :
           path==='banking' && id==='stripe' && action==='match' ? <Match {...props} reference={reference}/> :
           path==='banking' ? <Banking {...page} id={id} upload={action==='upload'}/> :
           path==='overview' ? <Dashboard {...page}/> :
           path==='accounts' ? <Accounts {...page} register={hash===operating.slice(-4)}/> :
           path==='reports' ? <Reports {...page} detail={id==='profit-loss-detail'} hash={hash}/> :
           path==='audit'||action==='audit' ? <Audit {...page} expense={expense} journal={hash==='journal'}/> :
           <>
             <nav className="q-tabs">{['Bills','Expenses','Vendors'].map(label=><button key={label}
               aria-current={path===label.toLowerCase()?'page':undefined} onClick={()=>go(label.toLowerCase())}>{label}</button>)}
               {!isCustomClient && <>
                 <button aria-current={path==='contractors'?'page':undefined} onClick={()=>go('contractors')}>1099 Contractors (Tax Year 2026)</button>
                 <button aria-current={path==='card-3821'?'page':undefined} onClick={()=>go('card-3821')}>Business Card ••3821</button>
               </>}
             </nav>
             {path==='contractors' ? <Contractors {...page} selected={hash}/> :
              path==='card-3821' ? <Card3821 key={props.store.cardStage} {...page} selected={hash}/> :
              path==='bills' ? <Bills {...page} filter={creating?'':hash}/> : path==='vendors' ? <Vendors {...page} id={id}/> : <Register {...page} filter={creating?'':hash}/>}
           </>}
        </main>}
    </div>
  </div>
}
