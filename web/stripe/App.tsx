import { useState } from 'react'
import type { AppProps } from '../../contract'
import { day, ExportCsv, money } from '../finance/shared'
import './stripe.css'

export function link(path: string) {
  if (!new URLSearchParams(location.search).has('embedded')) return path
  const url = new URL(path, location.origin)
  return url.pathname + '?embedded=1' + url.hash
}
const columns = ['Type', 'Invoice', 'Customer', 'Gross', 'Fee', 'Net', 'Payment / Refund ID', 'Created']

export default function Stripe({ store }: AppProps) {
  const [search, setSearch] = useState('')
  const detail = location.pathname.split('/')[3]
  const payout = store.stripePayouts.find(p => p.id === detail)
  const transactions = payout?.transactions ?? []
  const charges = transactions.filter((t) => t.type === 'Charge')
  const refunds = transactions.filter((t) => t.type === 'Refund')
  const standard = charges.filter(t => t.fee === Math.round(t.gross * 0.029) + 30)
  const premium = charges.filter(t => t.fee === Math.round(t.gross * 0.03) && !standard.includes(t))
  const summary = [
    [`Charges (${charges.length})`, money(charges.reduce((sum, t) => sum + t.gross, 0))],
    [`Refunds (${refunds.length})`, money(refunds.reduce((sum, t) => sum + t.gross, 0))],
    ['Fees', money(transactions.reduce((sum, t) => sum - t.fee, 0))],
    ['Total', payout && money(payout.amount)],
  ]
  const rows = transactions.map((t) => [
    t.type,
    t.originalCharge ? 'Refund for ' + t.number : t.number,
    t.customer,
    t.gross,
    -t.fee,
    t.net,
    t.id,
    t.date,
  ])
  const query = search.trim().replaceAll(',', '').toLowerCase()
  const matches = (values: (string | number)[]) => values.some(value => {
    const display = typeof value === 'number' ? money(value) : value
    return display.replaceAll(',', '').toLowerCase().includes(query)
      || (typeof value === 'number' && (value / 100).toFixed(2).includes(query))
  })
  const payouts = store.stripePayouts.filter(p=>matches([p.id, p.destination, p.amount, p.currency, p.status, p.date, day(p.date)]))
  const visible = rows.filter(row => matches([...row, day(String(row[7]))]))
  return (
    <div className="sp-dashboard">
      <aside>
        <strong>Payments</strong>
        {['Home', 'Balances', 'Transactions', 'Customers', 'Invoices'].map((name) => (
          <span key={name}>{name}</span>
        ))}
        <a href={link('/stripe/payouts')}>Payouts</a>
      </aside>
      <main className="sp">
        <header>
          <input
            type="search"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <b>Pine &amp; Trail Holdings</b>
        </header>
        {!detail ? (
          <>
            <h1>Payouts</h1>
            {!payouts.length && <p role="status">No payouts found.</p>}
            <table>
              <thead>
                <tr>
                  {['Amount', 'Status', 'Destination', 'Payout ID', 'Arrival date'].map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payouts
                  .map((p) => (
                    <tr
                      key={p.id}
                      onClick={
                        p.transactions ? () => location.assign(link('/stripe/payouts/' + p.id)) : undefined
                      }
                    >
                      <td>
                        <b>{money(p.amount)}</b> USD
                      </td>
                      <td>
                        <span className="sp-paid">{p.status}</span>
                      </td>
                      <td>{p.destination}</td>
                      <td>{p.transactions ? <a href={link('/stripe/payouts/' + p.id)}>{p.id}</a> : p.id}</td>
                      <td>{day(p.date)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        ) : !payout || !transactions.length ? (
          <p>Payout details unavailable.</p>
        ) : (
          <>
            <a href={link('/stripe/payouts')}>Payouts</a>　/　Payout
            <header>
              <h1>
                {money(payout.amount)} <small>{payout.currency}</small> <span className="sp-paid">{payout.status}</span>
              </h1>
              <ExportCsv name={payout.id} columns={columns} rows={visible} />
            </header>
            <div>
              <code>{payout.id}</code>　 ·　 Arrived {day(payout.date)}　 ·　 Destination:{' '}
              {payout.destination}
            </div>
            <section className="sp-summary">
              {summary.map(([label, value]) => (
                <div key={label}>
                  {label}
                  <strong>{value}</strong>
                </div>
              ))}
            </section>
            {standard.length + premium.length === charges.length && (
              <small>Fees　{standard.length} × (2.9% + $0.30)
                {premium.length > 0 && ' plus 3.0% on ' + premium.map(t => t.number).join(', ')}
              </small>
            )}
            <h2>Transactions in this payout ({visible.length})</h2>
            {!visible.length && <p role="status">No transactions found.</p>}
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row[6]}>
                    {row.map((value, i) => (
                      <td key={i}>
                        {typeof value === 'number' ? money(value) : i === 7 ? day(value) : value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </main>
    </div>
  )
}
