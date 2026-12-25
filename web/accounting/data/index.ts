import { AS_OF, START, type Account, type Books, type Client, type Invoice, type LineItem, type Mail, type SourceFile } from '../types'
import { driveReceiptFiles } from '../../../business/receiptSweep.mjs'
import { tradeFor } from './trades'

const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
const day = (month: string, date: number) => month + '-' + String(date).padStart(2, '0')
const months = ['2026-09', '2026-10', '2026-11']
const holidays = ['2026-09-07','2026-10-12','2026-11-11','2026-11-26']
const days: string[] = []
for (let date = START; date <= AS_OF; date = shift(date, 1)) {
  if (![0,6].includes(new Date(date).getUTCDay()) && !holidays.includes(date)) days.push(date)
}
const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')
const money = (cents: number) => (cents / 100).toLocaleString('en-US', {style:'currency', currency:'USD'})
const total = (lines: LineItem[]) => lines.reduce((s, line) => s + line.qty * line.rate, 0)
const firm = 'team@oakridge.example'
const common: [string,string,number][] = [
  ['Elm Commercial Realty','Monthly base rent',234000], ['City Water Services','Water and sewer',15000],
  ['Bright Grid Power','Electric service',33200], ['Trellis Fiber','Business internet',15900],
  ['Coral Risk Partners','Commercial insurance',44150], ['Sparkle Crew','Office cleaning',36200],
  ['Dispatch Parcel','Ground shipments',19820], ['Tandem Print','Color brochures',21500],
  ['Ridge Systems','Managed network services',42950], ['Bayleaf Stationery','Office supplies',13670],
  ['Strata Security','Alarm monitoring',7600], ['Juniper Data','Cloud storage',12900],
  ['Fleetline Services','Vehicle service',40300], ['Greenway Recycling','Recycling pickup',17650],
  ['Red Barn Storage','Records storage unit',23400], ['Fieldstone HR','Payroll administration',19200],
  ['Atlas Cellular','Mobile service',21300], ['Cabinet Supply Co.','Breakroom supplies',8720],
  ['Frame Digital','Website maintenance',32500], ['West Hills Mechanical','HVAC maintenance',14750],
]
const merchants = ['METRO GARAGE','CENTRAL FUEL','MARKET DELI','OFFICE STORE','CITY TAXI','COURIER EXPRESS',
  'TOWN CENTER HOTEL','TRANSIT PASS','HIGHLAND CAFE','METRO HARDWARE','LOCAL PRINT SHOP','STATION MARKET']

export function generate(client: Client): Books {
  const trade = tradeFor(client.name)
  const {scale,prefix} = trade
  // Crew size and subcontract volume vary independently of daily card revenue.
  const directUnits: Record<string,number> = {pine:1, maple:1, westbrook:4, harbor:0, summit:1}
  const extraPayroll: Record<string,number> = {pine:0, maple:112000, westbrook:2150000, harbor:0, summit:985000}
  // Each book has its own stable stream. Rendering another client never advances this one.
  let seed = Number(client.checking)
  function random(max: number) {
    seed = seed * 48271 % 2147483647
    return seed % max
  }
  const base = Number(client.card)
  const opening = {checking: Math.round(4263281 * scale), card: -Math.round(214365 * scale)}
  const books: Books = {opening, movements:[], journal:[], files:[], invoices:[], bills:[], sheets:[], mail:[], cleared:[]}
  const {journal, movements, files, mail, cleared} = books
  const id = (type: string, n:number) => prefix + '-' + type + '-' + (base + n)
  function post(date:string, ref:string, memo:string, debit:string, credit:string, amount:number, documentId?:string) {
    const key = id('JE', journal.length)
    journal.push({id:key, date, ref, memo, documentId, lines:[
      {account:debit, debit:amount, credit:0}, {account:credit, debit:0, credit:amount},
    ]})
    if (date < '2026-11' && [debit,credit].some(a=>a==='Checking'||a==='Credit Card')) cleared.push(key)
  }
  function bank(account:Account, date:string, ref:string, party:string, memo:string, amount:number, documentId?:string) {
    movements.push({id:id('TX', movements.length), account, date, ref, party, memo, amount, documentId})
  }
  function archive(payload:Omit<SourceFile,'id'|'name'>) {
    const suffix = payload.version ? '-v' + payload.version : ''
    const file = {...payload, id:id('F',files.length), name:payload.date + '_' + payload.ref + suffix + '.pdf'}
    files.push(file)
    return file.id
  }
  function send(date:string, address:string, ref:string, subject:string, body:string, attachments:string[] = [],
    folder:Mail['folder']='Inbox', hour=8 + random(9)) {
    const incoming = folder === 'Inbox'
    mail.push({id:id('M',mail.length), thread:prefix + '-' + ref + '-' + address, date,
      time:String(hour).padStart(2,'0') + ':' + String(random(60)).padStart(2,'0'),
      folder, read:!incoming || date<'2026-11-24', from:incoming?address:firm, to:incoming?firm:address,
      subject, body, attachments})
  }
  post(START, 'OPEN-CHK','Opening balance','Checking','Opening Balance Equity',opening.checking)
  post(START, 'OPEN-CC','Opening balance','Opening Balance Equity','Credit Card',-opening.card)

  type Payment = {kind:'bill'|'invoice', record:Invoice, amount:number, date:string, check?:string}
  function pay({kind,record,amount,date,check}: Payment) {
    const outgoing = kind === 'bill'
    const {ref,party,documentId} = record
    record.paid += amount
    const memo = (check || (outgoing ? 'ACH paid' : 'ACH received')) + ' · ' + party
    post(date,ref,memo,outgoing?'Accounts Payable':'Checking',outgoing?'Checking':'Accounts Receivable',amount,documentId)
    if (check) return // A check issued on Nov 30 has yet to reach the bank.
    const next = days[days.indexOf(date)+1]
    const posted = next && next.slice(0,7)===date.slice(0,7) && random(4)===0 ? next : date
    bank('checking',posted,ref,party,memo,outgoing?-amount:amount,documentId)
  }
  const suppliers = [...trade.suppliers, ...common]
  const requests:string[][] = []
  for (const [monthIndex,month] of months.entries()) {
    const november = monthIndex === 2
    const business = days.filter(d=>d.startsWith(month))
    const end = day(month, monthIndex === 1 ? 31 : 30)
    const start = day(month,1)
    const startIndex = days.indexOf(business[0])
    // Bills are recognized on the issue date. Attachments retain all versions.
    for (const [i,[party,desc,price]] of suppliers.entries()) {
      const date = business[Math.floor(i * (business.length - 2) / suppliers.length)]
      const ref = party.toUpperCase().replace(/[^A-Z]/g,'').slice(0,3) + '-' + (base+monthIndex*50+i)
      const revised = november && i===4
      const duplicate = november && i===6
      const rate = i<10 || [13,18,20,21,24,28].includes(i) ? price : Math.round(price * (80+random(40))/100)
      const lines = [{description:desc,qty:i<10?1+random(3)+directUnits[client.id]:1,rate}]
      const due = shift(date, i%2 ? 15 : 30)
      const vendor = 'billing@' + nameKey(party) + '.example'
      if (revised) {
        const first = [...lines,{description:'Priority processing',qty:1,rate:7900}]
        const doc = archive({kind:'bill',party,ref,date,due,amount:total(first),lines:first,memo:'Terms net 30',version:1})
        send(date,vendor,ref,'Invoice ' + ref,'Please find the invoice for ' + desc.toLowerCase() + ' attached. Thank you.',[doc])
      }
      const issued = revised ? shift(date,2) : date
      const amount = total(lines)
      const memo = desc + ' · ' + month
      const doc = archive({kind:'bill',party,ref,date:issued,due,lines,amount,memo,version:revised?2:undefined})
      const record:Invoice = {id:id('B',books.bills.length),ref,date:issued,due,party,memo,total:amount,
        paid:0,credited:0,lines,documentId:doc}
      books.bills.push(record)
      post(issued,ref,party + ' · ' + desc,'Operating Expenses','Accounts Payable',amount,doc)
      if (revised) {
        send(issued,vendor,ref,'Re: Invoice ' + ref,
          'We confirmed standard service for '+desc.toLowerCase()+'. I removed the $79 rush fee. Please replace the earlier invoice with the attached copy. The original due date still applies.',[doc])
        requests.push([date,ref,party + ' · updated invoice',client.contact,'Received'])
      } else if (i%2===0 || i%5===0) {
        const messages = [
          'Hi,\n\nAttached is our statement for ' + desc.toLowerCase() + '. Please include ' + ref + ' in your payment memo.',
          'Your invoice for ' + money(amount) + ' is ready. Payment is due ' + due + '. Let us know if you need a purchase order added.',
          'Thanks for working with us. The attached invoice covers ' + desc.toLowerCase() + ' for ' + client.name + '.',
          'I have attached the signed copy of ' + ref + '. Please let me know once the transfer has been scheduled.',
        ]
        send(date,vendor,ref,party + ' · Invoice ' + ref,messages[random(messages.length)],[doc])
      }
      if (duplicate) {
        send(shift(date,2),client.email,ref,'Fwd: Invoice ' + ref,
          'This also arrived in the office inbox. Can you make sure it’s on the payment run?\n\n' + client.contact,[doc])
        send(shift(date,5),client.email,ref,'Re: Invoice ' + ref,
          'Our field team just forwarded this attachment to me. Is this the one we discussed on the phone?',[doc])
      }
      if (november && i===17) {
        pay({kind:'bill',record,amount,date:AS_OF,check:'Check #'+(base+52)})
      } else if (!(november && [4,6].includes(i))) {
        const paidOn = days[days.indexOf(date)+4+random(6)]
        if (paidOn) pay({kind:'bill',record,amount,date:paidOn})
      }
    }

    for (let i=0; i<27; i++) {
      const party = trade.buyers[(i+monthIndex*4)%trade.buyers.length]
      const date = business[Math.floor(i * business.length / 27)]
      const [description,rate,maxQty] = trade.products[random(trade.products.length)]
      const lines = [{description,rate,qty:1+random(maxQty)}]
      const customer = 'ap@' + nameKey(party) + '.example'
      const ref = id('INV',books.invoices.length)
      const due = shift(date,i<8 ? 14 : 30)
      const amount = total(lines)
      const memo = 'Customer PO ' + (2000+random(7000))
      const doc = archive({kind:'invoice',date,ref,party,amount,memo,due,lines})
      const record:Invoice = {id:ref,date,due,ref,party,memo,total:amount,paid:0,credited:0,lines,documentId:doc}
      books.invoices.push(record)
      post(date,ref,party + ' · ' + description,'Accounts Receivable','Sales',amount,doc)
      if (i%3===0 || i<4) send(date,customer,ref,client.name+' · '+ref,
        'Hello,\n\nPlease find your invoice attached. The total is '+money(amount)+', due '+due+'.\n\nAccounting\n'+client.name,[doc],'Sent')
      if (november && i<4) {
        if (i===0) {
          const partial = Math.floor(amount*6/1000)*100
          pay({kind:'invoice',record,amount:partial,date:business[6]})
          send(business[13],customer,ref,'Re: '+client.name+' · '+ref,
            'We released '+money(partial)+' on '+business[6]+'. The balance is on our December 4 payment run. Please send the updated statement.')
        } else if (i===1) {
          send(business[9],customer,ref,'Question about '+ref,
            'Our approved order lists a different rate for '+description.toLowerCase()+'. We are disputing this charge while purchasing checks the signed quote. Please hold off on reminders.')
        } else if (i===2) {
          const credited = Math.round(amount/5)
          record.credited = credited
          const creditRef = 'CM-' + base
          const credit = archive({kind:'credit',party,date:business[5],ref:creditRef,amount:credited,
            memo:'Service allowance applied to '+ref,lines:[{description:'Allowance · '+ref,rate:credited,qty:1}]})
          post(business[5],ref,party+' · '+creditRef,'Sales Returns','Accounts Receivable',credited,credit)
          send(business[5],customer,ref,'Credit memo '+creditRef+' for '+ref,
            'We applied the agreed allowance to '+ref+'. Your next statement will reflect this adjustment.',[credit],'Sent')
        } else {
          send(business[15],customer,ref,'Re: '+ref,'The signer returns next week. Can we send the payment by ACH on December 3?')
        }
      } else {
        const paidOn = days[days.indexOf(date)+4+random(8)]
        if (paidOn) pay({kind:'invoice',record,amount,date:paidOn})
      }
    }

    // Pay the preceding statement in full. The card and checking statements
    // each show their own side of the transfer under the same bank reference.
    const payment = -opening.card - totalMovement(books,'card',START,shift(start,-1))
    const cardRef = 'PYMT-' + month
    const transfer = business[5]
    bank('card',transfer,cardRef,'Clearbend Bank','Payment received',payment)
    bank('checking',transfer,cardRef,'Clearbend Bank','Business card '+client.card,-payment)
    post(transfer,cardRef,'Credit card autopay','Transfers','Checking',payment)
    post(transfer,cardRef,'Payment from checking','Credit Card','Transfers',payment)

    const cardStores = [...trade.cardMerchants,...merchants]
    for (const [index,date] of business.entries()) {
      const batch = id('ACH',startIndex+index)
      const sales = Math.round(scale * (95000 + random(96000)))
      const fee = Math.round(sales * 293 / 10000)
      const source = trade.depositSource
      bank('checking',date,batch,source,trade.service,sales)
      post(date,batch,source+' · '+trade.service,'Checking','Sales',sales)
      bank('checking',date,batch+'-F',source,'Merchant processing',-fee)
      post(date,batch+'-F',source+' · Processing','Merchant Fees','Checking',fee)
      if (index % 2 === 0) {
        const cost = Math.round(scale * (3900+random(13700)))
        const party = ['Fleetline Express','City Courier','Downtown Parking','Metro Freight'][random(4)]
        const ref = id('EFT',startIndex+index)
        bank('checking',date,ref,party,'Business transport',-cost)
        post(date,ref,party,'Operating Expenses','Checking',cost)
      }
      if (index===8 || index===business.length-2) {
        const ref = id('PR',startIndex+index)
        const amount = Math.round(scale * (749000 + random(150000))) + extraPayroll[client.id]
        bank('checking',date,ref,'Fieldstone HR','Payroll direct deposit',-amount)
        post(date,ref,'Payroll run','Payroll Expenses','Checking',amount)
      }
      for (let j=0; j<2; j++) {
        const ref = id('CC',2*(startIndex+index)+j)
        const merchant = [5,10,13].includes(index) && j===0 ? trade.cardMerchants[0] : cardStores[random(cardStores.length)]
        const amount = merchant==='TOWN CENTER HOTEL' ? 16900+random(7800) : 580+random(9430)
        const filed = !(november && j===0 && [5,13].includes(index))
        const memo = 'Business card •• '+client.card
        const doc = filed ? archive({kind:'receipt',date,ref,party:merchant,amount,memo,
          lines:[{description:'Card purchase at '+merchant,rate:amount,qty:1}]}) : undefined
        post(date,ref,merchant,'Operating Expenses','Credit Card',amount,doc)
        bank('card',date,ref,merchant,memo,-amount,doc)
        if (november && index===5 && !filed) {
          requests.push([business[7],ref,merchant+' · '+money(amount),client.contact,'Requested'])
          send(business[7],client.email,ref,'Card documentation · '+ref,
            'Do you still have the receipt for '+money(amount)+' at '+merchant+' on '+date+'? A photo showing the amount and merchant would work.',[],'Sent')
        }
        if (doc && index%5===0 && j===0) {
          send(date,client.email,ref,'Receipt · '+merchant+' · '+date,
            'Attached is the receipt for the '+money(amount)+' purchase on the company card ending '+client.card+'.\n\n'+client.contact,[doc])
          if (november) requests.push([date,ref,merchant+' · '+money(amount),client.contact,'Received'])
        }
      }
    }
    const bankFee = 1800 + random(1600)
    const feeRef = 'SVC-'+month
    bank('checking',end,feeRef,'Clearbend Bank','Monthly account analysis',-bankFee)
    if (!november) post(end,feeRef,'Monthly account analysis','Bank Fees','Checking',bankFee)
    for (const account of ['checking','card'] as const) {
      const balance = opening[account] + totalMovement(books,account,START,shift(start,-1))
      const closing = balance + totalMovement(books,account,start,end)
      const ref = (account==='card'?'CARD':'CHK')+'-'+client[account]+'-'+month
      const memo = (account==='card'?'Business credit card':'Business checking')+' ending '+client[account]
      archive({kind:'statement',date:end,start,end,account,ref,opening:balance,closing,party:'Clearbend Bank',memo,amount:closing})
    }
  }
  // Source packets arrive separately from the individual vendor threads.
  const novemberFiles = files.filter(f=>f.date.startsWith('2026-11'))
  const packet = novemberFiles.filter(f=>f.kind==='receipt' && f.date==='2026-11-05')
  const firstName = client.contact.split(' ')[0]
  send('2026-11-09',client.email,'CC-PACKET','Thursday card receipts · '+client.card,
    'Hi Taylor,\n\nThe two slips from Thursday were still in my bag. I scanned both pages separately. The charges were '+
    packet.map(f=>money(f.amount)+' at '+f.party).join(' and ')+'.\n\n'+firstName,packet.map(f=>f.id))
  for (const month of months) {
    const docs = files.filter(f=>f.kind==='statement' && f.date.startsWith(month))
    const date = docs[0].date
    send(date, client.email,'STATEMENTS-'+month,'Clearbend statements · '+month,
      'I downloaded the bank and card statements from Clearbend for '+month+'. The checking account ends in '+
      client.checking+' and the card ends in '+client.card+'. Both PDFs are attached.\n\n'+client.contact,docs.map(f=>f.id),'Inbox',19)
    if (month==='2026-11') {
      for (const doc of docs) requests.push([date,doc.ref,doc.memo+' statement',client.contact,'Received'])
    }
  }
  requests.push(['2026-11-24','PAY-11','November payroll register',client.contact,'Requested'])
  send('2026-11-24',client.email,'PAY-11','November payroll register',
    'Could you share the November payroll register once the last payroll clears? Please use the payroll folder for the signed report.',[],'Sent')
  send('2026-11-27',client.email,'PAY-11','Re: November payroll register',
    'Our payroll admin is out until Tuesday. I’ll ask for the signed report once she is back.\n\n'+client.contact)
  send(AS_OF,client.email,'CLOSE-11','November close · '+client.name,
    'Hi '+client.contact.split(' ')[0]+',\n\nI’m working through the November folder. Could you send the following items when you have a moment?\n\n',[],'Drafts')

  const tasks = ['Import activity','Review vendor bills','Match receipts','Reconcile checking','Reconcile business card',
    'Review customer balances','Collect client records','Review financial statements','Close period']
  const close = tasks.map((task,i)=>[
    ['Banking','Payables','Expenses','Banking','Banking','Receivables','Client','Reports','Reports'][i],
    task,['Taylor Kim','Jamie Ross','Morgan Lee'][i%3], day('2026-12',1+Math.floor(i/2)),
    i===0 || i===1 && base%2===1 ? 'Done' : i===6 ? 'Waiting' : i<=3 ? 'In progress' : 'Open',
  ])
  books.sheets.push({id:'close', name:'Month-end close', columns:['Area','Task','Owner','Due','Status'], rows:close},
    {id:'requests',name:'Document requests',columns:['Requested','Reference','Item','Contact','Status'],rows:requests})
  if (client.id === 'summit') {
    for (const file of driveReceiptFiles) {
      if (!files.some(existing => existing.id === file.id)) files.push(structuredClone(file))
    }
  }
  for (const list of [books.bills,books.invoices,movements,files,journal]) {
    list.sort((a,b)=>b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  }
  mail.sort((a,b)=>b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
  return books
}

function totalMovement(books:Books, account:Account, start:string, end:string) {
  return books.movements.reduce((sum, tx) => sum + (tx.account===account && tx.date>=start && tx.date<=end ? tx.amount : 0), 0)
}
