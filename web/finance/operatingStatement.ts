import type { Deposit } from '../../contract'
import { openingBalance } from '../../business/bank.mjs'

export const traceOrder = (a:Deposit,b:Deposit) => a.id.localeCompare(b.id, 'en', {numeric:true})

// Always build the statement from the entire account. A search changes which
// rows are visible without rewriting the balance at the time of posting.
export function statement(records:Deposit[], from = '', through = '') {
  const ordered = [...records].sort((a,b)=>a.date.localeCompare(b.date) || traceOrder(a,b))
  const rows:Deposit[] = []
  let opening = openingBalance
  let posted = openingBalance
  let credits = 0
  let debits = 0
  let pendingDebits = 0
  let pendingCredits = 0
  const running = new Map<string,number>()
  for (const row of ordered) {
    if (through && row.date > through) break
    if (row.status === 'Posted') {
      posted += row.amount
      if (row.date < from) {
        opening = posted
        continue
      }
      rows.push(row)
      if (row.amount > 0) credits += row.amount
      else debits += row.amount
      running.set(row.id,posted)
    } else if (row.status === 'Pending' && row.date >= from) {
      if (row.amount > 0) pendingCredits += row.amount
      else pendingDebits += row.amount
    }
  }
  return {start:from || ordered[0]?.date, opening, rows, posted, credits, debits, pendingDebits, pendingCredits,
    available:posted + pendingDebits, running}
}
