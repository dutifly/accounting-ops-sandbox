import { Fragment, useState } from 'react'
import { asOf, type XeroDocument } from '../../business/xeroDocuments.mjs'
import type { XeroDemo } from '../../contract'
import { day, money } from '../finance/shared'
import { accountPath, invoicePath, organizationName, path, xeroQuery } from './common'
import './reports.css'

const titles:Record<string,string>={
  'all-reports':'All reports',
  'account-transactions':'Account Transactions',
  'business-snapshot':'Business snapshot',
  'cash-flow':'Short-term cash flow',
  'receivables-aging':'Accounts Receivable Aging Summary',
  'payables-aging':'Accounts Payable Aging Summary',
}
const linkTo=(doc:XeroDocument,receivable:boolean)=>receivable?invoicePath(doc.id):path('bills')+xeroQuery(doc.id)
const outstanding=(docs:XeroDocument[])=>docs.filter(doc=>doc.status==='awaiting')
const dueTotal=(docs:XeroDocument[])=>docs.reduce((sum,doc)=>sum+doc.due,0)
const daysFromToday=(date:string)=>(Date.parse(date)-Date.parse(asOf))/86400000

function AllReports() {
  const [search,setSearch]=useState('')
  const sections=[
    {name:'Favorite reports',items:[
      ['account-transactions',titles['account-transactions']],
      ['payables-aging',titles['payables-aging']],
      ['receivables-aging',titles['receivables-aging']],
      ['reports','Income Statement (Profit and Loss)','income-statement'],
    ]},
    {name:'Financial performance',items:[
      ['business-snapshot',titles['business-snapshot']],['cash-flow',titles['cash-flow']],
    ]},
    {name:'Banking',items:[
      ['reports','Bank reconciliation summary'],['reports','Bank Summary','bank-summary'],['business','Cash summary'],
    ]}
  ].map(section=>({...section,items:section.items.filter(([,title])=>title.toLowerCase().includes(search.trim().toLowerCase()))}))
  return <>
    <div className="xrp-tools">
      <input type="search" aria-label="Search reports" placeholder="Search reports" value={search} onChange={e=>setSearch(e.target.value)}/>
    </div>
    <div className="xrp-catalog">
      {sections.map(({name,items})=>items.length>0 && <section className="xrp-panel" key={name}>
        <h2>{name}</h2>
        {items.map(([slug,title,view=''])=>
          <a key={title} href={path(slug)+xeroQuery(view)}>{title}</a>)}
      </section>)}
    </div>
    {sections.every(section=>!section.items.length) && <p role="status">No matching reports</p>}
  </>
}

function Transactions({demo}:{demo:XeroDemo}) {
  const [account,setAccount]=useState('')
  const [query,setQuery]=useState('')
  const [start,setStart]=useState('')
  const [end,setEnd]=useState(asOf)
  function documents(docs:XeroDocument[],receivable:boolean) {
    return docs.filter(doc=>doc.status==='paid' || doc.status==='awaiting').map(doc=>({
      account:receivable?'Accounts Receivable':'Accounts Payable',date:doc.date,contact:doc.contact,
      source:receivable?'Invoice':'Bill',reference:receivable?doc.id:doc.ref || doc.id,
      href:linkTo(doc,receivable),amount:(doc.paid+doc.due)*(receivable?1:-1)
    }))
  }
  const banking=demo.accounts.flatMap(bank=>{
    const imported=demo.statements.find(batch=>batch.accountId===bank.id)?.lines ?? []
    return [...bank.synced,...imported].flatMap(line=>line.coding?[{
      account:bank.name,date:line.date,contact:line.coding.who,source:line.amount>0?'Receive Money':'Spend Money',
      reference:line.reference,amount:line.amount,
      href:accountPath(bank.id,'transactions')+xeroQuery((bank.synced.includes(line)?'feed:':'')+encodeURIComponent(line.reference))
    }]:[])
  })
  const entries=[...documents(demo.invoices,true),...documents(demo.bills,false),...banking]
  const rows=entries.filter(row=>(!account || row.account===account) && (!start || row.date>=start) && (!end || row.date<=end) &&
    [row.contact,row.reference,row.source].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>b.date.localeCompare(a.date))
  const debit=rows.reduce((n,row)=>n+Math.max(0,row.amount),0)
  const credit=rows.reduce((n,row)=>n-Math.min(0,row.amount),0)
  return <>
    <div className="xrp-tools">
      <label>Accounts<select value={account} onChange={e=>setAccount(e.target.value)}>
        <option value="">All accounts</option>
        {['Accounts Receivable','Accounts Payable',...demo.accounts.map(bank=>bank.name)].map(name=><option key={name}>{name}</option>)}
      </select></label>
      <label>From<input type="date" value={start} max={end} onChange={e=>setStart(e.target.value)}/></label>
      <label>To<input type="date" value={end} min={start} max={asOf} onChange={e=>setEnd(e.target.value)}/></label>
      <label>Search<input type="search" placeholder="Contact or reference" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    </div>
    <section className="xrp-panel">
      <h2>{organizationName()}</h2>
      <p>Invoices, bills and reconciled bank transactions · USD</p>
      <div className="xr-table"><table>
        <thead><tr><th>Date</th><th>Account</th><th>Source</th><th>Contact</th><th>Reference</th><th>Debit</th><th>Credit</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.href}>
          <td>{day(row.date)}</td><td>{row.account}</td><td>{row.source}</td><td>{row.contact}</td>
          <td><a href={row.href}>{row.reference}</a></td>
          <td>{row.amount>0?money(row.amount):'–'}</td><td>{row.amount<0?money(-row.amount):'–'}</td>
        </tr>)}</tbody>
        <tfoot><tr><th colSpan={5}>{rows.length?'Total':'No matching transactions'}</th><th>{money(debit)}</th><th>{money(credit)}</th></tr></tfoot>
      </table></div>
    </section>
  </>
}

function Aging({docs,receivable}:{docs:XeroDocument[],receivable:boolean}) {
  const [basis,setBasis]=useState('deadline')
  const [detail,setDetail]=useState('')
  const byContact=new Map<string,XeroDocument[]>()
  const pending=outstanding(docs)
  for (const doc of pending) {
    const group=byContact.get(doc.contact) ?? []
    group.push(doc)
    byContact.set(doc.contact,group)
  }
  function totals(group:XeroDocument[]) {
    const values=[0,0,0,0,0]
    for (const doc of group) {
      const age=-daysFromToday(basis==='deadline'?doc.deadline:doc.date)
      values[age<=0?0:Math.min(4,Math.ceil(age/30))]+=doc.due
    }
    return [...values,dueTotal(group)].map((value,index)=><td key={index}>{value?money(value):'–'}</td>)
  }
  return <>
    <div className="xrp-tools">
      <label>Age by<select value={basis} onChange={e=>setBasis(e.target.value)}>
        <option value="deadline">Due date</option><option value="date">Issue date</option>
      </select></label>
      <a href={path(receivable?'invoices':'bills')+xeroQuery('awaiting')}>View outstanding {receivable?'invoices':'bills'}</a>
    </div>
    <section className="xrp-panel">
      <h2>{organizationName()}</h2><p>As at {day(asOf)} · USD</p>
      <div className="xr-table"><table className="xrp-aging">
        <thead><tr><th>Contact</th><th>Current</th><th>1–30 days</th><th>31–60 days</th><th>61–90 days</th><th>Over 90 days</th><th>Total</th></tr></thead>
        <tbody>{Array.from(byContact).sort(([a],[b])=>a.localeCompare(b)).map(([contact,group])=>
          <Fragment key={contact}>
            <tr><td><button onClick={()=>setDetail(detail===contact?'':contact)} aria-expanded={detail===contact}>{contact}</button></td>{totals(group)}</tr>
            {detail===contact && group.map(doc=><tr className="xrp-line" key={doc.id}>
              <td><a href={linkTo(doc,receivable)}>{doc.ref && !receivable?doc.ref:doc.id} · Due {day(doc.deadline)}</a></td>{totals([doc])}
            </tr>)}
          </Fragment>)}</tbody>
        <tfoot><tr><th>Total</th>{totals(pending)}</tr></tfoot>
      </table></div>
    </section>
  </>
}

function Snapshot({demo}:{demo:XeroDemo}) {
  const {income,expenses,cashFlow}=demo.overview
  const max=Math.max(...cashFlow.flatMap(row=>[row.inflow,row.outflow]),1)
  return <div className="xrp-grid">
    <section className="xrp-panel">
      <h2><a href={path('reports')+xeroQuery('income-statement')}>Net profit or loss</a></h2>
      <p>Year to date</p><strong>{money(income-expenses)}</strong>
      <div className="xrp-pair"><span>Income<b>{money(income)}</b></span><span>Expenses<b>{money(expenses)}</b></span></div>
    </section>
    <section className="xrp-panel">
      <h2><a href={path('reports')+xeroQuery('bank-summary')}>Cash in and out</a></h2>
      <div className="xrp-bars">{cashFlow.map(({label,inflow,outflow})=>
        <div key={label} title={label+' · Cash in '+money(inflow)+' · Cash out '+money(outflow)}>
          <i style={{height:inflow/max*100+'%'}}/><i style={{height:outflow/max*100+'%'}}/><span>{label}</span>
        </div>)}</div>
      <div className="xrp-key">Cash in <span>Cash out</span></div>
    </section>
    {[true,false].map(receivable=>{
      const docs=outstanding(receivable?demo.invoices:demo.bills)
      return <section key={String(receivable)} className="xrp-panel">
        <h2><a href={path(receivable?'receivables-aging':'payables-aging')}>{receivable?'Invoices owed to you':'Bills to pay'}</a></h2>
        <p>{docs.length} awaiting payment</p><strong>{money(dueTotal(docs))}</strong>
        <p>{money(dueTotal(docs.filter(doc=>doc.deadline<asOf)))} overdue</p>
      </section>
    })}
  </div>
}

function CashFlow({demo}:{demo:XeroDemo}) {
  const [days,setDays]=useState(30)
  const balance=demo.accounts.reduce((n,account)=>n+(demo.statements.find(b=>b.accountId===account.id)?.closing ?? account.closing),0)
  const scheduled=outstanding([...demo.invoices,...demo.bills]).filter(doc=>{
    const delta=daysFromToday(doc.deadline)
    return delta>=0 && delta<days
  }).sort((a,b)=>a.deadline.localeCompare(b.deadline))
  let closing=balance
  const rows=scheduled.map(doc=>{
    const amount=demo.invoices.includes(doc)?doc.due:-doc.due
    closing+=amount
    return {doc,amount,balance:closing}
  })
  return <>
    <div className="xrp-tools">
      <label>Projection period<select value={days} onChange={e=>setDays(Number(e.target.value))}>
        {[7,30,60,90].map(n=><option key={n} value={n}>Next {n} days</option>)}
      </select></label>
      <a href={path()}>Bank accounts</a>
    </div>
    <section className="xrp-panel">
      <div className="xrp-pair"><span>Statement balance<b>{money(balance)}</b></span><span>Projected balance<b>{money(closing)}</b></span></div>
      <p>Based on invoice and bill due dates from {day(asOf)}. Overdue amounts are excluded.</p>
      <div className="xr-table"><table>
        <thead><tr><th>Due date</th><th>Contact</th><th>Reference</th><th>Cash in</th><th>Cash out</th><th>Balance</th></tr></thead>
        <tbody>{rows.map(({doc,amount,balance})=><tr key={doc.id}>
          <td>{day(doc.deadline)}</td><td>{doc.contact}</td><td><a href={linkTo(doc,demo.invoices.includes(doc))}>{doc.ref || doc.id}</a></td>
          <td>{amount>0?money(amount):'–'}</td><td>{amount<0?money(-amount):'–'}</td><td>{money(balance)}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </>
}

export default function Reports({page,demo}:{page:string,demo:XeroDemo}) {
  return <div className="xrp">
    <header>
      {page!=='all-reports' && <a href={path('all-reports')}>All reports ›</a>}
      <h1>{titles[page]}</h1>
    </header>
    <main>
      {page==='all-reports' && <AllReports/>}
      {page==='account-transactions' && <Transactions demo={demo}/>}
      {page==='receivables-aging' && <Aging docs={demo.invoices} receivable/>}
      {page==='payables-aging' && <Aging docs={demo.bills} receivable={false}/>}
      {page==='business-snapshot' && <Snapshot demo={demo}/>}
      {page==='cash-flow' && <CashFlow demo={demo}/>}
    </main>
  </div>
}
