import { auditEvent, categories } from '../business/bookkeeping.mjs'

// Use the same validation and error types as the other sandbox ledger actions.
export function createTransaction(store, action, { check, fields, date, text, unusedId }) {
  fields(action, ['type','kind','reference','date','amount','memo','contact','account','category','due'])
  const { kind, amount, due } = action
  date(action.date)
  text(action.reference,100)
  text(action.contact,160,kind === 'Journal entry')
  text(action.account,160,kind === 'Bill')
  text(action.category,160)
  text(action.memo,2000,true)
  check(Number.isSafeInteger(amount) && amount > 0,'Enter a positive amount in cents.')
  const reference = action.reference.trim()
  const contact = action.contact.trim()
  const account = action.account.trim()
  const category = action.category.trim()
  const row = { date:action.date, reference, amount, memo:action.memo.trim() }
  if (kind === 'Sales receipt' || kind === 'Journal entry') {
    check(category.toLowerCase() !== account.toLowerCase(), 'Choose distinct debit and credit accounts.')
    const entries = store.journalEntries ??= []
    check(!entries.some(e=>e.reference===reference),'This journal reference is already in use.',409)
    entries.unshift({...row, kind, contact, debit:account, credit:category, id:unusedId(entries,'JE-')})
    return
  }
  check(['Bill','Expense','Check','Team expense'].includes(kind),'Unknown transaction type.')
  check(categories.includes(category),'Choose an expense category.')
  const matches = store.vendors.filter(v=>v.name.toLowerCase() === contact.toLowerCase())
  check(matches.length < 2, 'Several vendors have this name. Choose a distinct vendor.',409)
  let vendor = matches[0]
  if (!vendor) {
    vendor = {id:unusedId(store.vendors,'VEN-'), name:contact, email:'', notes:''}
    store.vendors.push(vendor)
  }
  const vendorId = vendor.id
  if (kind === 'Bill') {
    date(due)
    check(due >= row.date,'Due date cannot precede the bill date.')
    check(!store.bills.some(b=>b.vendorId===vendorId && (b.reference ?? b.id)===reference),'Bill already exists for this vendor.',409)
    store.bills.unshift({...row, id:unusedId(store.bills,'BL-'), vendorId, vendor:vendor.name, category, due,
      orderDate:row.date, orderNo:reference, terms:'Due '+due, items:[{description:row.memo||category,quantity:1,rate:amount}],
      balance:amount, status:'Unpaid', attachment:'', paidOn:null, payment:null, deletedOn:null, duplicateOf:null})
    return
  }
  check(!store.expenses.some(e=>e.vendorId===vendorId && e.reference===reference),'Expense already exists for this payee.',409)
  const expense = {...row, id:unusedId(store.expenses,'EXP-'), vendorId, payee:vendor.name, account, category,
    method:kind, description:row.memo, attachment:'', revision:1}
  store.expenses.unshift(expense)
  store.audits.push(auditEvent(expense,null,new Date().toLocaleString('sv-SE',{timeZone:'America/Chicago'})))
}

export function editCompany(demo, action, { check, fields, date, text, unusedId, find }) {
  if (action.type === 'contact.create') {
    fields(action,['type','name','group'])
    text(action.name,160)
    check(Object.hasOwn(demo.contactGroups,action.group),'Choose a contact group.')
    const group = demo.contactGroups[action.group]
    const name = action.name.trim()
    check(!group.some(n=>n.toLowerCase()===name.toLowerCase()),'Contact already exists in this group.',409)
    group.push(name)
    return
  }
  if (action.type === 'bank.add') {
    fields(action,['type','bank','name','last4'])
    text(action.bank,80)
    text(action.name,80)
    check(typeof action.last4==='string' && /^\d{4}$/.test(action.last4),'Enter the last four digits.')
    const name = action.name.trim()
    check(!demo.accounts.some(a=>a.name.toLowerCase()===name.toLowerCase()),'Choose a different account name.',409)
    demo.accounts.push({id:unusedId(demo.accounts,'DA-'),name,bank:action.bank.trim(),last4:action.last4,
      opening:0, closing:0, synced:[], syncedBalance:0, disconnected:true,status:'Manual account'})
    return
  }
  const {collection, amount} = action
  date(action.date)
  check(Number.isSafeInteger(amount) && amount > 0,'Enter a positive amount in cents.')
  if (action.type === 'document.payment') {
    fields(action,['type','collection','id','amount','date','previousDue','accountId'])
    check(['invoices','bills'].includes(collection),'Choose an invoice or bill.')
    const doc = find(demo[collection],action.id)
    const account = find(demo.accounts,action.accountId)
    check(doc.status==='awaiting' && doc.due===action.previousDue,'Balance changed. Refresh and try again.',409)
    check(amount <= doc.due && action.date >= doc.date,'Check the payment date and outstanding amount.')
    const received = collection === 'invoices'
    account.synced.push({date:action.date,payee:doc.contact,description:doc.ref||doc.id,
      reference:unusedId(account.synced,'PMT-','reference'),amount:received?amount:-amount,
      coding:{who:doc.contact,what:received?'Accounts receivable':'Accounts payable',why:doc.id},source:'Payment'})
    account.syncedBalance += received?amount:-amount
    doc.paid += amount
    doc.due -= amount
    if (!doc.due) {doc.status='paid';doc.received=action.date}
    return
  }
  fields(action,['type','collection','contact','ref','date','deadline','amount','status','repeat'])
  const prefixes = {invoices:'INV-',bills:'B-',purchaseOrders:'PO-',quotes:'QU-'}
  check(Object.hasOwn(prefixes,collection) && typeof collection==='string','Choose a document type.')
  text(action.contact,160)
  text(action.ref,120,true)
  const contact=action.contact.trim(), ref=action.ref.trim()
  const rows=demo[collection]
  const id=unusedId(rows,prefixes[collection])
  if (collection==='quotes' || collection==='purchaseOrders') {
    check(action.status==='draft','Save a draft first.')
    rows.unshift({id,contact,date:action.date,total:amount,status:'draft',ref})
    return
  }
  date(action.deadline)
  check(action.deadline>=action.date,'Due date cannot precede issue date.')
  check(['draft','awaiting','repeating'].includes(action.status),'Choose a valid status.')
  const repeating=action.status==='repeating'
  if (repeating) check(['Week','Month','Year'].includes(action.repeat),'Choose a repeat interval.')
  rows.unshift({id,contact,ref,date:action.date,deadline:action.deadline,paid:0,due:amount,status:action.status,
    ...(repeating?{repeat:action.repeat}:{})})
}
