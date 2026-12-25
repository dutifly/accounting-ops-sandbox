import { xeroPath } from '../../server/pages.mjs'
import { path as xeroPage, xeroQuery } from '../xero/common'
import { useState } from 'react'
import type { AppProps, Store } from '../../contract'
import { stripeSettlement } from '../../business/stripe.mjs'
import { day, ExportCsv, money } from '../finance/shared'
import { link } from './App'

const account = 'Clearbend Checking ••4418'
const bankingPath = '/quickbooks/banking/stripe'
const xeroBank = xeroPath(true,'bank-accounts')

export function AccountLink({ store, xero, selected }: { store: Store; xero?: boolean; selected?: boolean }) {
  const bank = stripeSettlement(store)?.bank
  return (
    <a
      className={xero ? 'sp-xero-link' : 'qb-tile sp-link'}
      aria-pressed={selected}
      href={link(xero ? xeroBank+'/stripe/reconcile' : bankingPath)}
    >
      <strong>{xero ? 'Clearbend Checking (••4418)' : account}</strong>
      {bank && <>
        <span>
          {store.payoutMatch ? 'Reconciled' : xero ? '1 item to reconcile' : '1 for review'} · {day(bank.date)} · {bank.description}
        </span>
        <b>+{money(bank.amount)} {!store.payoutMatch && ' · No match found'}</b>
      </>}
    </a>
  )
}

export function Register({ store, banking }: { store: Store; banking?: boolean }) {
  const columns = ['Date', 'Description', 'Reference', 'Status', 'Amount']
  const rows = store.stripeBank.map((t) => [t.date, t.description, t.reference, t.posted, t.amount])
  return (
    <section className="sp">
      <header>
        <h2>{account}</h2>
        <ExportCsv name="clearbend-4418" columns={columns} rows={rows} />
      </header>
      <p>Clearbend Bank · Commercial Checking ••4418</p>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
            {banking && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {store.stripeBank.map((t) => (
            <tr key={t.id}>
              <td>{day(t.date)}</td>
              <td>
                <b>{t.description}</b>
              </td>
              <td>{t.reference}</td>
              <td>{banking ? (t.status === 'Unmatched' ? 'No match found' : t.status) : t.posted}</td>
              <td>
                {t.amount > 0 ? '+' : ''}
                {money(t.amount)}
              </td>
              {banking && (
                <td>
                  {stripeSettlement(store, t.reference) && (
                    <a href={link(bankingPath + '/match/' + t.reference)}>{store.payoutMatch ? 'View match' : 'Find match'}</a>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function Invoices({ store }: AppProps) {
  const [filter, setFilter] = useState('All')
  const open = store.invoices.filter((i) => i.status === 'Open')
  const rows = store.invoices
    .filter((i) => filter === 'All' || filter === i.status)
    .map((i) => [i.number, i.customer, i.date, i.due, i.amount, i.balance, i.status])
  const columns = ['Invoice', 'Customer', 'Date', 'Due date', 'Amount', 'Balance', 'Status']
  return (
    <section className="sp">
      <nav>
        Sales　 /　 <a href={link('/quickbooks/invoices')}>Invoices</a>
      </nav>
      <header>
        <h1>Invoices</h1>
        <ExportCsv columns={columns} rows={rows} name="sales-invoices" />
      </header>
      <header>
        <strong>
          {open.length} Open Invoices · {money(open.reduce((sum, i) => sum + i.balance, 0))} open
        </strong>
        <select aria-label="Invoice status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          {['All', 'Open', 'Paid'].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </header>
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((v, i) => (
                <td key={i}>
                  {typeof v === 'number' ? (
                    money(v)
                  ) : i === 6 ? (
                    <span className={v === 'Paid' ? 'sp-paid' : 'sp-open'}>{v}</span>
                  ) : (
                    v
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function cents(value: string) {
  return /^-?\d+(\.\d{1,2})?$/.test(value) ? Math.round(Math.abs(Number(value)) * 100) : NaN
}

export function Match({ store, save, xero, reference }: AppProps & { xero?: boolean; reference?: string }) {
  const settlement = stripeSettlement(store, reference)
  if (!settlement) return <section className="sp">Payout details unavailable.</section>
  return <MatchForm key={settlement.payout.id} {...{ store, save, xero, settlement }}/>
}

function MatchForm({ store, save, xero, settlement }: AppProps & {
  xero?: boolean
  settlement: NonNullable<ReturnType<typeof stripeSettlement>>
}) {
  const [ids, select] = useState<string[]>([])
  const [fees, setFees] = useState('0')
  const [refunds, setRefunds] = useState('0')
  const [busy, setBusy] = useState(false)
  const { bank, payout, charges, refundId } = settlement
  const open = store.invoices.filter((i) => i.status === 'Open')
  const gross = open.reduce((sum, i) => sum + (ids.includes(i.id) ? i.balance : 0), 0)
  const fee = cents(fees),
    refund = cents(refunds)
  const residual = bank.amount - gross + fee + refund
  const match = store.payoutMatch
  function load() {
    select(open.filter(i => charges.some(t => t.invoiceId === i.id)).map(i => i.id))
    setFees((settlement.fee / 100).toFixed(2))
    setRefunds((settlement.refund / 100).toFixed(2))
  }
  async function submit() {
    setBusy(true)
    const base = { id: payout.id, revision: payout.revision }
    try {
      await save(
        match
          ? { ...base, type: 'payout.unmatch' }
          : { ...base, type: 'payout.match', invoiceIds: ids, fee, refund, refundId },
      )
      select([])
      setFees('0')
      setRefunds('0')
    } catch {
      // The app shell displays the server validation error. Keep the selection editable.
      return
    } finally {
      setBusy(false)
    }
  }
  const button = (
    <button className="sp-action" disabled={busy || (!match && residual !== 0)} onClick={submit}>
      {match ? (xero ? 'Undo reconciliation' : 'Undo match') : xero ? 'Reconcile' : 'Confirm match'}
    </button>
  )
  return (
    <section className={'sp sp-match' + (xero ? ' sp-xero' : '')}>
      <a href={link(xero ? xeroBank : bankingPath)}>
        ‹ {xero ? 'Bank accounts' : 'Bank transactions'}
      </a>
      {xero && <> · <a href={xeroPage('invoices')+xeroQuery('awaiting')}>Invoices</a></>}
      {match ? (
        <article>
          <header>
            <h1>Reconciled · {bank.description}</h1>
            {button}
          </header>
          <h2>
            Matched {match.invoiceIds.length} invoices ({money(bank.amount + match.fee + match.refund)}) − {money(match.fee)} fees − {money(match.refund)} refund = {money(bank.amount)} · Residual $0.00
          </h2>
          <table>
            <thead>
              <tr>
                <th>Journal entry</th>
                <th>Debit</th>
                <th>Credit</th>
              </tr>
            </thead>
            <tbody>
              {match.journal.map((j) => (
                <tr key={j.account}>
                  <td>{j.account}</td>
                  <td>{money(j.debit)}</td>
                  <td>{money(j.credit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ) : (
        <>
          <div className="sp-split">
            <article>
              <b>{account}</b>
              <p>{day(bank.date)}</p>
              <h2>{bank.description}</h2>
              {xero ? 'Received' : 'Bank deposit'}
              <h1>{money(bank.amount)}</h1>
              <div className="sp-warning">
                <b>No match found</b>
                <p>
                  No single open invoice matches {money(bank.amount)}. Select multiple open invoices and processor
                  adjustments to resolve the difference.
                </p>
              </div>
            </article>
            <article>
              <header>
                <h2>
                  {xero ? 'Find & Match' : 'Find match'} — Open Invoices ({open.length})
                </h2>
                <button className="sp-load" type="button" disabled={busy} onClick={load}>
                  Load {payout.id} breakdown
                </button>
              </header>
              <table>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {open.map((i) => (
                    <tr key={i.id} aria-selected={ids.includes(i.id)}>
                      <td>
                        <label>
                          <input
                            type="checkbox"
                            checked={ids.includes(i.id)}
                            onChange={(e) =>
                              select(e.target.checked ? [...ids, i.id] : ids.filter((id) => id !== i.id))
                            }
                          />{' '}
                          {i.number}
                        </label>
                      </td>
                      <td>{day(i.date)}</td>
                      <td>{i.customer}</td>
                      <td>{money(i.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h2>{xero ? 'Adjustments' : 'Processor Adjustments (Resolving Difference)'}</h2>
              <label className="sp-adjust">
                {xero ? 'Bank Fee' : 'Payments Processing Fees (6180)'}
                <span>
                  − $ <input inputMode="decimal" value={fees} onChange={(e) => setFees(e.target.value)} />
                </span>
              </label>
              <label className="sp-adjust">
                Prior-Period Refund {refundId && '#' + refundId} (4090 Sales Returns &amp; Refunds)
                <span>
                  − ${' '}
                  <input inputMode="decimal" value={refunds} onChange={(e) => setRefunds(e.target.value)} />
                </span>
              </label>
            </article>
          </div>
          <footer>
            {[
              ['Bank Deposit', bank.amount],
              ['Selected Invoices', gross],
              ['Processing Fees', -fee],
              ['Refunds', -refund],
              ['Residual', residual],
            ].map(([name, value]) => (
              <div key={name}>
                {name}:{' '}
                <strong className={name === 'Residual' ? (residual === 0 ? 'sp-ok' : 'sp-diff') : ''}>
                  {Number.isFinite(value) ? money(Number(value) || 0) : 'Invalid'}
                </strong>
              </div>
            ))}
            {button}
          </footer>
        </>
      )}
    </section>
  )
}
