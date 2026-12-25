import { useEffect, useState } from 'react'
import { asOf } from '../../business/xeroDocuments.mjs'
import { NewDocument } from './NewDocument'
import type { AppProps, XeroDemo } from '../../contract'
import { day, money } from '../finance/shared'
import { path, setXeroHash, xeroAnchor, xeroHash, xeroQuery } from './common'

const quoteStates=['all','draft','sent','accepted','expired']
export default function SalesLists({demo,page,save}:{demo:XeroDemo,save:AppProps['save'],page:'statements'|'quotes'}) {
  const [query,setQuery]=useState('')
  const [hash,setHash]=useState(xeroHash)
  useEffect(()=>{
    const change=()=>setHash(xeroHash())
    window.addEventListener('popstate',change)
    return ()=>window.removeEventListener('popstate',change)
  },[])
  const matches=(name:string)=>name.toLowerCase().includes(query.trim().toLowerCase())
  const active=quoteStates.includes(hash)?hash:'all'
  const quotes=demo.quotes.filter(q=>matches([q.contact,q.id,q.ref].join(' ')) && (active==='all' || q.status===active))
  const customers=new Map<string,{due:number,overdue:number,count:number}>()
  for (const row of demo.invoices) {
    if (row.status!=='awaiting' || !matches(row.contact)) continue
    const entry=customers.get(row.contact) ?? {due:0,overdue:0,count:0}
    entry.due+=row.due
    entry.count++
    if (row.deadline<asOf) entry.overdue+=row.due
    customers.set(row.contact,entry)
  }
  const statements=page==='statements'
  return <>
    <div className="xr-title">
      <div><a href={path('sales-overview')}>Sales overview ›</a><h1>{statements?'Statements':'Quotes'}</h1></div>
      <input type="search" aria-label="Search customers" placeholder="Search customers" value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    <main className="xr-wrap">
      {statements ? <>
        <div className="xr-row xr-subheading"><h2>Outstanding invoices</h2>As at {day(asOf)}</div>
        <div className="xr-table"><table><thead><tr><th>Customer</th><th>Invoices</th><th>Due</th><th>Overdue</th></tr></thead>
          <tbody>{Array.from(customers).sort((a,b)=>b[1].due-a[1].due).map(([name,row])=>
            <tr key={name}><td><a href={path('invoices')+xeroQuery('customer='+encodeURIComponent(name))}>{name}</a></td>
              <td>{row.count}</td><td>{money(row.due)}</td><td>{money(row.overdue)}</td></tr>)}</tbody>
        </table></div>
        {!customers.size && <p>No outstanding invoices found.</p>}
      </> : <>
        <a href={xeroAnchor('new')}>New quote</a>
        {hash==='new' && <NewDocument collection="quotes" save={save} close={()=>{setQuery('');setXeroHash('all')}}/>}
        <nav className="xr-tabs">{quoteStates.map(key=><a key={key} href={xeroAnchor(key)} aria-current={key===active}>{key[0].toUpperCase()+key.slice(1)}</a>)}</nav>
        <div className="xr-table"><table><thead><tr><th>Number</th><th>Reference</th><th>Date</th><th>Customer</th><th>Status</th><th>Amount</th></tr></thead>
          <tbody>{quotes.map(q=><tr key={q.id}><td>{q.id}</td><td>{q.ref}</td><td>{q.date && day(q.date)}</td><td>{q.contact}</td><td>{q.status}</td><td>{money(q.total)}</td></tr>)}</tbody>
        </table></div>
        {!quotes.length && <p>No quotes found.</p>}
      </>}
    </main>
  </>
}
