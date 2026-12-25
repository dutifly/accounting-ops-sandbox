import { useEffect, useState } from 'react'
import { NewDocument, Payment } from './NewDocument'
import type { AppProps, XeroDemo } from '../../contract'
import { asOf, type XeroDocument as Entry } from '../../business/xeroDocuments.mjs'
import { day, money } from '../finance/shared'
import { downloadCsv } from '../desktopTransfer'
import { Glyph, Menu, Modal } from './Controls'
import { overviewFilter } from './documentFilters'
import { accountPath, invoicePath, path, setXeroHash, xeroAnchor, xeroHash } from './common'
import './documents.css'

export const tabs = ['all','draft','approval','awaiting','paid','repeating']
export const labels:Record<string,string> = {all:'All',draft:'Draft',approval:'Awaiting Approval',awaiting:'Awaiting Payment',paid:'Paid',repeating:'Repeating'}
const amount = (cents:number)=>money(cents).slice(1)
const overdue = (row:Entry)=>row.status==='awaiting' && row.deadline<asOf
const invoiceCols = {id:'Number',ref:'Ref',contact:'To',date:'Date',deadline:'Due Date',paid:'Paid',due:'Due',status:'Status',sent:'Sent'}
const billCols = {view:'View',contact:'From',status:'Status',ref:'Reference',date:'Date',deadline:'Due date',paid:'Paid',due:'Due',action:'Action'}

export function exportRows(rows:Pick<Entry,'id'|'ref'|'contact'|'date'|'deadline'|'paid'|'due'|'status'>[],sales:boolean) {
  const columns = sales ? ['Number','Ref','To'] : ['Reference','From']
  const data = rows.map(r=>[...(sales?[r.id]:[]),r.ref,r.contact,r.date,r.deadline,(r.paid/100).toFixed(2),(r.due/100).toFixed(2),labels[r.status]])
  downloadCsv(sales?'Invoices.csv':'Bills.csv',[[...columns,'Date','Due date','Paid','Due','Status'],...data]
    .map(row=>row.map(cell=>'"'+(/^\s*[=+@-]/.test(cell)?"'":'')+cell.replaceAll('"','""')+'"').join(',')).join('\r\n'))
}

export default function Documents({page,demo,save,pine}:{pine?:AppProps['store'],save:AppProps['save'],page:'invoices'|'bills',demo:XeroDemo}) {
  const sales = page==='invoices'
  const data = demo[page]
  const [hash,setHash] = useState(xeroHash)
  const scope=overviewFilter(hash)
  const [payment,pay] = useState<Entry>()
  const [dialog,show] = useState('')
  const [detail,view] = useState<string>()
  const [expanded,expand] = useState(false)
  const [query,search] = useState('')
  const [from,setFrom] = useState('')
  const [to,setTo] = useState('')
  const [dateType,setType] = useState('Any date')
  const [hidden,hide] = useState<string[]>([])
  const [sort,setSort] = useState<keyof Entry>('date')
  const [desc,descending] = useState(true)
  const [index,go] = useState(0)
  const [size,resize] = useState(25)
  useEffect(()=>{
    function sync() {
      setHash(xeroHash())
      go(0);show('');view(undefined)
    }
    window.addEventListener('popstate',sync)
    return ()=>window.removeEventListener('popstate',sync)
  },[])
  useEffect(()=>{
    if (hash.startsWith('search=')) {
      search(new URLSearchParams(hash).get('search') ?? '')
      expand(true)
    }
  },[hash])
  const record = data.find(r=>r.id===(detail ?? hash))
  const unmatched=pine?.stripeBank.some(row=>row.status==='Unmatched')
  const order=sales && record && pine?.invoices.find(invoice=>invoice.number===record.id)
  const creating = hash==='new' || hash==='repeating-new'
  function close() {
    if (creating || (record && !detail)) setXeroHash('all')
    if (creating) {search('');setFrom('');setTo('');go(0)}
    show('');view(undefined)
  }
  const active = hash==='overdue' || scope?'awaiting':hash==='repeating-new'?'repeating':tabs.includes(hash)?hash:'all'
  const label = (key:string)=>sales?labels[key]:labels[key].replace('Payment','payment').replace('Approval','approval')
  const navigation = <nav aria-label={sales?'Invoice status':'Bill status'}>{tabs.map(key=>{
    const count = data.filter(r=>r.status===key).length
    return <a key={key} href={xeroAnchor(key)} aria-current={key===active}>
      {label(key)}{sales ? ['draft','approval','awaiting'].includes(key) && ' ('+count+')' : key==='awaiting' && ' '+count}
    </a>
  })}</nav>
  const inRange = (date:string)=>(!from || date>=from) && (!to || date<=to)
  const term = query.trim().replaceAll(',','').toLowerCase()
  const filtering = Boolean(term || from || to)
  const rows = data.filter(r=>{
    if (active!=='all' && r.status!==active || hash==='overdue' && !overdue(r)) return false
    if (scope && !scope.matches(r)) return false
    const matchDate = dateType!=='Due date' && inRange(r.date)
    const matchDue = dateType!=='Issue date' && inRange(r.deadline)
    if (!matchDate && !matchDue) return false
    return [r.id,r.contact,r.ref,amount(r.due),amount(r.paid)].join(' ').replaceAll(',','').toLowerCase().includes(term)
  }).sort((a,b)=>String(a[sort]).localeCompare(String(b[sort]),'en',{numeric:true})*(desc?-1:1))
  const pages = Math.ceil(rows.length/size)
  const count = rows.length+(rows.length===1?' item':' items')
  const awaiting=rows.filter(row=>row.status==='awaiting')
  const paid=rows.filter(row=>row.status==='paid')
  const columns = Object.entries(sales?invoiceCols:billCols)
  const visible = columns.filter(([key])=>!hidden.includes(key))
  const searchBar = <div className="xd-filters" onChange={()=>go(0)}>
    <label className="xd-query"><Glyph icon="search"/><input type="search" aria-label="Search documents" value={query}
      onChange={e=>search(e.target.value)} placeholder="Enter a contact, amount or reference"/></label>
    <label>Start date<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
    <label>End date<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
    <label>Date type<select value={dateType} onChange={e=>setType(e.target.value)}>
      <option>Any date</option><option>Issue date</option><option>Due date</option>
    </select></label>
    {!sales && <>
      <Menu label="Filter ▾" className="xd-btn">
        <a href={xeroAnchor('overdue')}>Overdue</a><a href={xeroAnchor('awaiting')}>Awaiting payment</a><a href={xeroAnchor('paid')}>Paid</a><a href={xeroAnchor('all')}>All bills</a>
      </Menu>
      <button className="xd-btn" onClick={()=>show('Columns')}>
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" fill="none" aria-hidden="true"><path d="M1 2h14v12H1zM6 2v12m4-12v12"/></svg>Columns
      </button>
    </>}
    {(sales || filtering) && <button onClick={()=>{setFrom('');setTo('');setType('Any date');search('');go(0)}}>Clear</button>}
  </div>
  function cell(key:string,r:Entry) {
    switch (key) {
      case 'view':return <button aria-label={'View Bill '+r.contact} onClick={()=>view(r.id)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
        </svg></button>
      case 'ref':return r.ref
      case 'id':return <a href={invoicePath(r.id)}>{r.id}</a>
      case 'contact':return sales ? <a href={invoicePath(r.id)}>{r.contact}</a> :
        <button onClick={()=>view(r.id)}>{r.contact}</button>
      case 'date':return day(r.date)
      case 'deadline':return !sales && overdue(r)?<span className="xd-late">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-label="Overdue">
          <path d="M2 3h12v11H2zM2 6h12M5 1v4m6-4v4M8 8v3m0 1v1"/>
        </svg>{day(r.deadline)}</span>:day(r.deadline)
      case 'paid':case 'due':return amount(r[key])
      case 'status':return <span className={'xd-'+r.status}>{label(r.status)}</span>
      case 'sent':return r.status==='awaiting' && r.sent?'Sent':''
      case 'action':return r.status==='awaiting' && <button className="xd-btn" onClick={()=>pay(r)}>Record payment</button>
    }
  }
  const exportButton = <button disabled={!rows.length} onClick={()=>exportRows(rows,sales)}>Export</button>
  return <main className={'xd-list xd-'+page}>
    {sales ? <header><div className="xd-classic">
      <a href={path('sales-overview')}>Sales overview ›</a><h1>Invoices</h1>
      <div className="xd-tools">
        <a href={xeroAnchor('new')}>New Invoice</a><Menu label="▾" title="New invoice options" align="left">
          <a href={xeroAnchor('new')}>New Invoice</a><a href={xeroAnchor('repeating-new')}>New Repeating Invoice</a>
        </Menu>
        <a href={xeroAnchor('repeating-new')}>New Repeating Invoice</a>
        <a href={path('statements')}>View statements</a>
        {pine && <a href={unmatched?accountPath('stripe','reconcile'):path()}>
          {unmatched?'Reconcile Payments payout':'Bank accounts'}
        </a>}
        {exportButton}
      </div>{navigation}
    </div></header> : <header>
      <div><a href={path('purchases-overview')}>Purchases overview ›</a><h1>Bills</h1></div>
      {navigation}
      <div className="xd-actions">
        <Menu label="New bill ▾" className="xd-new">
          <a href={xeroAnchor('new')}>New bill</a><a href={xeroAnchor('repeating-new')}>New repeating bill</a>
        </Menu>
        <Menu label={<Glyph icon="dots"/>} title="More bill actions" className="xr-kebab">{exportButton}</Menu>
      </div>
    </header>}
    <div className="xd-panel">
      {scope && <div className="xd-overdue">{scope.label} <a href={xeroAnchor('awaiting')} aria-label="Clear filter">×</a></div>}
      {hash==='overdue' && <div className="xd-overdue">Overdue <a href={xeroAnchor('awaiting')} aria-label="Clear overdue filter">×</a></div>}
      {sales ? <>
        <div className="xd-bar" role="status">{count}
          <span>Awaiting Payment ({awaiting.length}) · <b>{money(awaiting.reduce((sum,row)=>sum+row.due,0))}</b></span>
          <span>Paid ({paid.length}) · <b>{money(paid.reduce((sum,row)=>sum+row.paid,0))}</b></span>
          <button aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'Hide Search':'Search'}</button></div>
        {!expanded && filtering && <button className="xd-overdue" onClick={()=>expand(true)}>Search filters applied</button>}
        {expanded && searchBar}
      </>:<>
        {searchBar}<div className="xd-total">{count} <span>{amount(rows.reduce((total,r)=>total+r.due,0))} USD</span></div>
      </>}
      <div className="xd-scroll">
        <table aria-label={sales?'Invoices':'Bills'}>
          <thead><tr>{visible.map(([key,title])=><th key={key} className={'xd-'+key}
            aria-sort={key===sort?(desc?'descending':'ascending'):undefined}>
            {data.length>0 && key in data[0] ? <button onClick={()=>{setSort(key as keyof Entry);descending(key===sort?!desc:false);go(0)}}>
              {title}{key===sort && (sales?desc?' ▾':' ▴':desc?' ↓':' ↑')}
            </button>:title}
          </th>)}</tr></thead>
          <tbody>{rows.slice(index*size,(index+1)*size).map(r=><tr key={r.id}>
            {visible.map(([key])=><td key={key} className={'xd-'+key}>{cell(key,r)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      {!rows.length && <p className="xd-empty">No {page} found.</p>}
      <footer>
        <label>Show <select aria-label="Items per page" value={size} onChange={e=>{resize(Number(e.target.value));go(0)}}>
          {[10,25,50,100].map(n=><option key={n}>{n}</option>)}
        </select> items</label>
        {index>0 && <button onClick={()=>go(index-1)}>‹ Previous</button>}
        {Array.from({length:pages},(_,n)=><button key={n} aria-current={index===n} onClick={()=>go(n)}>{n+1}</button>)}
        {index+1<pages && <><button onClick={()=>go(index+1)}>Next ›</button><button onClick={()=>go(pages-1)}>End »</button></>}
      </footer>
    </div>
    {creating && <NewDocument collection={page} save={save} close={close} repeating={hash==='repeating-new'}/>}
    {payment && <Payment collection={page} save={save} record={payment} demo={demo} close={()=>pay(undefined)}/>}
    {(record || dialog) && <Modal close={close} title={record?(sales?'Invoice '+record.id:'Bill · '+record.contact):dialog}>
      <section>
        {record ? <dl className="xd-details">
          <dt>{sales?'To':'From'}</dt><dd>{record.contact}</dd>
          <dt>Status</dt><dd>{label(record.status)}</dd>
          {record.billableTo && <><dt>Billable to</dt><dd>{record.billableTo} · {record.project}</dd></>}
          <dt>Reference</dt><dd>{record.ref || '—'}</dd>
          <dt>Date</dt><dd>{day(record.date)}</dd>
          <dt>Due date</dt><dd>{day(record.deadline)}</dd>
          {record.repeat && <><dt>Repeat every</dt><dd>{record.repeat}</dd></>}
          {order && <><dt>Line item</dt><dd>Online order · 1 × {money(order.amount)}</dd></>}
          <dt>Total</dt><dd>{money(record.due+record.paid)}</dd>
          {record.received && <><dt>Payment Date</dt><dd>{day(record.received)}</dd></>}
          <dt>Paid</dt><dd>{money(record.paid)}</dd>
          <dt>Due</dt><dd>{money(record.due)}</dd>
        </dl>:columns.filter(([,title])=>title).map(([key,title])=>
          <label className="xd-check" key={key}><input type="checkbox" checked={!hidden.includes(key)} disabled={key==='contact'}
            onChange={e=>hide(e.target.checked?hidden.filter(col=>col!==key):[...hidden,key])}/>{title}</label>
        )}
      </section><footer>{!order && record?.status==='awaiting' && <button onClick={()=>{close();pay(record)}}>Record payment</button>}
        <button className="xr-primary" onClick={close}>Close</button></footer>
    </Modal>}
  </main>
}
