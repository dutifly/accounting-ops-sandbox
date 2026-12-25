import { useState, type ReactNode } from 'react'
import { asOf, type XeroDocument } from '../../business/xeroDocuments.mjs'
import { stripeSettlement } from '../../business/stripe.mjs'
import type { Store, XeroDemo } from '../../contract'
import { Glyph, Menu, Modal } from './Controls'
import { accountPath, invoicePath, path, xeroQuery } from './common'
import './homepage.css'
import './widgets.css'
import './sales-overview.css'

const invoices=(hash='')=>path('invoices')+xeroQuery(hash)
const money=(cents:number)=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const total=(rows:XeroDocument[])=>rows.reduce((sum,row)=>sum+row.due,0)
const late=(r:XeroDocument)=>r.deadline<asOf
const today=new Date(asOf+'T00:00:00Z')
const sunday=today.getTime()-today.getUTCDay()*86400000

function StatusStrip({rows}:{rows:{label:string,href:string,count:number,amount:number}[]}) {
  return <div className="xs-status">{rows.map(row=>
    <a key={row.href} href={row.href}>{row.label} ({row.count})<strong>{money(row.amount)}</strong></a>)}
  </div>
}

// Bucket by due month, including the two preceding months and one future month.
function Receivables({pending}:{pending:XeroDocument[]}) {
  const [details,setDetails]=useState<number>()
  const months=[-2,-1,0,1].map(offset=>new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth()+offset,1)))
  const buckets=['Older',...months.map(month=>month.toLocaleString('en-US',{month:'short',timeZone:'UTC'})),'Future']
    .map(label=>({label,rows:[] as XeroDocument[]}))
  for (const row of pending) {
    const deadline=new Date(row.deadline)
    const offset=(deadline.getUTCFullYear()-today.getUTCFullYear())*12+deadline.getUTCMonth()-today.getUTCMonth()
    buckets[Math.min(5,Math.max(0,offset+3))].rows.push(row)
  }
  const peak=Math.max(...buckets.map(b=>total(b.rows)))
  const step=Math.max(1,Math.ceil(peak/500000))*100000
  const amount=(week:number)=>total(pending.filter(row=>Math.floor((Date.parse(row.deadline)-sunday)/604800000)===week))
  const close=()=>setDetails(undefined)
  return <>
    <header className="xw-heading"><h2>Money coming in</h2>
      <button className="xs-info" aria-label="Money coming in information tooltip" onClick={()=>setDetails(-1)}>i</button>
    </header>
    <div className="xw-totals">
      <div><strong>{money(amount(0))}</strong><a href={invoices('this-week')}>Due this week</a></div>
      <div><strong>{money(amount(1))}</strong><a href={invoices('next-week')}>Due next week</a></div>
    </div>
    <div className="xs-chart" role="group" aria-label="Outstanding invoices by due month">
      {[5,4,3,2,1,0].map(n=><div key={n} className="xs-rule"><span>{n?n*step/100000+'k':'0'}</span></div>)}
      <div className="xw-series">{buckets.map(({label,rows},i)=>{
        const overdue=total(rows.filter(late))
        const due=total(rows)-overdue
        const text=label+' · Overdue '+money(overdue)+' · Due '+money(due)
        return <button key={label} className="xw-group" title={text} aria-label={text} onClick={()=>setDetails(i)}>
          {overdue>0 && <span className="xw-bar xs-overdue" style={{height:overdue/(5*step)*100+'%'}}/>}
          {due>0 && <span className="xw-bar" style={{height:due/(5*step)*100+'%'}}/>}
          <span className="xw-axis">{label}</span>
        </button>
      })}</div>
    </div>
    <footer className="xw-actions"><a href={invoices()}>View all invoices</a></footer>
    {details!==undefined && <Modal title={details<0?'Money coming in':buckets[details].label} close={close}>
      <section>{details<0 ? 'Unpaid invoices are grouped by due month. Dark bars show overdue amounts. Light blue shows amounts still within terms.' :
        buckets[details].rows.length ? buckets[details].rows.map(row=>
          <p key={row.id} className="xr-row"><a href={invoicePath(row.id)}>{row.id} · {row.contact}</a>{money(row.due)}</p>) :
          'No outstanding invoices in this period.'}</section>
    </Modal>}
  </>
}

function Customers({pending}:{pending:XeroDocument[]}) {
  const [sort,setSort]=useState<'due'|'overdue'>('due')
  const contacts=new Map<string,{contact:string,due:number,overdue:number}>()
  for (const row of pending) {
    const entry=contacts.get(row.contact) ?? {contact:row.contact,due:0,overdue:0}
    entry.due+=row.due
    if (late(row)) entry.overdue+=row.due
    contacts.set(row.contact,entry)
  }
  const sorted=[...contacts.values()].sort((a,b)=>b[sort]-a[sort] || b.due-a.due)
  const colors=['#e3a0f6','#90b6ff','#b4edff','#eea6ac']
  return <>
    <header className="xw-heading"><h2>Customers owing the most</h2></header>
    <div className="xw-scroll xs-customers"><table aria-label="Customers owing the most">
      <thead><tr><th>Customer</th>{(['due','overdue'] as const).map(key=>
        <th key={key} aria-sort={sort===key?'descending':'none'}><button disabled={sort===key} onClick={()=>setSort(key)}>
          {key==='due'?'Due':'Overdue'}{sort===key && <span aria-hidden="true"> ↓</span>}
        </button></th>)}</tr></thead>
      <tbody>{sorted.map(({contact,due,overdue},i)=>
        <tr key={contact}><td><a href={invoices('customer='+encodeURIComponent(contact))} title={contact}>
          <span aria-hidden="true" style={{background:colors[i===5?3:i%3]}}>{contact.match(/\b\w/g)?.slice(0,3).join('')}</span>
          <span>{contact}</span>
        </a></td><td>{money(due)}</td><td className={overdue?'xw-red':''}>{money(overdue)}</td></tr>)}
      </tbody>
    </table></div>
    <footer className="xw-actions"><a href={path('statements')}>View all statements</a></footer>
  </>
}

function BillableExpenses({bills}:{bills:XeroDocument[]}) {
  return <>
    <header className="xw-heading"><h2>Billable expenses</h2></header>
    <div className="xw-scroll"><table>
      <thead><tr><th>Customer and project</th><th>Bill</th><th>Amount</th></tr></thead>
      <tbody>{bills.map(row=><tr key={row.id}>
        <td>{row.billableTo}<br/>{row.project}</td>
        <td><a href={path('bills')+xeroQuery(row.id)}>{row.ref || row.id}</a></td>
        <td>{money(row.paid+row.due)}</td>
      </tr>)}</tbody>
    </table></div>
    <footer className="xw-actions"><a href={path('bills')}>View all bills</a></footer>
  </>
}

export default function SalesOverview({demo,pine}:{demo:XeroDemo,pine?:Store}) {
  const settlement=pine && stripeSettlement(pine)
  const expenses=demo.bills.filter(row=>row.billableTo)
  const [search,setSearch]=useState(false)
  const pending=demo.invoices.filter(row=>row.status==='awaiting')
  const overdue=pending.filter(late)
  const invoiceStatuses=[['draft','Draft'],['approval','Awaiting approval'],['awaiting','Awaiting payment'],['overdue','Overdue']]
  const quoteStatuses=['Draft','Sent','Accepted','Expired']
  const cards:Record<string,ReactNode>={
    quick:<><header className="xw-heading"><h2>Quick links</h2></header>
      <a className="xs-link" href={invoices('new')}>Create invoice</a>
      <a className="xs-link" href={invoices('repeating-new')}>Create repeating invoice</a></>,
    money:<Receivables pending={pending}/>,
    customers:<Customers pending={pending}/>,
    expenses:expenses.length>0 && <BillableExpenses bills={expenses}/>,
    online:settlement && <>
      <header className="xw-heading"><h2>Online payments</h2></header>
      <div className="xs-provider">Payments · {settlement.payout.destination}</div>
      <div className="xs-stat">Payout {settlement.payout.id}<strong>{money(settlement.payout.amount)}</strong></div>
      <div className="xs-stat">{settlement.payout.date}<span>{settlement.bank.status}</span></div>
      <footer className="xw-actions"><a href={accountPath('stripe','reconcile')}>Review payout</a></footer>
    </>,
    follow:<>
      <header className="xw-heading"><h2>Payment follow-ups</h2></header>
      <div className="xw-totals">
        <div><strong>{money(total(overdue))}</strong>Overdue</div>
        <div><strong>{money(total(pending)-total(overdue))}</strong>Not yet due</div>
      </div>
      <div className="xs-stat">Overdue invoices<span>{overdue.length}</span></div>
      <div className="xs-stat">Customers overdue<span>{new Set(overdue.map(row=>row.contact)).size}</span></div>
      <footer className="xw-actions"><a href={invoices('overdue')}>Review overdue invoices</a></footer>
    </>
  }
  return <div className="xh xs">
    <header className="xs-top xr-row">
      <h1>Sales overview</h1>
      <div className="xr-actions">
        <button className="xh-button" aria-label="Open search bar" aria-expanded={search} onClick={()=>setSearch(!search)}><Glyph icon="search"/>Search</button>
        <Menu className="xs-create" label="Create"><a href={invoices('new')}>Invoice</a><a href={invoices('repeating-new')}>Repeating invoice</a></Menu>
      </div>
      {search && <form onSubmit={e=>{
        e.preventDefault()
        const term=String(new FormData(e.currentTarget).get('term')).trim()
        location.assign(invoices(term?'search='+encodeURIComponent(term):''))
      }}>
        <input autoFocus type="search" aria-label="Search invoices" name="term" placeholder="Search invoices"/>
        <button className="xh-button xh-blue">Search</button>
      </form>}
    </header>
    <main className="xh-shell">
      <div className="xs-heading">
        <h2>Invoices and payments</h2>
        <nav><a href={invoices()}>Invoices</a><a href={invoices('repeating')}>Repeating invoices</a><a href={path('statements')}>Statements</a></nav>
      </div>
      <StatusStrip rows={invoiceStatuses.map(([status,label])=>{
        const rows=status==='overdue'?pending.filter(late):demo.invoices.filter(row=>row.status===status)
        return {label,href:invoices(status),count:rows.length,amount:total(rows)}
      })}/>
      <div className="xh-grid">{Object.keys(cards).filter(key=>cards[key]).map(key=>
        <article key={key} className={'xhome-card xs-'+key+(['quick','online','follow'].includes(key)?' xh-small':'')}>
          <div className="xw">{cards[key]}</div>
        </article>)}</div>
      <div className="xs-heading"><h2>Quotes</h2><a href={path('quotes')}>View all</a></div>
      <StatusStrip rows={quoteStatuses.map(label=>{
        const status=label.toLowerCase()
        const rows=demo.quotes.filter(row=>row.status===status)
        return {label,href:path('quotes')+xeroQuery(status),count:rows.length,amount:rows.reduce((sum,row)=>sum+row.total,0)}
      })}/>
    </main>
  </div>
}
