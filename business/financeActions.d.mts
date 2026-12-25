export type QboRecord = {
  type:'qbo.create', kind:'Expense'|'Check'|'Team expense'|'Bill'|'Sales receipt'|'Journal entry',
  reference:string, date:string, amount:number, memo:string,
  contact:string, account:string, category:string, due:string
}
export type JournalRow = {
  id:string, kind:'Sales receipt'|'Journal entry', reference:string, date:string, amount:number,
  memo:string, contact:string, debit:string, credit:string
}
export type DocumentAction = {
  type:'document.create', collection:'invoices'|'bills'|'quotes'|'purchaseOrders',
  contact:string, ref:string, date:string, deadline:string, amount:number,
  status:'draft'|'awaiting'|'repeating', repeat:string
}
export type DemoAction = DocumentAction
  | {type:'document.payment',collection:'invoices'|'bills',id:string,amount:number,date:string,previousDue:number,accountId:string}
  | {type:'contact.create',name:string,group:string}
  | {type:'bank.add',name:string,bank:string,last4:string}
