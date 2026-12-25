// Raw business records only. USD amounts are integer cents. Dates are ISO, Austin local time.
// Historical captures are positive and settled refunds are negative. Fees apply to the whole payout.
export type PayoutTransaction = {id:string, date:string, type:'Charge'|'Refund', orderId:string, amount:number}
export type Payout = {id:string, date:string, gross:number, fees:number, refunds:number, net:number, status:string, transactions:PayoutTransaction[]}
export type Deposit = {account?:string, id:string, date:string, reference:string, amount:number, description:string, status:string}
export type Entry = {id:string, date:string, reference:string, amount:number, account:string, memo:string}
export type ShippingAddress = {name:string, address1:string, address2:string, city:string, state:string, zip:string, country:string}
export type OrderEvent = {id:string, timestamp:string, actor:string, message:string}
export type Order = {id:string, date:string, createdAt:string, customer:string, email:string, item:string, sku:string, qty:number, total:number, fulfillment:string, payment:string, customerId:string, method:string, transactionId:string, payoutId:string|null, shippingAddress:ShippingAddress, timeline:OrderEvent[]}
export type PurchaseOrderStatus = 'Ordered'|'Partial'|'Received'
export type PurchaseOrderLine = {id:string, sku:string, product:string, variant:string, ordered:number, received:number, rejected:number, remaining:number, unitCost:number}
export type PurchaseOrderReceipt = {id:string, date:string, packingSlip:string, sku:string, item:string, packingSlipQty:number, acceptedQty:number, rejectedQty:number, note:string}
export type PurchaseOrder = {id:string, poNumber:string, supplierId:string, supplier:string, destination:string, status:PurchaseOrderStatus, orderedDate:string, expectedDate:string, lines:PurchaseOrderLine[], receipts:PurchaseOrderReceipt[], notes:string, timeline:OrderEvent[]}
export type ShipmentStatus = 'Label Printed'|'Voided'|'Awaiting Shipment'|'Shipped'
export type Shipment = {id:string, orderId:string, batchId:string|null, customer:string, email:string, item:string, sku:string, qty:number, carrier:string, service:string, trackingNumber:string|null, voidedTracking:string[], status:ShipmentStatus, orderCreatedAt:string, importedAt:string, labelPrintedAt:string|null, voidedAt:string|null, shippingAddress:ShippingAddress, labelAddress?:ShippingAddress}
export type ShipStationSettings = {id:string, storeName:string, platform:string, importDelayMinutes:number, defaultCarrier:string, nextPickup:string, autoImport:boolean, lastSyncAt:string}
export type ReturnItem = {id:string, orderId:string, date:string, status:string, qty:number, reason:string}
export type Refund = {id:string, orderId:string, date:string, amount:number, status:string, method:string, note:string, payoutId:string|null}
export type MailHeaders = {
  mode?: 'compose' | 'reply' | 'forward'
  messageId?: string
  replyTo?: string
  inReplyTo?: string
  references?: string[]
  forwardedFrom?: string
}
export type Mail = MailHeaders & {id:string, thread:string, folder:'Inbox'|'Sent'|'Drafts', date:string, time?:string, from:string, to:string, cc?:string, subject:string, body:string, read:boolean, label?:string, attachments?:string[]}
export type Vendor = {id:string, name:string, email:string, notes:string, address?:string}
export type CardStage = 'closeout_2026_12_11' | 'tax_dispute_2027_02_08'
export type CardCategory =
  | 'Ask My Accountant'
  | 'Repairs & Maintenance'
  | "Equity: Owner's Draw"
  | 'Packaging / Shipping Supplies'
  | 'Shipping & Delivery'
  | 'Software & Subscriptions'
  | 'Utilities'
  | 'Office Supplies'
  | 'Advertising & Marketing'
export type CardCharge = {
  id:string, date:string, account:string, merchant:string, amount:number, bankMemo:string,
  initialCategory:CardCategory, category:CardCategory, accountCode:string, taxTreatment:string,
  resolutionNote:string, revision:number
}
export type CardAuditHistory = {
  id:string, chargeId:string, date:string, merchant:string, amount:number, user:string,
  timestamp:string, event:'Reclassified', before:CardCategory, after:CardCategory, treatment:string, note:string
}
export type TaxClass = 'Individual/sole proprietor' | 'Partnership' | 'LLC (Partnership)' | 'C Corporation' | 'S Corporation'
export type ContractorPayment = {
  date:string, method:string, account:string, amount:number, category:string, mapped:boolean,
  reference?:string, memo?:string, originalCategory?:string, mappedBy?:string, mappedOn?:string
}
export type Contractor = {
  id:string, w9:TaxClass|'Not entered in ledger'|'LLC'|'Missing', tin:string|null,
  originalW9?:string, payments:ContractorPayment[]
}
export type Bill = {
  reference?:string
  id:string, vendorId:string, vendor:string, category:string, date:string, due:string, terms:string,
  orderDate:string, orderNo:string, items:{description:string, quantity:number, rate:number}[],
  amount:number, balance:number, status:'Paid'|'Unpaid'|'Deleted', memo:string, attachment:string,
  paidOn:string|null, payment:string|null, deletedOn?:string|null, voidedOn?:string|null, duplicateOf:string|null
}
export type Expense = Entry & {
  vendorId:string, payee:string, description:string, attachment:string, receiptSource?:string, method:string,
  category:string, revision:number
}
export type AuditHistory = {
  id:string, expenseId?:string, billId?:string, payee?:string, reference?:string, date?:string, amount?:number,
  field?:string, user:string, timestamp:string, event:'Added'|'Edited'|'Deleted', before:string|null, after:string
}
export type StoreDocument = {id:string, name:string} & (
  {kind:'statement'} | {kind:'w9'} | {kind:'bill', billId:string} | {kind:'invoice', expenseId:string}
  | {kind:'receipt', expenseId?:string, vendor?:string, date?:string, amount?:number, reference?:string, description?:string, method?:string, source?:string}
  | {kind:'report', issued:string, expenses:Expense[]}
)
export type Sheet = {id:string, name:string, columns:string[], rows:string[][]}
export type Coding = { who:string, what:string, why:string }
export type BankRule = {terms:string[], who:string, what:string}
export type StatementLine = { source?:'Payment', discussion?:string, date:string, amount:number, payee:string, description:string, reference:string, coding?:Coding }
export type StatementBatch = { importedAt?:string, id:string, accountId:string, filename:string, lines:StatementLine[], closing:number, start:string, end:string }
export type SalesInvoice = {id:string,number:string,customer:string,date:string,due:string,amount:number,balance:number,status:'Paid'|'Open',paidDate?:string}
export type StripeTransaction = {id:string,type:'Charge'|'Refund',invoiceId:string,number:string,customer:string,date:string,gross:number,fee:number,net:number,originalCharge?:string}
export type StripeDeposit = {id:string,date:string,description:string,reference:string,amount:number,accountId:string,posted:string,status:string}
export type XeroDemo = {
  quotes:{id:string,ref?:string,date?:string,contact:string,status:string,total:number}[]
  purchaseOrders:{id:string,ref?:string,contact:string,status:string,date:string,total:number}[]
  accounts:import('./business/statementAccounts.mjs').StatementAccount[]
  overview:import('./business/xeroOverview.mjs').XeroOverview
  contactGroups:Record<string,string[]>
  statements:StatementBatch[]
  bankRules:BankRule[]
  layout:{order:string[],hidden:string[],compact:string[]}
  tasks:string[]
  invoices:import('./business/xeroDocuments.mjs').XeroDocument[]
  bills:import('./business/xeroDocuments.mjs').XeroDocument[]
}
export type MailboxOwner = { name:string, email:string, initials:string }
export type Store = {
  companyName?:string
  mailboxOwner?:MailboxOwner
  journalEntries?:import('./business/financeActions.mjs').JournalRow[]
  xeroOrganization?:'pth'|'wsc'
  xeroDemo:XeroDemo
  bankRules?:BankRule[]
  manualBanks?:import('./business/statementAccounts.mjs').StatementAccount[]
  bankOrder?:string[]
  invoices:SalesInvoice[], stripeBank:StripeDeposit[],
  stripePayouts:{id:string,date:string,destination:string,status:string,currency:string,amount:number,transactions?:StripeTransaction[],revision?:number}[],
  payoutMatch?:{payoutId?:string,invoiceIds:string[],fee:number,refund:number,refundId:string,journal:{account:string,debit:number,credit:number}[]},
  qboStatementImports:StatementBatch[], statements:StatementBatch[], payouts:Payout[], deposits:Deposit[], entries:Entry[], orders:Order[], purchaseOrders:PurchaseOrder[], shipments:Shipment[], shipsettings:ShipStationSettings[], returns:ReturnItem[], refunds:Refund[], mail:Mail[], sheets:Sheet[],
  cardStage:CardStage, cardCharges:CardCharge[], cardAudits:CardAuditHistory[],
  unassignedDisbursements:(ContractorPayment & {reference:string, memo:string})[],
  contractors:Contractor[], vendors:Vendor[], bills:Bill[], expenses:Expense[], audits:AuditHistory[], documents:StoreDocument[]}
export type AppId = 'stripe'|'xero'|'shopify'|'shipstation'|'bank'|'quickbooks'|'gmail'|'sheets'
export type BankingAction =
  | {type:'bank.rules', rules:BankRule[], previous:BankRule[]}
  | {type:'statement.redo', id:string, references:string[]}
  | {type:'statement.discuss', id:string, reference:string, note:string}
  | {type:'statement.import', accountId:string, filename:string, csv:string}
  | {type:'statement.delete', id:string}
  | {type:'statement.reconcile', id:string, reference:string, coding:Coding}
export type XeroDemoAction =
  | import('./business/financeActions.mjs').DemoAction
  | BankingAction
  | {type:'home.layout', layout:XeroDemo['layout'], previous:XeroDemo['layout']}
  | {type:'home.tasks', tasks:string[], previous:string[]}
export type Action =
  | import('./business/financeActions.mjs').QboRecord
  | {type:'xero.demo', action:XeroDemoAction}
  | BankingAction
  | {type:'payout.match',id:string,revision:number,invoiceIds:string[],fee:number,refund:number,refundId:string}
  | {type:'payout.unmatch',id:string,revision:number}
  | {type:'qboStatement.import', accountId:string, filename:string, csv:string}
  | {type:'qboStatement.delete', id:string}
  | {type:'qboStatement.add', id:string, reference:string, coding:Coding}
  | {type:'contractor.link', id:string, reference:string, link:boolean}
  | {type:'contractor.w9', id:string, classification:TaxClass|null, tin:string|null}
  | {type:'contractor.track1099'|'contractor.restore1099', id:string, reference:string}
  | {type:'card.stage', stage:CardStage}
  | {type:'card.reclassify', id:string, category:CardCategory, note:string}
  | {type:'bank.add', name:string, last4:string, bank:string}
  | {type:'bank.order', ids:string[]}
  | {type:'bill.delete'|'bill.void'|'bill.restore', id:string}
  | {type:'expense.category', id:string, category:string, revision:number}
  | {type:'expense.attachment', id:string, revision:number, attachment:string, source?:string}
  | {type:'entry.save', entry:Entry} // empty id creates a deposit
  | {type:'entry.delete', id:string}
  | {type:'order.address', id:string, shippingAddress:ShippingAddress}
  | {type:'po.note', poNumber:string, note:string}
  | {type:'shipment.address', id:string, shippingAddress:ShippingAddress}
  | {type:'shipment.void', id:string}
  | {type:'shipment.reprint', id:string}
  | {type:'shipstation.settings', importDelayMinutes:number}
  | {type:'mail.draft'|'mail.send', mail:Mail & {threadId?:string}} // empty id creates a draft
  | {type:'mail.read'|'mail.unread', id:string, thread?:string}
  | {type:'mail.discard', id:string}
  | {type:'sheet.cell', id:string, row:number, col:number, value:string} // zero-based data row
  | {type:'reset'}
export type AppProps = {store:Store, save:(action:Action)=>Promise<void>}
// GET /api/store, POST /api/action or /api/store with Action, both return Store or {error:string}.
// GET /api/data/:collection?field=value ... for exact-match read access within a browser sandbox.
