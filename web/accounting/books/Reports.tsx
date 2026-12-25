import {useState} from 'react'
import {link} from '../common'
import type {AppProps} from '../types'
import {dateText,money,monthEnd,NoResults,Panel,Period,periodName} from './common'

const revenue=['Sales','Sales Returns']
const expenses=['Operating Expenses','Merchant Fees','Bank Fees','Payroll Expenses']

export default function Reports({ctx}:{ctx:AppProps}) {
  const {books,client}=ctx
  const [month,setMonth]=useState('2026-11')
  const [trial,setTrial]=useState(false)
  const [drill,setDrill]=useState('')
  const end=monthEnd(month)
  const journal=books.journal.filter(j=>trial ? j.date<=end : j.date.startsWith(month))
  const amounts=new Map<string,number>()
  for (const entry of journal) for (const line of entry.lines) {
    amounts.set(line.account,(amounts.get(line.account) ?? 0)+line.debit-line.credit)
  }
  const keys=[...amounts.keys()].sort()
  const debit=(key:string)=>Math.max(0,amounts.get(key) ?? 0)
  const credit=(key:string)=>Math.max(0,-(amounts.get(key) ?? 0))
  const total=(accounts:string[])=>accounts.reduce((n,a)=>n+(amounts.get(a) ?? 0),0)
  const details=journal.flatMap(j=>j.lines.filter(l=>l.account===drill).map(l=>({j,l})))
  const accountLink=(a:string)=><button className="qba-link" onClick={()=>setDrill(a)}>{a}</button>
  const statement=(title:string,accounts:string[],sign:number)=><tbody>
    <tr><th>{title}</th><th className="qba-number">USD</th></tr>
    {accounts.filter(a=>amounts.has(a)).map(a=><tr key={a}><td>{accountLink(a)}</td>
      <td className="qba-number">{money(amounts.get(a)!*sign)}</td></tr>)}
    <tr><td><b>Total {title.toLowerCase()}</b></td><td className="qba-number"><b>{money(total(accounts)*sign)}</b></td></tr>
  </tbody>
  return <>
    <h1>Reports</h1>
    <section className="qba-card">
      <div className="qba-toolbar">
        <label>Report<select value={trial?'trial':'pnl'} onChange={e=>setTrial(e.target.value==='trial')}>
          <option value="pnl">Profit &amp; Loss</option><option value="trial">Trial Balance</option>
        </select></label>
        <Period month={month} setMonth={setMonth}/>
      </div>
      <div className="qba-report">
        <h2>{client.name}</h2>
        <p>{trial ? 'Trial Balance · As of '+dateText(end) : 'Profit & Loss · '+periodName(month)}</p>
        <small>Accrual basis · USD</small>
      </div>
      <div className="qba-scroll">{trial ?
        <table aria-label="Trial balance">
          <thead><tr><th>Account</th><th className="qba-number">Debit</th><th className="qba-number">Credit</th></tr></thead>
          <tbody>{keys.map(a=><tr key={a}><td>{accountLink(a)}</td>
            <td className="qba-number">{debit(a)?money(debit(a)):'—'}</td><td className="qba-number">{credit(a)?money(credit(a)):'—'}</td>
          </tr>)}</tbody>
          <tfoot><tr><td>Total</td><td className="qba-number">{money(keys.reduce((n,a)=>n+debit(a),0))}</td>
            <td className="qba-number">{money(keys.reduce((n,a)=>n+credit(a),0))}</td></tr></tfoot>
        </table> :
        <table aria-label="Profit and loss">
          {statement('Income',revenue,-1)}
          {statement('Expenses',expenses,1)}
          <tfoot><tr><td>Net income</td><td className="qba-number">{money(-total(revenue)-total(expenses))}</td></tr></tfoot>
        </table>}
      </div>
    </section>
    {drill && <Panel title={drill} close={()=>setDrill('')}>
      <div className="qba-scroll"><table>
        <thead><tr><th>Date</th><th>Entry</th><th>Ref no.</th><th>Debit</th><th>Credit</th></tr></thead>
        <tbody>{details.map(({j,l},i)=><tr key={i}><td>{dateText(j.date)}</td>
          <td><a href={link(client.id,'books','journal',j.id)}>{j.id}</a></td><td>{j.ref}</td>
          <td>{l.debit?money(l.debit):'—'}</td><td>{l.credit?money(l.credit):'—'}</td></tr>)}</tbody>
      </table></div>
      {!details.length && <NoResults/>}
    </Panel>}
  </>
}
