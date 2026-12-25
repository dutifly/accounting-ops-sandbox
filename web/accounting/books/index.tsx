import { SiteIcon } from '../../SiteIcon'
import { useEffect, useState } from 'react'
import type {AppProps} from '../types'
import {link} from '../common'
import {isSalesDeposit} from '../adjustments'
import {asOf,dateText,money} from './common'
import Documents, {AmountEdit} from './Documents'
import GeneralJournal from './Journal'
import Reconcile from './Reconcile'
import Reports from './Reports'
import './books.css'

const sections=[
  ['bills','Bills','M5 3h14v18l-4-2-3 2-3-2-4 2zM8 8h8m-8 4h6'],
  ['deposits','Deposits','M3 6h18v12H3zM8 12h8'],
  ['invoices','Invoices','M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h5'],
  ['journal','Journal','M5 19V5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1 0-4h12M9 3v14'],
  ['reconcile','Reconcile','M4 12l5 5L20 6M3 5h7M14 19h7'],
  ['reports','Reports','M3 3v18h18M8 16v-4m5 4V7m5 9V4'],
] as const

export default function BooksApp(ctx:AppProps) {
  const page=sections.find(([name])=>name===ctx.section)?.[0] ?? 'bills'
  const [notice,setNotice]=useState('')
  useEffect(()=>setNotice(''),[page])
  return <div className="qba">
    <aside className="qba-rail">
      <div className="qba-brand"><SiteIcon id="quickbooks" size={34}/><span>Cloud Ledger<small>Accounting</small></span></div>
      <nav aria-label="Accounting">
        {sections.map(([name,label,path])=><a key={name} href={link(ctx.client.id,'books',name)} aria-current={page===name?'page':undefined}>
          <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={path}/></svg>{label}
        </a>)}
      </nav>
    </aside>
    <main>
      <div className="qba-top"><b>{ctx.client.name}</b><small>Oakridge Accounting · USD · {dateText(asOf)}</small></div>
      <div className="qba-page">
        {notice && <div className="qba-notice qba-good" role="status">{notice}<button className="qba-close" aria-label="Dismiss" onClick={()=>setNotice('')}>×</button></div>}
        {page==='deposits' ? <section className="qba-card"><h1>Deposits</h1>
          <table aria-label="Deposits"><thead><tr><th>Date</th><th>Reference</th><th>Amount</th>{!ctx.readOnly && <th>Edit</th>}</tr></thead>
            <tbody>{ctx.books.journal.filter(isSalesDeposit).map(j=>{
              const amount=j.lines.reduce((sum,line)=>sum+line.debit,0)
              return <tr key={j.id}><td>{dateText(j.date)}</td><td>{j.ref}</td><td>{money(amount)}</td>
                {!ctx.readOnly && <td><AmountEdit key={amount} ctx={ctx} kind="deposit" id={j.id} amount={amount} done={setNotice}/></td>}</tr>
            })}</tbody>
          </table></section> : page==='journal'  ? <GeneralJournal ctx={ctx} notify={setNotice}/> :
          page==='reconcile' ? <Reconcile ctx={ctx} notify={setNotice}/> :
          page==='reports' ? <Reports ctx={ctx}/> :
          <Documents key={page} ctx={ctx} register={page} notify={setNotice}/>}
      </div>
    </main>
  </div>
}
