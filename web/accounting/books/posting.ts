import {AS_OF,START,type Books,type Invoice,type Journal} from '../types'

export type Register='bills'|'invoices'
// Receivables and payables must go through the subledgers.
export const adjustmentAccounts=['Checking','Credit Card','Bank Fees','Merchant Fees','Operating Expenses','Payroll Expenses','Sales','Sales Returns']
export function adjust(books:Books,date:string,ref:string,memo:string,debit:string,credit:string,amount:number) {
  if (!date || date<START || date>AS_OF || !memo.trim() || !ref.trim()) throw new Error('Enter a valid date, reference and memo.')
  if (!validAmount(amount)) throw new Error('Enter an amount above zero and below $1 billion.')
  if (!adjustmentAccounts.includes(debit) || !adjustmentAccounts.includes(credit) || debit===credit) {
    throw new Error('Select two different accounts.')
  }
  if ([debit,credit].includes('Credit Card') && [debit,credit].includes('Checking')) {
    throw new Error('Record adjustments for one statement account at a time.')
  }
  if (books.journal.some(j=>j.ref.toLowerCase()===ref.toLowerCase())) throw new Error('This journal reference already exists.')
  books.journal.push({id:allocate(books.journal,'JE-M'),date,ref,memo,lines:[
    {account:debit,debit:amount,credit:0},{account:credit,debit:0,credit:amount}
  ]})
}
export const outstanding=(row:Invoice)=>row.total-row.paid-row.credited
export const validAmount=(amount:number)=>Number.isSafeInteger(amount) && amount>0 && amount<1e11
function allocate(items:{id:string}[],prefix:string) {
  const used=new Set(items.map(x=>x.id))
  let i=items.length+1
  while(used.has(prefix+i)) i++
  return prefix+i
}

function post(books:Books, row:Invoice, date:string, amount:number, debit:string, credit:string, memo:string) {
  const entry:Journal={
    id:allocate(books.journal,'JE-M'),transactionId:row.id,ref:row.ref,date,memo,documentId:row.documentId,
    lines:[{account:debit,debit:amount,credit:0},{account:credit,debit:0,credit:amount}]
  }
  books.journal.push(entry)
}

// Validate again inside the portfolio write transaction. An open editor may be stale.
export function createDocument(books:Books, register:Register, input:Invoice) {
  const bill=register==='bills'
  if (!input.ref.trim() || !input.party.trim() || !input.lines.length) throw new Error('Enter a reference, name and line items.')
  if (input.date<START || input.date>AS_OF || input.due<input.date) throw new Error('Check the issue and due dates.')
  if (input.lines.some(l=>!l.description.trim() || !Number.isSafeInteger(l.qty) || l.qty<=0 || !validAmount(l.rate)) ||
    !validAmount(input.total) || input.total!==input.lines.reduce((n,l)=>n+l.qty*l.rate,0)) {
    throw new Error('Enter line descriptions, whole quantities and positive amounts under $1 billion.')
  }
  const key=(value:string)=>value.trim().toLowerCase()
  if (books[register].some(r=>key(r.ref)===key(input.ref) && key(r.party)===key(input.party))) {
    throw new Error('This reference already exists for this name.')
  }
  if (input.documentId && books[register].some(r=>r.documentId===input.documentId)) {
    throw new Error('This source file is already linked to a transaction.')
  }
  const row={...input,id:allocate(books[register],bill?'BILL-M':'INV-M')}
  books[register].push(row)
  post(books,row,row.date,row.total,bill?'Operating Expenses':'Accounts Receivable',
    bill?'Accounts Payable':'Sales',(bill?'Bill · ':'Invoice · ')+row.party)
}

export function recordPayment(books:Books, register:Register, original:Invoice, date:string, amount:number) {
  const row=books[register].find(r=>r.id===original.id)
  if (!row || row.paid!==original.paid || row.credited!==original.credited) throw new Error('The balance changed. Reopen the transaction to review it.')
  if (!validAmount(amount) || amount>outstanding(row)) throw new Error('Enter a positive payment up to the open balance.')
  if (date<row.date || date>AS_OF) throw new Error('Check the payment date.')
  const bill=register==='bills'
  row.paid+=amount
  post(books,row,date,amount,bill?'Accounts Payable':'Checking',
    bill?'Checking':'Accounts Receivable',(bill?'Bill payment · ':'Payment received · ')+row.party)
}
