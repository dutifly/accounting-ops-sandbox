import { useEffect, useState } from 'react'
import { NewDocument } from './NewDocument'
import type { AppProps, XeroDemo } from '../../contract'
import { asOf } from '../../business/xeroDocuments.mjs'
import { day, money } from '../finance/shared'
import { Glyph, Menu, Modal } from './Controls'
import { path, setXeroHash, xeroAnchor, xeroHash, xeroQuery } from './common'
import './purchases-overview.css'

const orderLabels:Record<string,string>={draft:'Draft',approval:'Awaiting Approval',approved:'Approved',billed:'Billed'}
const amount=(cents:number)=>money(cents).slice(1)

function Toolbar() {
  const bills=path('bills')
  const orders=path('purchase-orders')
  const [open,show]=useState(false)
  const [target,setTarget]=useState(bills)
  const [query,search]=useState('')
  return <>
    <div className="xpo-tools">
      <div className="xpo-split">
        <a className="xpo-action" href={bills+xeroQuery('new')}>+ New</a>
        <Menu label="▾" title="New purchase options" align="left">
          <a href={bills+xeroQuery('new')}>New Bill</a>
          <a href={orders+xeroQuery('new')}>New Purchase Order</a>
        </Menu>
      </div>
      <button className="xpo-action" aria-expanded={open} onClick={()=>show(!open)}>Search <Glyph icon="search"/></button>
    </div>
    {open && <form className="xpo-search" onSubmit={e=>{
      e.preventDefault()
      location.assign(target+(query.trim()?xeroQuery('search='+encodeURIComponent(query.trim())):''))
    }}>
      <label>Document<select value={target} onChange={e=>setTarget(e.target.value)}>
        <option value={bills}>Bills</option><option value={orders}>Purchase orders</option>
      </select></label>
      <label>Search for<input type="search" autoFocus value={query} onChange={e=>search(e.target.value)}/></label>
      <button className="xpo-action">Search</button><button type="button" onClick={()=>search('')}>Clear</button>
    </form>}
  </>
}

function Metric({href,label,amounts,late=false}:{href:string,label:string,amounts:number[],late?:boolean}) {
  return <a href={href} className={amounts.length?late?'xpo-late':'':'xpo-empty'}>
    <span>{label}{amounts.length>0 && ' ('+amounts.length+')'}</span>
    <strong>{amounts.length?amount(amounts.reduce((sum,value)=>sum+value,0)):'None'}</strong>
  </a>
}

// The legacy chart shows a movable twelve-day window, anchored to the demo date.
const dates=Array.from({length:61},(_,index)=>new Date(Date.parse(asOf)+index*86400000).toISOString().slice(0,10))
const windowDays=12
function Upcoming({demo}:{demo:XeroDemo}) {
  const [start,setStart]=useState(0)
  const [selected,select]=useState('')
  const visible=dates.slice(start,start+windowDays).map(date=>{
    const rows=demo.bills.filter(b=>b.deadline===date && (b.status==='awaiting'||b.status==='paid'))
    return {date,rows,due:rows.reduce((n,b)=>n+b.due,0),paid:rows.reduce((n,b)=>n+b.paid,0)}
  })
  const peak=Math.max(250000,...visible.map(d=>d.due+d.paid))
  const selectedDay=visible.find(d=>d.date===selected)
  return <section className="xpo-chart" aria-label="Upcoming bills">
    <header><b>Upcoming bills</b><span>Due</span><span>Paid</span></header>
    <div className="xpo-plot">
      {[0,100000,200000].map(n=><span key={n} style={{bottom:n/peak*100+'%'}}>{(n/100).toLocaleString('en-US')}</span>)}
      {visible.map(({date,due,paid,rows})=>{
        const title=day(date)+' · Due '+amount(due)+' · Paid '+amount(paid)
        return <button key={date} title={title} aria-label={title} disabled={!rows.length} onClick={()=>select(date)}>
          <i style={{height:due/peak*100+'%'}}/><i style={{height:paid/peak*100+'%'}}/>
          <span>{Number(date.slice(-2))}</span>
        </button>
      })}
    </div>
    <div className="xpo-slider">
      <span>{day(visible[0].date).slice(0,3)}</span>
      <input type="range" min={0} max={dates.length-windowDays} aria-label="Upcoming bills start date"
        aria-valuetext={day(dates[start])} value={start} onChange={e=>setStart(Number(e.target.value))}/>
    </div>
    {selectedDay && <Modal title={'Bills due '+day(selectedDay.date)} close={()=>select('')}>
      <section>{selectedDay.rows.map(b=><p className="xr-row" key={b.id}>
        <a href={path('bills')+xeroQuery(b.id)}>{b.contact} · {b.ref}</a><span>{money(b.due || b.paid)}</span>
      </p>)}</section>
    </Modal>}
  </section>
}

function OrderList({demo,save}:{demo:XeroDemo,save:AppProps['save']}) {
  const [hash,setHash]=useState(xeroHash)
  const [query,search]=useState(()=>new URLSearchParams(hash).get('search') ?? '')
  const [detail,view]=useState<XeroDemo['purchaseOrders'][number]>()
  useEffect(()=>{
    function update() {
      const next=xeroHash()
      setHash(next)
      search(new URLSearchParams(next).get('search') ?? '')
      view(undefined)
    }
    window.addEventListener('popstate',update)
    return ()=>window.removeEventListener('popstate',update)
  },[])
  const active=Object.hasOwn(orderLabels,hash)?hash:'all'
  const rows=demo.purchaseOrders.filter(row=>(active==='all'||row.status===active) &&
    (row.id+' '+row.contact+' '+(row.ref??'')).toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="xpo-order-tools xr-row">
      <a className="xpo-action" href={xeroAnchor('new')}>+ New Purchase Order</a>
      <input type="search" aria-label="Search purchase orders" placeholder="Search purchase orders" value={query} onChange={e=>search(e.target.value)}/>
    </div>
    <nav className="xr-tabs" aria-label="Purchase order status">
      {Object.entries({all:'All',...orderLabels}).map(([status,label])=><a key={status} href={xeroAnchor(status)} aria-current={active===status}>
        {label} ({demo.purchaseOrders.filter(o=>status==='all' || o.status===status).length})
      </a>)}
    </nav>
    <div className="xr-table"><table>
      <thead><tr><th>Number</th><th>Supplier</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}>
        <td><button onClick={()=>view(row)}>{row.id}</button></td><td>{row.contact}</td>
        <td>{day(row.date)}</td><td>{orderLabels[row.status]}</td><td>{amount(row.total)}</td>
      </tr>)}</tbody>
      <tfoot><tr><th colSpan={4}>{rows.length?rows.length+(rows.length===1?' purchase order':' purchase orders'):'No matching purchase orders'}</th>
        <th>{money(rows.reduce((sum,row)=>sum+row.total,0))}</th></tr></tfoot>
    </table></div>
    {detail && <Modal title={'Purchase order '+detail.id} close={()=>view(undefined)}>
      <section>
        <p>{detail.contact}</p><p>{detail.ref}</p><p>{day(detail.date)} · {orderLabels[detail.status]}</p>
        <strong>{money(detail.total)}</strong>
      </section>
    </Modal>}
    {hash==='new' && <NewDocument collection="purchaseOrders" save={save} close={()=>{setXeroHash('all')}}/>}
  </>
}

export default function PurchasesOverview({demo,page,save}:{demo:XeroDemo,page:string,save:AppProps['save']}) {
  const list=page==='purchase-orders'
  const bills=path('bills')
  const orders=path('purchase-orders')
  const forStatus=(status:string)=>demo.bills.filter(row=>row.status===status)
  const awaiting=forStatus('awaiting')
  return <div className="xpo">
    <header className="xpo-banner">
      <div className="xpo-wrap">
        {list && <a href={path('purchases-overview')}>Purchases overview ›</a>}
        <h1>{list?'Purchase orders':'Purchases overview'}</h1>
      </div>
    </header>
    <main className="xpo-wrap">
      {list?<OrderList demo={demo} save={save}/>:<>
        <Toolbar/>
        <div className="xpo-title"><h2>Bills</h2><a href={bills+xeroQuery('paid')}>Paid</a><a href={bills+xeroQuery('repeating')}>Repeating</a><a href={bills}>See all</a></div>
        <div className="xpo-metrics">
          <Metric label="Draft" href={bills+xeroQuery('draft')} amounts={forStatus('draft').map(b=>b.due)}/>
          <Metric label="Awaiting Approval" href={bills+xeroQuery('approval')} amounts={forStatus('approval').map(b=>b.due)}/>
          <Metric label="Awaiting Payment" href={bills+xeroQuery('awaiting')} amounts={awaiting.map(b=>b.due)}/>
          <Metric label="Overdue" href={bills+xeroQuery('overdue')} amounts={awaiting.filter(b=>b.deadline<asOf).map(b=>b.due)} late/>
        </div>
        <Upcoming demo={demo}/>
        <div className="xpo-title"><h2>Purchase orders</h2><a href={orders}>See all</a><a href={orders+xeroQuery('billed')}>Billed</a></div>
        <div className="xpo-metrics">
          {['draft','approval','approved'].map(status=><Metric key={status} href={orders+xeroQuery(status)} label={orderLabels[status]}
            amounts={demo.purchaseOrders.filter(row=>row.status===status).map(row=>row.total)}/>)}
        </div>
      </>}
    </main>
  </div>
}
