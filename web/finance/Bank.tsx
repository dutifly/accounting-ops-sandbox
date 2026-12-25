import { Register } from '../stripe/Ledger'
import { BankNav, Portfolio } from './Portfolio'
import { useState } from 'react'
import type { AppProps, Deposit } from '../../contract'
import { operating } from '../../business/bank.mjs'
import { asOf, day, Empty, ExportCsv, Icon, money, Sheet, useLedger, account } from './shared'
import { statement, traceOrder } from './operatingStatement'

const filters = {
  Posted:(r:Deposit)=>r.status === 'Posted',
  Pending:(r:Deposit)=>r.status === 'Pending',
  Credits:(r:Deposit)=>r.amount > 0,
  Debits:(r:Deposit)=>r.amount < 0,
}

function Status({status}:{status:string}) {
  return <span className={'cb-status' + (status === 'Pending' ? ' pending' : '')}>{status}</span>
}

export default function Bank({store}:AppProps) {
  const [id,setId] = useState('')
  const summary = statement(store.deposits)
  const lastFour = operating.slice(-4)
  const ledger = useLedger(store.deposits, filters, traceOrder)
  const current = store.deposits.find(r=>r.id===id)
  const balance = (row:Deposit) => summary.running.has(row.id) ? money(summary.running.get(row.id)!) : '—'
  return <div className="fin-site fin-bank">
    <header className="cb-banner">
      <div className="cb-container">
        <div className="cb-brand">
          <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true"><path d="M2 30 21 4h12L14 30z" fill="#7ae0ff"/><path d="m11 39 19-26h12L23 39z" fill="white"/></svg>
          Clearbend Bank
        </div>
        <span>Business Banking</span>
      </div>
    </header>
    <BankNav/>
    {location.pathname.startsWith('/bank/transactions/stripe') ? <main className="cb-container"><Register store={store}/></main> : location.pathname.startsWith('/bank/accounts') ? <Portfolio/> : <main className="cb-container">
      <section className="cb-account">
        <div className="cb-overview">
          <div>
            <div className="fin-overline">Pine &amp; Trail Store</div>
            <h1>{operating}</h1>
            <div className="cb-caption">Settlement subledger · {account} <span/> USD <span/> {day(asOf)}</div>
          </div>
          <div className="cb-balances">
            <div>Available balance<strong>{money(summary.available)}</strong></div>
            <div>Posted balance<strong>{money(summary.posted)}</strong></div>
          </div>
        </div>
        <details className="cb-calculation">
          <summary>Balance details</summary>
          <dl>
            <dt>Opening balance on {day(summary.start ?? asOf)}</dt><dd>{money(summary.opening)}</dd>
            <dt>Posted credits</dt><dd>{money(summary.credits)}</dd>
            <dt>Posted debits</dt><dd>{money(summary.debits)}</dd>
            <dt>Posted balance</dt><dd>{money(summary.posted)}</dd>
            <dt>Pending debits</dt><dd>{money(summary.pendingDebits)}</dd>
            <dt>Available balance</dt><dd>{money(summary.available)}</dd>
          </dl>
          <p>Pending credits of {money(summary.pendingCredits)} become available when posted.
            Balances include the entire account regardless of filters. Same-day entries post in ascending transaction ID order.</p>
        </details>
      </section>
      <section className="cb-ledger">
        <div className="cb-heading">
          <h2>Transactions</h2>
          <span aria-live="polite">{ledger.rows.length} {ledger.rows.length===1 ? 'result' : 'results'}</span>
          <ExportCsv name={'clearbend-'+lastFour+'-activity'} columns={['Date','Transaction ID','Description','Reference','Status','Amount (USD)','Posted balance (USD)']}
            rows={ledger.rows.map(r=>[r.date,r.id,r.description,r.reference,r.status,r.amount,summary.running.get(r.id) ?? null])}/>
        </div>
        {ledger.controls}
        <div className="fin-scroll">
          <table aria-label="Account transactions">
            <thead><tr>{ledger.dateHeader}<th>Description</th><th>Reference</th><th>Status</th><th className="fin-number">Amount</th><th className="fin-number">Posted balance</th><th aria-label="Details"/></tr></thead>
            <tbody>
              {ledger.rows.map(r=><tr key={r.id} onClick={()=>setId(r.id)}>
                <td>{day(r.date)}</td>
                <td><button className="fin-link cb-description">{r.description}</button></td>
                <td>{r.reference}</td>
                <td><Status status={r.status}/></td>
                <td className={'fin-number' + (r.amount > 0 ? ' cb-credit' : '')}>{money(r.amount)}</td>
                <td className="fin-number cb-running">{balance(r)}</td>
                <td><Icon name="arrow"/></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        {!ledger.rows.length && <Empty noun="transactions" clear={ledger.clear}/>}
      </section>
    </main>}
    {current && <Sheet title="Transaction details" close={()=>setId('')}>
      <div className="fin-overline">{current.amount > 0 ? 'Credit' : 'Debit'}</div>
      <div className="fin-sum">{money(current.amount)}</div>
      <p>{current.description}</p>
      <dl>
        <dt>Status</dt><dd><Status status={current.status}/></dd>
        <dt>Date</dt><dd>{day(current.date)}</dd>
        <dt>Reference</dt><dd>{current.reference}</dd>
        <dt>Transaction ID</dt><dd>{current.id}</dd>
        <dt>Account</dt><dd>{current.account ?? account}</dd>
        <dt>Balance after posting</dt><dd>{balance(current)}</dd>
      </dl>
    </Sheet>}
  </div>
}
