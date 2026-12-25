import { defaultBankRules } from './statementAccounts.mjs'
import { stripeSettlement } from './stripe.mjs'
import { asOf } from './xeroDocuments.mjs'
import { widgetIds, demoNumbers } from './xeroDemo.mjs'
import { createPineRecords, pineAccountsWithHistory } from './xeroPine.mjs'

// Only new Business Books records live here. Existing Store Admin/Payments receivables and the
// shared bank feed stay authoritative and are projected afresh on each read.
export function createPineLedger(store) {
  const ids = [...pineAccountsWithHistory, ...(store.manualBanks ?? [])].map(a => a.id)
  return {
    ...createPineRecords(), payments: {},
    layout: {
      order: [...ids, ...widgetIds.filter(id => !Object.hasOwn(demoNumbers, id))],
      hidden: ids.slice(2), compact: [],
    },
  }
}

export function pineAccounts(store) {
  const accounts = [...pineAccountsWithHistory, ...(store.manualBanks ?? [])]
  if (store.bankOrder) accounts.sort((a,b) => store.bankOrder.indexOf(a.id) - store.bankOrder.indexOf(b.id))
  return accounts.map(account => {
    const payments = store.xeroPine.payments[account.id] ?? []
    return { ...account, synced: [...account.synced, ...payments],
      syncedBalance: payments.reduce((sum,line) => sum + line.amount, account.syncedBalance) }
  })
}

function onlineInvoices(store) {
  const match = store.payoutMatch
  const payout = match && stripeSettlement(store)?.payout
  return store.invoices.map(invoice => {
    const settled = invoice.status === 'Paid'
    const payment = settled && match?.invoiceIds.includes(invoice.id) ? payout : undefined
    const due = settled ? 0 : invoice.balance
    return {
      id: invoice.number, contact: invoice.customer, date: invoice.date, deadline: invoice.due,
      ref: payment ? 'Payments ' + payment.id : 'Online order',
      paid: invoice.amount - due, due, received: invoice.paidDate ?? payment?.date,
      status: settled ? 'paid' : 'awaiting',
    }
  })
}

// Recompute from posted lines, so a payment, bank reconciliation or undo
// changes the reports exactly once. Westhaven also has opening report totals.
function overview(accounts, statements, base, stripeBank = []) {
  const cashFlow = base.cashFlow ?? ['Jul','Aug','Sep','Oct','Nov','Dec'].map(label => ({label, inflow:0, outflow:0}))
  const watchlist = new Map(base.watchlist?.map(row => [row.code, row]))
  let income = base.income ?? 0
  let expenses = base.expenses ?? 0
  function post({ date, amount, coding }) {
    if (date < '2026-01-01' || date > asOf) return
    const month = Number(date.slice(5,7))
    const period = cashFlow[month - 7]
    if (period) period[amount > 0 ? 'inflow' : 'outflow'] += Math.abs(amount)
    if (amount > 0) income += amount
    else expenses -= amount
    if (!coding) return
    const [code, name] = coding.what.split(' — ')
    if (!name) return
    const row = watchlist.get(code) ?? { code, name, month:0, ytd:0 }
    row.ytd += amount
    if (month === 12) row.month += amount
    watchlist.set(code, row)
  }
  for (const account of accounts) {
    const batch = statements.find(row => row.accountId === account.id)
    for (const line of [...account.synced, ...(batch?.lines ?? [])]) if (line.coding) post(line)
  }
  for (const row of stripeBank) if (row.status === 'Reconciled') post(row)
  // No prior-period ledger is available to compute a comparison.
  return { cashFlow, income, expenses, profitChangePercent:0,
    watchlist:[...watchlist.values()].sort((a,b) => a.code.localeCompare(b.code)), claims:base.claims }
}

export function westhavenBooks(books) {
  return { ...books, overview: overview(books.accounts, books.statements, structuredClone(books.overview)) }
}

export function pineBooks(store) {
  const accounts = pineAccounts(store)
  const { payments, claims, profitChangePercent, ...records } = store.xeroPine
  return { ...records, accounts, bankRules: store.bankRules ?? defaultBankRules, statements: store.statements,
    invoices: [...records.invoices, ...onlineInvoices(store)], overview: overview(accounts, store.statements, { claims }, store.stripeBank) }
}
