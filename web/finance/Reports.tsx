import { operating } from '../../business/bank.mjs'
import { useState } from 'react'
import { money, day, Icon } from './shared'
import { reportPath, type Page } from './controls'
import { transfer } from './Documents'
import { statement } from './operatingStatement'
import { balance, categories, comparison, forPeriod, income, kind, monthOf, months, numberOf, profitLoss, sales, type Period } from './ledger'

const names = [income,...categories]
const periodKey = (period:Period) => period===comparison?'both':period===months[0]?'oct':period===months[1]?'nov':period.replace(' ','-')
function detailPath(name:string,period:Period,from=period) {
  return reportPath+'-detail#account='+numberOf(name)+'&period='+periodKey(period)+'&from='+periodKey(from)
}

const bankRegister = (store:Page['store']) => statement(store.deposits,'2026-10-01','2026-11-30')

export function Accounts({store,go,register}:Page & {register:boolean}) {
  const bank = bankRegister(store)
  if (register) return <>
    <div className="q-title"><h1>Clearbend Operating ({operating.slice(-4)})</h1>
      <button className="q-link" onClick={()=>go('accounts')}>← Chart of accounts</button></div>
    <section className="q-card q-scroll">
      <div className="q-foot">Oct 1, 2026 · Opening balance {money(bank.opening)}</div>
      <table aria-label="Bank register">
      <thead><tr><th>Period</th><th>Reference</th><th>Transaction</th><th className="q-num">Payment</th><th className="q-num">Deposit</th></tr></thead>
      <tbody>{bank.rows.map(row=>{
        const expense = store.expenses.find(e=>e.reference===row.reference)
        return <tr key={row.id}><td>{day(row.date)}</td>
          <td>{expense ? <button className="q-link" onClick={()=>go('expenses/'+expense.id)}>{row.reference}</button> : row.reference}</td>
          <td>{row.description}</td><td className="q-num">{row.amount<0 && money(-row.amount)}</td>
          <td className="q-num">{row.amount>0 && money(row.amount)}</td></tr>
      })}</tbody>
    </table><div className="q-foot">October – November 2026<strong>Balance {money(bank.posted)}</strong></div></section>
  </>
  const details = [
    'Sales of Product Income',
    'Supplies & Materials',
    'Legal & Professional Fees',
    'Office/General Administrative',
    'Advertising/Promotional',
    'Supplies & Materials',
    'Auto & Fuel',
    'Repair & Maintenance',
    'Shipping, Freight & Delivery',
    'Software & Subscriptions',
    'Utilities',
  ]
  return <>
    <div className="q-title"><h1>Chart of accounts</h1><span>October – November 2026</span></div>
    <section className="q-card q-scroll">
      <table><thead><tr><th>Number</th><th>Name</th><th>Account type</th><th>Detail type</th><th className="q-num">Balance</th><th>Action</th></tr></thead>
        <tbody>
          <tr><td>1010</td><td>Clearbend Operating ({operating.slice(-4)})</td><td>Bank</td><td>Checking</td>
            <td className="q-num">{money(bank.posted)}</td><td><button className="q-link" onClick={()=>go('accounts#'+operating.slice(-4))}>View register</button></td></tr>
          <tr><td>2110</td><td>Clearbend Business Card (3821)</td><td>Credit Card</td><td>Credit Card</td>
            <td className="q-num">{money(store.cardCharges.reduce((n,c)=>n+c.amount,0))}</td><td><button className="q-link" onClick={()=>go('card-3821')}>View card register</button></td></tr>
          <tr><td>3100</td><td>Equity: Owner&apos;s Draw</td><td>Equity</td><td>Owner&apos;s Equity</td>
            <td className="q-num">{money(store.cardCharges.filter(c=>c.category==="Equity: Owner's Draw").reduce((n,c)=>n+c.amount,0))}</td><td><button className="q-link" onClick={()=>go('card-3821')}>View charges</button></td></tr>
          <tr><td>6990</td><td>Ask My Accountant</td><td>Other Expense</td><td>Other Miscellaneous Expense</td>
            <td className="q-num">{money(store.cardCharges.filter(c=>c.category==='Ask My Accountant').reduce((n,c)=>n+c.amount,0))}</td><td><button className="q-link" onClick={()=>go('card-3821')}>Review suspense</button></td></tr>
          {names.map((c,i)=><tr key={c}><td>{numberOf(c)}</td><td>{c}</td><td>{kind(c)}</td><td>{details[i]}</td>
            <td className="q-num">{money(balance(store.expenses,c,comparison))}</td>
            <td><button className="q-link" onClick={()=>go(detailPath(c,comparison))}>Run report</button></td></tr>)}
        </tbody></table>
    </section>
  </>
}

export function Dashboard({store,go}:Page) {
  const period = months[1]
  const values = categories.map(c=>balance(store.expenses,c,period))
  const total = values.reduce((n,v)=>n+v,0)
  return <>
    <div className="q-title"><h1>Business overview</h1><span>{period}</span></div>
    <div className="q-grid">
      <section className="q-card"><h2>Profit and Loss</h2>
        <strong>{money(sales[period]-total)}</strong> Net income
        <p>Income <b>{money(sales[period])}</b></p><meter value={1}/>
        <p>Expenses <b>{money(total)}</b></p><meter value={total/sales[period]}/>
        <button className="q-link" onClick={()=>go(reportPath)}>View Profit and Loss</button>
      </section>
      <section className="q-card"><h2>Expenses by category</h2>
        <strong>{money(total)}</strong> Total spending
        {categories.map((name,i)=>(i<2||values[i]>0)&&<div key={name}>
          <p><button className="q-link" onClick={()=>go(detailPath(name,period))}>{name}</button><b>{money(values[i])}</b></p>
          <meter value={values[i]/total}/>
        </div>)}
      </section>
      <section className="q-card"><h2>Bank accounts</h2><p>Clearbend Operating ••{operating.slice(-4)} <b>{money(bankRegister(store).posted)}</b></p>
        <button className="q-link" onClick={()=>go('accounts')}>Chart of accounts</button></section>
      <section className="q-card"><h2>Quick links</h2>
        {['Expenses','Vendors','Deposits','Audit'].map(path=><button key={path} className="q-link" onClick={()=>go(path.toLowerCase())}>{path==='Audit'?'Audit history':path}</button>)}</section>
    </div>
  </>
}

export function Reports({store,go,detail,hash}:Page & {detail:boolean,hash:string}) {
  const reportPeriods=Array.from(new Set([months[1],months[0],comparison,...store.expenses.map(monthOf)]))
  const params = new URLSearchParams(hash)
  const initial = reportPeriods.find(p=>periodKey(p)===params.get('period')) || months[1]
  const [period,set] = useState<Period>(initial)
  const [split,group] = useState(initial===comparison)
  const [account,filter] = useState(names.find(n=>numberOf(n)===params.get('account')) || '')
  const columns = split ? forPeriod(period) : [period]
  const rows = store.expenses.filter(e=>forPeriod(period).includes(monthOf(e))&&(!account||e.category===account))
  const title = detail?'Profit and Loss Detail':'Profit and Loss'
  const company = store.companyName || 'Pine & Trail'
  const filePrefix = store.companyName ? 'Summit-Ridge-Profit-and-Loss-' : 'Pine-and-Trail-Profit-and-Loss-'
  return <>
    <div className="q-title"><h1>{title}</h1>
      <button className="q-link" onClick={()=>go(detail?reportPath+'#period='+(params.get('from') || periodKey(period)):reportPath+'-detail#period='+periodKey(period))}>
        {detail?'← Back to Profit and Loss':'View detail'}</button></div>
    <div className="q-report-tools">
      <label>Report period<select value={period} onChange={e=>{set(e.target.value as Period);group(e.target.value===comparison)}}>
        {reportPeriods.map(p=><option key={p}>{p}</option>)}</select></label>
      <label>Display columns by<select value={split?'Months':'Total Only'} onChange={e=>group(e.target.value==='Months')}>
        <option>Total Only</option><option>Months</option></select></label>
      <label>Accounting method<select><option>Accrual</option></select></label>
      {detail && <label>Account<select value={account} onChange={e=>filter(e.target.value)}>
        <option value="">All accounts</option>{names.map(c=><option key={c}>{c}</option>)}</select></label>}
      <button className="q-primary" onClick={()=>transfer(store,{kind:'live',name:filePrefix+(detail?'Detail-':'')+periodKey(period)+'.pdf',
        period,columns,detail,account})}>
        <Icon name="download"/>Export PDF</button>
    </div>
    <section className="q-report q-card">
      <header>{company}<h2>{title}</h2>{period}{detail && account?' · '+account:''}</header>
      <div className="q-scroll">
        {detail ? <table><thead><tr><th>Date</th><th>Transaction type</th><th>No.</th><th>Name</th><th>Account</th><th className="q-num">Amount</th></tr></thead>
          <tbody>
            {(!account||account===income) && forPeriod(period).map(m=><tr key={m}><td>{m}</td><td>Sales summary</td><td>—</td><td>{company}</td><td>{income}</td><td className="q-num">{money(sales[m] ?? 0)}</td></tr>)}
            {rows.map(e=><tr key={e.id} className="q-click" onClick={()=>go('expenses/'+e.id)}><td>{day(e.date)}</td><td>Expense</td>
              <td><button className="q-link">{e.reference}</button></td><td>{e.payee}</td><td>{e.category}</td><td className="q-num">{money(e.amount)}</td></tr>)}
            {!rows.length && account!==income && <tr><td colSpan={6}>No transactions for this account and period.</td></tr>}
            {account && <tr className="total"><td colSpan={5}>Total {account}</td><td className="q-num">{money(balance(store.expenses,account,period))}</td></tr>}
          </tbody></table> :
          <table><thead><tr><th>Account</th>{columns.map(c=><th className="q-num" key={c}>{split?c:'Total'}</th>)}</tr></thead>
            <tbody>{profitLoss(store.expenses,columns).map(line=><tr key={line.label} className={line.style}>
              <td>{line.label}</td>{line.style==='section' && <td colSpan={columns.length}/>}
              {line.values.map((v,i)=><td className="q-num" key={i}>{line.account?
                <button className="q-link" onClick={()=>go(detailPath(line.account!,columns[i],period))}>{money(v)}</button>:money(v)}</td>)}
            </tr>)}</tbody></table>}
      </div>
      <small>Accrual basis · USD</small>
    </section>
  </>
}
