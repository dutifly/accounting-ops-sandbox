import { useRef, useState, type ReactNode } from 'react'
import type { AppProps, XeroDemo } from '../../contract'
import { asOf, isPayroll, type XeroDocument } from '../../business/xeroDocuments.mjs'
import { periods, matchesPeriod } from './documentFilters'
import { cashTotals, type XeroOverview } from '../../business/xeroOverview.mjs'
import { demoNumbers } from './demo'
import { Glyph, Menu, Modal, type Bank } from './Controls'
import { accountPath, invoicePath, path, readOnly, remaining, xeroQuery } from './common'
import './widgets.css'

const money = (cents:number) => (cents/100).toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2})
const route = (page:string, anchor='') => path(page)+xeroQuery(anchor)

function Heading({title,period,href,action,children}:{
  title:string,period?:string,href?:string,action?:ReactNode,children:ReactNode
}) {
  return <header className="xw-heading">
    <h2>{href ? <a href={href}>{title}</a> : title}{period && <span> · {period}</span>}</h2>
    {action}
    <Menu label={<Glyph icon="dots"/>} title="More options" className="xr-kebab">{children}</Menu>
  </header>
}

function Metric({amount,children}:{amount:number,children:ReactNode}) {
  return <div><strong>{money(amount)}</strong>{children}</div>
}

function Footer({children}:{children:ReactNode}) {
  return <footer className="xw-actions">{children}</footer>
}

type Bar = { label:string, values:number[], href?:string }

function Chart({name,labels,limit,bars,stacked=false}:{
  name:string, labels:string[],limit:number,bars:Bar[],stacked?:boolean
}) {
  const [hidden,setHidden] = useState<string[]>([])
  const [selected,setSelected] = useState<Bar>()
  const peak=Math.max(...bars.map(bar=>stacked?bar.values.reduce((sum,n)=>sum+n,0):Math.max(...bar.values)))
  limit=Math.max(limit,Math.ceil(peak/200000)*200000)
  const legend = labels.length>1 && !stacked
  return <section className="xw-chart" aria-label={name}>
    <div className="xw-plot">
      {[limit,limit/2,0].map(value=><div className="xw-grid" key={value}>
        <span>{value ? value/100000+'k' : '0'}</span>
      </div>)}
      <div className="xw-series">
        {bars.map(bar=>{
          const text = [bar.label,...bar.values.map((v,i)=>labels[i]+' '+money(v))].join(' · ')
          const contents = <>
            {bar.values.map((v,i)=>v>0 && !hidden.includes(labels[i]) &&
              <span key={i} className={'xw-bar xw-bar-'+i} style={{height:v/limit*100+'%'}}/>)}
            <span className="xw-axis">{bar.label}{labels.length===1 && <span> {Math.round(bar.values[0]/100).toLocaleString('en-US')}</span>}</span>
          </>
          return bar.href ?
            <a key={bar.label} href={bar.href} className="xw-group" aria-label={text} title={text}>{contents}</a> :
            <button key={bar.label} className="xw-group" aria-label={text} title={text} onClick={()=>setSelected(bar)}>{contents}</button>
        })}
      </div>
    </div>
    {legend && <div className="xw-key">
      {labels.map(label=><button key={label} aria-pressed={!hidden.includes(label)}
        onClick={()=>setHidden(hidden.includes(label)?hidden.filter(h=>h!==label):[...hidden,label])}>{label}</button>)}
    </div>}
    {selected && <Modal title={selected.label} close={()=>setSelected(undefined)}>
      <section>{selected.values.map((v,i)=><p className="xr-row" key={i}>{labels[i]}<strong>{money(v)}</strong></p>)}</section>
    </Modal>}
  </section>
}

const awaiting = (rows:XeroDocument[]) => rows.filter(r=>r.status==='awaiting' && !isPayroll(r))
const overdueRows = (rows:XeroDocument[]) => awaiting(rows).filter(r=>r.deadline<asOf)
const counted=(count:number,label:string)=>count+' '+label+(count===1?'':'s')
const totalDue = (rows:XeroDocument[]) => rows.reduce((sum,r)=>sum+r.due,0)

function Outstanding({invoices,editing,rows}:{invoices:boolean,editing:boolean,rows:XeroDocument[]}) {
  const list = invoices?'invoices':'bills'
  const to = (filter='')=>route(list,filter)
  const pending = awaiting(rows)
  const drafts = rows.filter(r=>r.status==='draft')
  const approval = rows.filter(r=>r.status==='approval')
  const late = overdueRows(rows)
  const due = totalDue(pending)
  const overdue = totalDue(late)
  const title = invoices?'Invoices owed to you':'Bills to pay'
  const bars = periods.map(period=>{
    const bucket = pending.filter(row=>matchesPeriod(row,period))
    const pastDue = totalDue(overdueRows(bucket))
    return {label:period.label,values:[pastDue,totalDue(bucket)-pastDue],href:to('period-'+period.key)}
  })
  return <>
    <Heading title={title} href={to()}>
      <a href={to()}>View all {list}</a>
      <a href={to('new')}>{invoices?'New invoice':'New bill'}</a>
      <a href={to('overdue')}>View overdue {list}</a>
    </Heading>
    <div className="xw-totals">
      <Metric amount={due}><a href={to(invoices?'awaiting':'non-payroll')}>{pending.length} awaiting payment</a></Metric>
      <Metric amount={overdue}><a className="xw-red" href={to('overdue')}>{late.length} of {pending.length} overdue</a></Metric>
    </div>
    <Chart name={'Chart showing '+title.toLowerCase()} labels={['Overdue','Upcoming']} bars={bars} limit={invoices?1000000:600000} stacked/>
    <div className="xw-status">
      <div><a href={to('draft')}>{counted(drafts.length,'draft')}</a>{money(totalDue(drafts))}</div>
      <div><a href={to('approval')}>{approval.length} awaiting approval</a>{money(totalDue(approval))}</div>
    </div>
    {!editing && <Footer>{invoices ? <>
      <a href={to('new')}>New invoice</a><a href={to()}>View all invoices</a>
    </> : <>
      <Menu label="Add bills" align="left">
        <a href={to('new')}>New bill</a><a href={to()}>View all bills</a>
      </Menu>
      <Menu label="View bills" align="left">
        <a href={to('awaiting')}>Awaiting payment</a><a href={to('overdue')}>Overdue</a>
      </Menu>
    </>}</Footer>}
  </>
}

type HomeData = {demo:XeroDemo,save:AppProps['save']}

function Tasks({bank,demo,save}:HomeData & {bank:Bank}) {
  const {account,batch}=bank
  const due=remaining(batch)
  const missing=account.disconnected && !batch
  const {tasks}=demo
  const [busy,setBusy]=useState(false)
  const [name,setName]=useState('')
  const [error,setError]=useState('')
  const input=useRef<HTMLInputElement>(null)
  async function update(next:string[]) {
    if (readOnly || busy) return
    setBusy(true)
    setError('')
    try {
      await save({type:'xero.demo',action:{type:'home.tasks',tasks:next,previous:tasks}})
      if (next.length>tasks.length) setName('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this task.')
    } finally {setBusy(false)}
  }
  return <>
    <Heading title="Tasks" action={<button onClick={()=>input.current?.focus()} disabled={busy || readOnly}>New task</button>}>
      <button onClick={()=>input.current?.focus()} disabled={busy || readOnly}>New task</button>
      <a href={path()}>View bank accounts</a>
      <a href={route('invoices','overdue')}>View overdue invoices</a>
      <a href={route('bills','overdue')}>View overdue bills</a>
    </Heading>
    <form onSubmit={event=>{event.preventDefault();if(name.trim())update([...tasks,name.trim()])}}>
      <input ref={input} type="text" placeholder="Write a task name" aria-label="Write a task name"
        value={name} maxLength={150} disabled={busy || readOnly} onChange={e=>setName(e.target.value)}/>
      <button aria-label="Add task" disabled={busy || !name.trim() || readOnly}><Glyph icon="plus"/></button>
    </form>
    {error && <p role="alert">{error}</p>}
    <div className="xw-tasklist">
      {tasks.length>0 && <details open><summary>My tasks</summary>
        {tasks.map((task,i)=><label key={i}><input type="checkbox" checked={false} disabled={busy || readOnly}
          onChange={()=>update(tasks.filter((_,n)=>n!==i))}/>{task}</label>)}
      </details>}
      <details open><summary>Banking</summary>
        <a href={accountPath(account.id,missing?'import':'reconcile')}>
          {missing?'Import bank statement':due?'Reconcile '+due+(due===1?' item':' items'):'Review reconciled'}
          <small>{account.name} · {demoNumbers[account.id] ?? '••'+account.last4}</small>
        </a>
      </details>
      <details open><summary>Sales</summary>
        <a className="xw-alert" href={route('invoices','overdue')}>{counted(overdueRows(demo.invoices).length,'overdue invoice')}<span><Glyph icon="sparkle"/> Review</span></a>
      </details>
      <details open><summary>Purchases</summary>
        <a className="xw-alert" href={route('bills','overdue')}>Review {counted(overdueRows(demo.bills).length,'overdue bill')}</a>
      </details>
    </div>
  </>
}

function Payments({editing,invoices}:{editing:boolean,invoices:XeroDocument[]}) {
  const [ascending,setAscending]=useState(false)
  const payments=invoices.filter((r):r is XeroDocument & {received:string}=>!!r.received)
    .sort((a,b)=>b.received.localeCompare(a.received) || a.id.localeCompare(b.id))
  const day=new Intl.DateTimeFormat('en-US',{month:'short',day:'2-digit',timeZone:'UTC'})
  const paid=route('invoices','paid')
  return <>
    <Heading title="Recent invoice payments" href={paid}>
      <a href={paid}>View paid invoices</a><a href={path('invoices')}>View all invoices</a>
    </Heading>
    <div className="xw-scroll"><table>
      <thead><tr><th>Invoice #</th><th>Contact</th><th aria-sort={ascending?'ascending':'descending'}>
        <button onClick={()=>setAscending(!ascending)}>Date received {ascending?'↑':'↓'}</button></th><th>Amount</th></tr></thead>
      <tbody>{(ascending?payments.reverse():payments).map(({id,contact,received,paid})=>
        <tr key={id}><td><a href={invoicePath(id)}>{id}</a></td><td>{contact}</td>
          <td>{day.format(new Date(received))}</td><td>{money(paid)}</td></tr>)}</tbody>
    </table></div>
    {!editing && <Footer><a href={paid}>View paid invoices</a></Footer>}
  </>
}

function Performance({cash,editing,overview}:{cash:boolean,editing:boolean,overview:XeroOverview}) {
  const title=cash?'Cash in and out':'Net profit or loss'
  const report=cash?'Bank Summary':'Income Statement'
  const href=route('reports',cash?'bank-summary':'income-statement')
  const {income,expenses,profitChangePercent}=overview
  const {inflow,outflow}=cashTotals(overview)
  const bars=cash ? overview.cashFlow.map(({label,inflow,outflow})=>({label,values:[inflow,outflow]})) :
    [{label:'Income',values:[income]}, {label:'Expenses',values:[expenses]}]
  return <>
    <Heading title={title} period={cash?'Last 6 months':'Year to date'} href={href}>
      <a href={href}>Go to {report} report</a><a href={path('all-reports')}>All reports</a>
    </Heading>
    {cash ? <div className="xw-totals"><Metric amount={inflow}>Cash in</Metric>
      <Metric amount={-outflow}>Cash out</Metric><Metric amount={inflow-outflow}>Difference</Metric></div> :
      <div className="xw-totals"><Metric amount={income-expenses}>Jan 1 – Dec 14, 2026</Metric>
        {profitChangePercent!==0 && <span className="xw-red">Down {Math.abs(profitChangePercent)}% from Jan 1 – Dec 14, 2025 ↓</span>}</div>}
    <Chart name={title} labels={cash?['Cash in','Cash out']:['Year to date']} limit={cash?3000000:5000000} bars={bars}/>
    {!editing && <Footer><a href={href}>Go to {report} report</a></Footer>}
  </>
}

function Watchlist({editing,watchlist}:{editing:boolean,watchlist:XeroOverview['watchlist']}) {
  const [ascending,setAscending]=useState(true)
  const [account,setAccount]=useState<typeof watchlist[number]>()
  return <>
    <Heading title="Chart of accounts watchlist" href={path('chart-of-accounts')}>
      <a href={path('chart-of-accounts')}>Go to full chart of accounts</a>
      <button onClick={()=>setAscending(!ascending)}>Sort by code {ascending?'descending':'ascending'}</button>
    </Heading>
    <div className="xw-scroll"><table>
      <thead><tr><th aria-sort={ascending?'ascending':'descending'}><button onClick={()=>setAscending(!ascending)}>Code {ascending?'↑':'↓'}</button>
        </th><th>Account</th><th>This month</th><th>YTD</th></tr></thead>
      <tbody>{(ascending?watchlist:[...watchlist].reverse()).map(row=><tr key={row.code}>
        <td><strong>{row.code}</strong></td><td>{row.name}</td>
        <td><button onClick={()=>setAccount(row)}>{money(row.month)}</button></td>
        <td><button onClick={()=>setAccount(row)}>{money(row.ytd)}</button></td>
      </tr>)}</tbody>
    </table></div>
    {!editing && <Footer><a href={path('chart-of-accounts')}>Go to full chart of accounts</a></Footer>}
    {account && <Modal title={account.code+' · '+account.name} close={()=>setAccount(undefined)}>
      <section><p className="xr-row">This month<strong>{money(account.month)}</strong></p>
        <p className="xr-row">Year to date<strong>{money(account.ytd)}</strong></p>
        <a href={path('chart-of-accounts')}>Go to full chart of accounts</a></section>
    </Modal>}
  </>
}

function Expenses({claims}:{claims:XeroOverview['claims']}) {
  return <>
    <header className="xw-heading"><h2>Expense summary <span>· Last 365 days</span></h2></header>
    <div className="xw-totals">
      <Metric amount={claims.amount}>{claims.count} to review</Metric>
      <Metric amount={claims.payAmount}>{claims.payCount} to pay</Metric>
    </div>
    <div className="xw-scroll"><table>
      <thead><tr><th>Submitted by</th><th>Expenses to review</th><th>Amount</th></tr></thead>
      <tbody>{claims.count>0 && <tr><td>{claims.name}</td>
        <td>{claims.count}</td><td>{money(claims.amount)}</td></tr>}</tbody>
    </table></div>
  </>
}

export function Widget({id,editing,bank,demo,save}:HomeData & {id:string,editing:boolean,bank:Bank}) {
  const {overview}=demo
  const {claims}=overview
  return <div className={'xw xw-'+id}>
    {(id==='invoices'||id==='bills') && <Outstanding rows={demo[id]} invoices={id==='invoices'} editing={editing}/>}
    {id==='payments' && <Payments invoices={demo.invoices} editing={editing}/>}
    {id==='tasks' && <Tasks demo={demo} save={save} bank={bank}/>}
    {(id==='cash'||id==='profit') && <Performance overview={overview} cash={id==='cash'} editing={editing}/>}
    {id==='watchlist' && <Watchlist watchlist={overview.watchlist} editing={editing}/>}
    {id==='expenses' && <Expenses claims={claims}/>}
  </div>
}
