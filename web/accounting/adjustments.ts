import type { Books, Journal } from './types'
import { validAmount } from './books/posting'

export function isSalesDeposit(entry: Journal) {
  return entry.lines.length === 2 &&
    entry.lines.some(line => line.account === 'Checking' && line.debit > 0) &&
    entry.lines.some(line => line.account === 'Sales' && line.credit > 0)
}

// Change the ledger only. Source files, bank movements and vendor mail remain independent evidence.
export function adjustTotal(books: Books, kind: 'bill' | 'deposit', id: string, amount: number) {
  if (!validAmount(amount)) throw new Error('Enter an amount above zero and below $1 billion.')
  const bill = kind === 'bill' ? books.bills.find(row => row.id === id) : undefined
  const entry = books.journal.find(row => {
    if (kind === 'deposit') return row.id === id && isSalesDeposit(row)
    if (!bill || bill.paid || bill.credited || !row.lines.some(line => line.account === 'Accounts Payable' && line.credit > 0)) return false
    if (row.transactionId) return row.transactionId === bill.id
    // Older entries use the source document or, for manual bills, the vendor and reference.
    return row.ref === bill.ref && row.documentId === bill.documentId && (bill.documentId || row.memo === 'Bill · ' + bill.party)
  })
  if (!entry || entry.lines.length !== 2) throw new Error('Choose an unpaid bill or a sales deposit.')
  if (bill) {
    const lines = bill.lines.filter(line => !line.adjustment)
    const delta = amount - lines.reduce((total, line) => total + line.qty * line.rate, 0)
    if (delta) lines.push({ description: 'Ledger adjustment', qty: 1, rate: delta, adjustment: true })
    bill.lines = lines
    bill.total = amount
  }
  for (const line of entry.lines) {
    if (line.debit) line.debit = amount
    if (line.credit) line.credit = amount
  }
}
