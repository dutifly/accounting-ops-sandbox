import { renderW9 } from './w9.mjs'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { Store, StoreDocument } from '../../contract'
import { comparison, dollars, forPeriod, income, monthOf, months, profitLoss, sales, type Period } from './ledger'

export type LiveReport = { kind:'live', name:string, columns:Period[], period:Period, detail:boolean, account:string }

export async function renderStoreDocument(store:Store, doc:Exclude<StoreDocument,{kind:'statement'}>|LiveReport) {
  if (doc.kind === 'w9') return renderW9(doc.name)
  const pdf = await PDFDocument.create({updateMetadata:false})
  pdf.setTitle(doc.name)
  const page = pdf.addPage([612,792])
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(.13,.19,.23), muted = rgb(.33,.39,.44), accent = rgb(.05,.38,.29)
  function text(value:string, x:number, y:number, size=11, strong=false, right=false, color=ink) {
    const font = strong ? bold : regular
    page.drawText(value,{font,size,x:right ? x-font.widthOfTextAtSize(value,size) : x,y:792-y,color})
  }
  function rule(y:number, height=1, color=rgb(.83,.86,.88)) {
    page.drawRectangle({x:42,y:792-y,width:528,height,color})
  }
  const company = store.companyName || 'Pine & Trail'
  const bookkeeperName = store.mailboxOwner?.name || 'Claire Lin'
  const receiptOwner = store.companyName ? 'Derek Morales  /  Austin, TX' : 'Evan Mercer  /  Austin, TX'
  rule(45,4,accent)
  if (doc.kind === 'bill') {
    const bill = store.bills.find(b => b.id === doc.billId)!
    const vendor = store.vendors.find(v => v.id === bill.vendorId)!
    // Render the source document as issued, independent of subsequent ledger edits.
    const reminder = bill.terms === 'Due on receipt' && bill.date !== bill.orderDate
    text(vendor.name,42,84,21,true)
    text(vendor.address!,42,107,10,false,false,muted)
    text(vendor.email,42,124,10,false,false,muted)
    text(reminder ? 'PAYMENT REMINDER' : 'INVOICE',570,84,19,true,true,accent)
    text('Invoice no.  ' + bill.id,570,112,14,true,true)
    rule(148)
    text('BILL TO',42,185,10,true,false,muted)
    text(company,42,210,16,true)
    text(`Attn. ${bookkeeperName}  /  Austin, TX`,42,232)
    const fields = [[reminder ? 'Reminder date' : 'Invoice date',bill.date],['Order',bill.orderNo],
      ['Original order date',bill.orderDate],['Payment due',bill.due]]
    fields.forEach(([label,value],i)=>{
      text(label,345,185+i*22)
      text(label === 'Order' ? value : new Date(value).toLocaleDateString('en-US', {dateStyle:'medium', timeZone:'UTC'}),570,185+i*22,11,true,true)
    })
    text('DESCRIPTION',42,307,10,true)
    text('QTY',338,307,10,true,true)
    text('UNIT PRICE',445,307,10,true,true)
    text('AMOUNT (USD)',570,307,10,true,true)
    rule(320)
    bill.items.forEach((item,i)=>{
      const y = 350 + i*40
      text(item.description,42,y)
      text(String(item.quantity),338,y,11,false,true)
      text(dollars(item.rate),445,y,11,false,true)
      text(dollars(item.rate * item.quantity),570,y,11,true,true)
      rule(y+15)
    })
    text('Invoice total',330,486,14,true)
    text(dollars(bill.amount),570,486,17,true,true,accent)
    text('NOTES',42,560,10,true,false,accent)
    text(reminder ? 'This reminder was generated automatically. Recent payments may not yet be reflected.'
      : `Terms: ${bill.terms}. Please include the invoice number with your payment.`,42,586)
    if (reminder) text('If you have already paid, please disregard this reminder.',42,608)
  } else if (doc.kind === 'receipt') {
    const e = doc.expenseId ? store.expenses.find(item => item.id === doc.expenseId) : undefined
    const vendorName = doc.vendor ?? e?.payee ?? 'Vendor'
    const date = doc.date ?? e?.date ?? ''
    const amount = doc.amount ?? e?.amount ?? 0
    const ref = doc.reference ?? e?.reference ?? doc.id
    const desc = doc.description ?? e?.description ?? doc.name
    const method = doc.method ?? e?.method ?? 'Card'
    const source = doc.source ?? 'Receipt'
    text(vendorName,42,85,22,true)
    text('Austin, TX  /  Merchant Receipt',42,108,11,false,false,muted)
    text('RECEIPT',570,84,24,true,true,accent)
    text(ref,570,108,14,true,true)
    rule(148)
    text('BILLED TO',42,183,10,true,false,muted)
    text(company,42,207,16,true)
    text(receiptOwner,42,229)
    text('Receipt date',385,187)
    text(date,570,187,11,true,true)
    text('Payment method',385,210)
    text(method,570,210,11,true,true)
    text('Status',385,233)
    text('Paid',570,233,11,true,true,accent)
    text('DESCRIPTION',42,300,10,true)
    text('AMOUNT (USD)',570,300,10,true,true)
    rule(312)
    text(desc,42,342)
    text(dollars(amount),570,342,11,false,true)
    rule(373)
    text('Receipt total',370,407,13,true)
    text(dollars(amount),570,407,15,true,true)
    text('Payment received',370,436)
    text(dollars(amount),570,436,11,false,true)
    text('Balance due',370,465,11,true)
    text('$0.00',570,465,11,true,true)
    text('SOURCE',42,539,10,true,false,accent)
    text(`Original receipt file: ${doc.name} (${source})`,42,563)
    text('Thank you for your business.',42,590)
  } else if (doc.kind === 'invoice') {
    const e = store.expenses.find(item=>item.id===doc.expenseId)!
    text(e.payee,42,85,22,true)
    text('billing@northboundstudio.example',42,108,11,false,false,muted)
    text('INVOICE',570,84,24,true,true,accent)
    text(e.reference,570,108,14,true,true)
    rule(148)
    text('BILL TO',42,183,10,true,false,muted)
    text(company,42,207,16,true)
    text(`Attn. ${bookkeeperName}  /  Austin, TX`,42,229)
    text('Invoice date',385,187)
    text(e.date,570,187,11,true,true)
    text('Payment method',385,210)
    text(e.method,570,210,11,true,true)
    text('Status',385,233)
    text('Paid',570,233,11,true,true,accent)
    text('DESCRIPTION',42,300,10,true)
    text('AMOUNT (USD)',570,300,10,true,true)
    rule(312)
    text(e.description,42,342)
    text(dollars(e.amount),570,342,11,false,true)
    rule(373)
    text('Invoice total',370,407,13,true)
    text(dollars(e.amount),570,407,15,true,true)
    text('Payment received',370,436)
    text(dollars(e.amount),570,436,11,false,true)
    text('Balance due',370,465,11,true)
    text('$0.00',570,465,11,true,true)
    text('NOTES',42,539,10,true,false,accent)
    text(e.date.startsWith('2026-11')
      ? 'Effective November 1, 2026, product packaging replaced our consulting services.'
      : 'October consulting services for retail displays and brand presentation.',42,563)
    text('Thank you for your business.',42,590)
  } else if (doc.kind === 'live' && doc.detail) {
    text(company,42,86,20,true)
    text('Profit and Loss Detail',42,120,25,true)
    text(doc.period+'  /  '+(doc.account || 'All accounts'),42,144,12)
    text('Accrual basis   /   USD',570,86,10,false,true,muted)
    let y = 205
    for (const month of forPeriod(doc.period)) {
      text(month,42,y,13,true,false,accent)
      rule(y+10)
      y+=38
      if (!doc.account || doc.account === income) {
        text('Sales summary',42,y)
        text(income,235,y)
        text(dollars(sales[month] ?? 0),570,y,11,true,true)
        y+=32
      }
      const payments = store.expenses.filter(e=>monthOf(e)===month && (!doc.account || e.category===doc.account))
      for (const e of payments) {
        text(e.date+'   '+e.reference,42,y)
        text(e.category,235,y)
        text(dollars(e.amount),570,y,11,true,true)
        text(e.payee+'   /   '+e.description,42,y+18,10,false,false,muted)
        y+=46
      }
      if (!payments.length && doc.account!==income) text('No transactions for this account.',42,y)
      y+=45
    }
  } else {
    const issued = doc.kind === 'report'
    const columns = issued ? months : doc.columns
    text(company,42,86,20,true)
    text('Profit and Loss',42,120,25,true)
    text(issued ? 'November 2026  /  October comparison' : doc.period,42,144,12)
    text(issued ? 'Issued November 30, 2026' : 'Cloud Accounting Ledger',570,86,11,true,true,accent)
    text('Accrual basis   /   USD',570,111,10,false,true,muted)
    const right = (i:number) => 570-125*(columns.length-1-i)
    columns.forEach((m,i)=>text(m===comparison?'Total':m,right(i),191,11,true,true))
    rule(203)
    profitLoss(issued ? doc.expenses : store.expenses,columns).forEach((row,i)=>{
      const y = 229+i*33
      const strong = row.style !== 'account'
      if (row.style==='net') rule(y+8,28,rgb(.92,.96,.94))
      if (row.style==='total') rule(y-19)
      text(row.label,strong?45:62,y,11,strong)
      row.values.forEach((v,j)=>text(dollars(v),right(j),y,11,strong,true))
    })
  }
  rule(730)
  text(doc.name,42,751,9,false,false,muted)
  text('1 / 1',570,751,9,false,true,muted)
  return new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'})
}
