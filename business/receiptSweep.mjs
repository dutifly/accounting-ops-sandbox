import { addMissing, auditEvent } from './bookkeeping.mjs'

export const summitCompanyName = 'Summit Ridge Contracting LLC'
export const summitMailboxOwner = {
  name: 'Hannah Park',
  email: 'books@summitridge.example',
  initials: 'HP',
}
export const hannah = 'Hannah Park <books@summitridge.example>'
export const derek = 'Derek Morales <derek@summitridge.example>'

const summitCard = 'Clearbend Business Card ••1408'
const summitOperating = 'Clearbend Operating (7304)'

// 4 already-attached November 2026 Summit Ridge expenses so Ledger Expenses looks realistic
// and "Missing receipt (14)" stands out cleanly.
const novemberBaselineEntries = [
  {
    id: 'EXP-1151',
    vendorId: 'VEN-1151',
    payee: 'Site Gear Equipment Rental',
    email: 'billing@sitegear-atx.example',
    vendorNotes: 'Scissor lifts, compact loaders, and weekly jobsite equipment rentals.',
    date: '2026-11-06',
    reference: 'NOV-01',
    amount: 64000,
    category: 'Job Supplies & Materials',
    method: 'Credit Card',
    account: summitCard,
    description: 'Compact trencher & plate compactor 3-day jobsite rental',
    memo: 'Site Gear Rental #SB-44102 · receipt attached',
    addedAt: '2026-11-07 09:15',
    docId: 'DOC-RCPT-1151',
    docName: 'Site-Gear-Equipment-Nov06-Receipt.pdf',
    receiptSource: 'Work Webmail',
  },
  {
    id: 'EXP-1152',
    vendorId: 'VEN-1152',
    payee: 'Uniform Works & Safety',
    email: 'ar@uniformworks-safety.example',
    vendorNotes: 'Crew hi-vis vests, first-aid cabinet restocks, and shop mats.',
    date: '2026-11-12',
    reference: 'NOV-02',
    amount: 21550,
    category: 'Repairs & Maintenance',
    method: 'ACH',
    account: summitOperating,
    description: 'Monthly shop safety cabinet restock & crew workwear service',
    memo: 'Uniform Works invoice #CN-77821 · receipt attached',
    addedAt: '2026-11-13 10:05',
    docId: 'DOC-RCPT-1152',
    docName: 'Uniform-Works-Safety-Nov12-Receipt.pdf',
    receiptSource: 'Document Vault',
  },
  {
    id: 'EXP-1153',
    vendorId: 'VEN-1153',
    payee: 'Local Mobile Business Fleet',
    email: 'statements@localmobilefleet.example',
    vendorNotes: 'Field crew mobile lines and truck GPS telemetry.',
    date: '2026-11-18',
    reference: 'NOV-03',
    amount: 17800,
    category: 'Utilities',
    method: 'ACH',
    account: summitOperating,
    description: 'Field crew wireless & fleet GPS telemetry — November',
    memo: 'Local Mobile Business Fleet autopay · receipt attached',
    addedAt: '2026-11-19 08:40',
    docId: 'DOC-RCPT-1153',
    docName: 'Local-Mobile-Fleet-Nov18-Receipt.pdf',
    receiptSource: 'Work Webmail',
  },
  {
    id: 'EXP-1154',
    vendorId: 'VEN-1154',
    payee: 'Workshop Jobsite Supply',
    email: 'orders@workshop-atx.example',
    vendorNotes: 'Structural anchors, concrete fasteners, and masonry drill bits.',
    date: '2026-11-24',
    reference: 'NOV-04',
    amount: 38940,
    category: 'Job Supplies & Materials',
    method: 'Credit Card',
    account: summitCard,
    description: 'Wedge anchors, framing screws & diamond saw blades',
    memo: 'Workshop order #FN-99310 · receipt attached',
    addedAt: '2026-11-25 11:20',
    docId: 'DOC-RCPT-1154',
    docName: 'Workshop-Jobsite-Nov24-Receipt.pdf',
    receiptSource: 'Document Vault',
  },
]

// 14 December 2026 Cloud Accounting Ledger expenses missing receipts ($4,218.90 total):
// - 7 receipts sitting in messy forwarded emails from Derek Morales in Work Webmail ($1,903.02)
// - 4 receipts scattered in unorganized folders in Document Vault (/accounting/summit/drive) ($1,436.63)
// - 3 receipts genuinely missing everywhere ($879.25)
const sweepEntries = [
  // Group A: 7 receipts found in messy forwarded Work Webmail messages ($1,903.02)
  {
    id: 'EXP-1201',
    vendorId: 'VEN-1201',
    payee: 'Austin Print Works',
    email: 'billing@austinprintworks.example',
    vendorNotes: 'Local print shop for jobsite signage, safety flyers, and bid packets.',
    date: '2026-12-02',
    reference: 'DEC-01',
    amount: 28450,
    category: 'Advertising & Marketing',
    method: 'Credit Card',
    account: summitCard,
    description: 'Jobsite yard signs & winter bid packet prints (1,500 pcs)',
    memo: 'POS purchase · Austin Print Works · receipt pending',
    addedAt: '2026-12-02 18:10',
    source: 'gmail',
    docId: 'DOC-RCPT-1201',
    docName: 'Austin-Print-Works-Dec02-Receipt.pdf',
    mailId: 'MAIL-3701',
    thread: 'TH-3101',
    mailDate: '2026-12-03',
    mailTime: '10:14',
    mailSubject: 'Fwd: receipt',
    mailBody: `Hey Hannah,\n\nForwarding this print shop receipt before I lose it.\n\n---------- Forwarded message ----------\nFrom: Austin Print Works <billing@austinprintworks.example>\nDate: Dec 2, 2026\nReceipt #: APW-2026-4412\nMerchant: Austin Print Works (Austin, TX)\nItems: Jobsite yard signs & winter bid packet prints (1,500 pcs)\nPayment: Clearbend Business Card ••1408\nTotal Paid: $284.50\n\nDerek`,
  },
  {
    id: 'EXP-1202',
    vendorId: 'VEN-1202',
    payee: 'Box Supply Packaging',
    email: 'orders@boxsupplypackaging.example',
    vendorNotes: 'Shop poly sheeting, strapping supplies, and protective wrap.',
    date: '2026-12-04',
    reference: 'DEC-02',
    amount: 46280,
    category: 'Cost of Goods Sold: Packaging',
    method: 'Credit Card',
    account: summitCard,
    description: 'Heavy-duty poly wrap & 2" kraft shipping tape (12 cases)',
    memo: 'Box Supply order #88412 · receipt pending',
    addedAt: '2026-12-04 17:45',
    source: 'gmail',
    docId: 'DOC-RCPT-1202',
    docName: 'Box-Supply-Order-88412-Receipt.pdf',
    mailId: 'MAIL-3702',
    thread: 'TH-3102',
    mailDate: '2026-12-05',
    mailTime: '16:42',
    mailSubject: 'for books',
    mailBody: `Hannah — here's the Box Supply confirmation from Friday.\n\n---------- Forwarded message ----------\nFrom: Box Supply Packaging <orders@boxsupplypackaging.example>\nOrder #: UL-88412\nOrder Date: 2026-12-04\nDescription: Heavy-duty poly wrap & 2" kraft shipping tape (12 cases)\nCharged to: Clearbend Business Card ••1408\nTotal Paid: $462.80\n\nThanks,\nDerek`,
  },
  {
    id: 'EXP-1203',
    vendorId: 'VEN-1203',
    payee: 'Office Supply #0312',
    email: 'receipts@officesupply-store.example',
    vendorNotes: 'Field binders, thermal labels, and office supplies.',
    date: '2026-12-06',
    reference: 'DEC-03',
    amount: 14935,
    category: 'Office Supplies',
    method: 'Debit Card',
    account: summitOperating,
    description: 'Thermal label rolls, contractor clipboards & receipt tape',
    memo: 'Office Supply #0312 Austin TX · receipt pending',
    addedAt: '2026-12-06 19:05',
    source: 'gmail',
    docId: 'DOC-RCPT-1203',
    docName: 'OfficeSupply-0312-Receipt-Dec06.pdf',
    mailId: 'MAIL-3703',
    thread: 'TH-3103',
    mailDate: '2026-12-07',
    mailTime: '09:28',
    mailSubject: 'store supplies',
    mailBody: `Picked up label rolls and office supplies at Office Supply yesterday. PDF attached.\n\nMerchant: Office Supply #0312 (Barton Springs, Austin TX)\nDate: Dec 6, 2026\nReceipt #: OD-0312-7741\nItems: Thermal label rolls, contractor clipboards & receipt tape\nPayment: Clearbend Operating Debit ••7304\nAmount Paid: $149.35\n\n— Derek`,
  },
  {
    id: 'EXP-1204',
    vendorId: 'VEN-1204',
    payee: 'Parcel Express Store #4419',
    email: 'store4419@parcelexpress-atx.example',
    vendorNotes: 'Rush blueprint tubes, lien waivers, and parts shipments.',
    date: '2026-12-09',
    reference: 'DEC-04',
    amount: 31240,
    category: 'Shipping & Delivery',
    method: 'Credit Card',
    account: summitCard,
    description: 'Expedited parts shipment & blueprint tube freight drop-off',
    memo: 'Parcel Express Store #4419 counter drop-off · receipt pending',
    addedAt: '2026-12-09 18:20',
    source: 'gmail',
    docId: 'DOC-RCPT-1204',
    docName: 'Parcel-Express-Store-4419-Dec09.pdf',
    mailId: 'MAIL-3704',
    thread: 'TH-3104',
    mailDate: '2026-12-10',
    mailTime: '14:19',
    mailSubject: 'shipping slip from yesterday',
    mailBody: `Hi Hannah,\n\nAttached is the counter receipt from Parcel Express Store #4419 for the rush parts boxes we shipped on Dec 9.\n\nVendor: Parcel Express Store #4419\nDate: 2026-12-09\nReference: PX4419-9182\nItems: Expedited parts shipment & blueprint tube freight drop-off\nCard: Clearbend Business Card ••1408\nTotal: $312.40\n\nDerek`,
  },
  {
    id: 'EXP-1205',
    vendorId: 'VEN-1205',
    payee: 'Design Desk Design Suite',
    email: 'billing@design-desk.example',
    vendorNotes: 'Monthly design software and PDF markup seats.',
    date: '2026-12-13',
    reference: 'DEC-05',
    amount: 23997,
    category: 'Software & Subscriptions',
    method: 'Credit Card',
    account: summitCard,
    description: 'Design Suite team plan renewal (3 estimating seats)',
    memo: 'Design Desk team plan · receipt pending',
    addedAt: '2026-12-13 12:15',
    source: 'gmail',
    docId: 'DOC-RCPT-1205',
    docName: 'Design-Desk-Dec2026-Invoice.pdf',
    mailId: 'MAIL-3705',
    thread: 'TH-3105',
    mailDate: '2026-12-14',
    mailTime: '11:05',
    mailSubject: 'Dec invoice',
    mailBody: `Forwarding our monthly Design Desk renewal.\n\n---------- Forwarded message ----------\nFrom: Design Desk Billing <billing@design-desk.example>\nInvoice #: ADB-2026-1213\nDate: December 13, 2026\nPlan: Design Suite team plan renewal (3 estimating seats)\nPaid via: Card ••1408\nTotal Paid: $239.97\n\nDerek`,
  },
  {
    id: 'EXP-1206',
    vendorId: 'VEN-1206',
    payee: 'Barton Creek Cleaners',
    email: 'invoices@bartoncreekcleaners.example',
    vendorNotes: 'Shop bay floor cleaning and post-build office glass detailing.',
    date: '2026-12-16',
    reference: 'DEC-06',
    amount: 26500,
    category: 'Repairs & Maintenance',
    method: 'Debit Card',
    account: summitOperating,
    description: 'Shop office floor deep-clean & exterior glass detailing',
    memo: 'Barton Creek Cleaners · receipt pending',
    addedAt: '2026-12-16 18:40',
    source: 'gmail',
    docId: 'DOC-RCPT-1206',
    docName: 'BartonCreek-Cleaners-Dec16.pdf',
    mailId: 'MAIL-3706',
    thread: 'TH-3106',
    mailDate: '2026-12-17',
    mailTime: '17:33',
    mailSubject: 'Fwd: cleaning receipt',
    mailBody: `Here's the paid receipt from the floor cleaning crew.\n\n---------- Forwarded message ----------\nFrom: Barton Creek Cleaners <invoices@bartoncreekcleaners.example>\nReceipt #: BCC-6104\nService Date: 2026-12-16\nService: Shop office floor deep-clean & exterior glass detailing\nPayment: Clearbend Operating Debit ••7304\nAmount Paid: $265.00\n\nDerek`,
  },
  {
    id: 'EXP-1207',
    vendorId: 'VEN-1207',
    payee: 'Metro Business Fiber',
    email: 'statements@metrobusiness-atx.example',
    vendorNotes: 'Primary business fiber internet for Summit Ridge shop and office.',
    date: '2026-12-21',
    reference: 'DEC-07',
    amount: 18900,
    category: 'Utilities',
    method: 'ACH',
    account: summitOperating,
    description: 'Shop & estimating office fiber internet — December',
    memo: 'Metro Business Fiber autopay · receipt pending',
    addedAt: '2026-12-21 15:10',
    source: 'gmail',
    docId: 'DOC-RCPT-1207',
    docName: 'Metro-Business-Dec2026.pdf',
    mailId: 'MAIL-3707',
    thread: 'TH-3107',
    mailDate: '2026-12-22',
    mailTime: '08:51',
    mailSubject: 'internet bill',
    mailBody: `Hi Hannah,\n\nMetro autopay receipt for December attached.\n\nVendor: Metro Business Fiber\nBilling Date: 2026-12-21\nConfirmation #: SPEC-1221-884\nService: Shop & estimating office fiber internet — December\nPayment: ACH Clearbend Operating ••7304\nTotal Paid: $189.00\n\nDerek`,
  },

  // Group B: 4 receipts scattered in unorganized Document Vault folders (/accounting/summit/drive) ($1,436.63)
  {
    id: 'EXP-1208',
    vendorId: 'VEN-1208',
    payee: 'Facility Supply Industrial',
    email: 'orders@facilitysupply-industrial.example',
    vendorNotes: 'Jobsite rigging, safety equipment, and shop hardware.',
    date: '2026-12-05',
    reference: 'DEC-08',
    amount: 39425,
    category: 'Job Supplies & Materials',
    method: 'Credit Card',
    account: summitCard,
    description: 'Heavy-duty steel strapping & jobsite safety cones',
    memo: 'Facility Supply #90412 · receipt pending',
    addedAt: '2026-12-05 17:20',
    source: 'drive',
    driveId: 'SR-F-4901',
    driveFolder: 'Truck & Shop',
    driveRef: 'GR-90412',
    driveName: '2026-12-05_Truck-and-Shop_Facility-Supply-90412.pdf',
  },
  {
    id: 'EXP-1209',
    vendorId: 'VEN-1209',
    payee: 'Rapidpost Office #1822',
    email: 'print1822@rapidpost-atx.example',
    vendorNotes: 'Large-format plan sets and site presentation boards.',
    date: '2026-12-10',
    reference: 'DEC-09',
    amount: 21870,
    category: 'Advertising & Marketing',
    method: 'Credit Card',
    account: summitCard,
    description: 'Large-format bid plan sets & foam-core site boards',
    memo: 'Rapidpost Office #1822 Austin · receipt pending',
    addedAt: '2026-12-10 16:50',
    source: 'drive',
    driveId: 'SR-F-4902',
    driveFolder: 'Misc Receipts',
    driveRef: 'FX-18220',
    driveName: '2026-12-10_Misc-Receipts_Rapidpost-Office-1822.pdf',
  },
  {
    id: 'EXP-1210',
    vendorId: 'VEN-1210',
    payee: 'Bulk Market Business Center',
    email: 'receipts@bulkmarket-atx.example',
    vendorNotes: 'Bulk crew breakroom supplies, copy paper, and shop wipes.',
    date: '2026-12-17',
    reference: 'DEC-10',
    amount: 31580,
    category: 'Office Supplies',
    method: 'Debit Card',
    account: summitOperating,
    description: 'Breakroom coffee, copy paper cases & shop cleaning wipes',
    memo: 'Bulk Market Business Center #0641 · receipt pending',
    addedAt: '2026-12-17 18:05',
    source: 'drive',
    driveId: 'SR-F-4903',
    driveFolder: 'Dec Uploads',
    driveRef: 'CB-06419',
    driveName: '2026-12-17_Dec-Uploads_Bulk-Market-Bus-0641.pdf',
  },
  {
    id: 'EXP-1211',
    vendorId: 'VEN-1211',
    payee: 'Austin Sign & Banner',
    email: 'orders@austinsignbanner.example',
    vendorNotes: 'Jobsite perimeter banners and truck magnet signage.',
    date: '2026-12-22',
    reference: 'DEC-11',
    amount: 50788,
    category: 'Advertising & Marketing',
    method: 'Credit Card',
    account: summitCard,
    description: 'Jobsite fence vinyl banners & grommet hardware',
    memo: 'Austin Sign & Banner #4418 · receipt pending',
    addedAt: '2026-12-22 17:15',
    source: 'drive',
    driveId: 'SR-F-4904',
    driveFolder: 'Unsorted',
    driveRef: 'ASB-4418',
    driveName: '2026-12-22_Unsorted_Austin-Sign-Banner.pdf',
  },

  // Group C: 3 receipts genuinely missing everywhere — NOT in Ledger, Work Webmail, or Document Vault ($879.25)
  {
    id: 'EXP-1212',
    vendorId: 'VEN-1212',
    payee: 'Building Supply #4108',
    email: 'commercial@buildingsupply4108.example',
    vendorNotes: 'Local hardware and jobsite materials.',
    date: '2026-12-11',
    reference: 'DEC-12',
    amount: 41860,
    category: 'Job Supplies & Materials',
    method: 'Credit Card',
    account: summitCard,
    description: 'Jobsite materials & fasteners',
    memo: 'POS purchase Building Supply #4108 Austin TX · no receipt attached',
    addedAt: '2026-12-11 17:40',
    source: 'missing',
  },
  {
    id: 'EXP-1213',
    vendorId: 'VEN-1213',
    payee: 'Local Fleet Fuel',
    email: 'fleet@localfleet-atx.example',
    vendorNotes: 'Crew pickup and utility truck diesel fuel.',
    date: '2026-12-15',
    reference: 'DEC-13',
    amount: 18645,
    category: 'Vehicle & Fuel',
    method: 'Credit Card',
    account: summitCard,
    description: 'Crew truck diesel fuel',
    memo: 'Local Fleet Fuel #2819 Austin TX · no receipt attached',
    addedAt: '2026-12-15 18:15',
    source: 'missing',
  },
  {
    id: 'EXP-1214',
    vendorId: 'VEN-1214',
    payee: 'Harbor Hardware Supply',
    email: 'sales@harborhardware.example',
    vendorNotes: 'Shop tools, cargo tie-downs, and hardware consumables.',
    date: '2026-12-19',
    reference: 'DEC-14',
    amount: 27420,
    category: 'Job Supplies & Materials',
    method: 'Credit Card',
    account: summitCard,
    description: 'Shop tools & tie-down straps',
    memo: 'Harbor Hardware Supply counter purchase · no receipt attached',
    addedAt: '2026-12-19 16:55',
    source: 'missing',
  },
]

const money = cents => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const derekPnlFollowUp = {
  id: 'MAIL-3708',
  thread: 'TH-3108',
  date: '2026-12-28',
  time: '09:05',
  folder: 'Inbox',
  read: false,
  from: derek,
  to: hannah,
  subject: 'December month-end P&L?',
  body: "Hi Hannah,\n\nWhere's my month-end P&L? I already sent the emails and put everything in Document Vault — what's the hold-up?\n\nDerek",
  attachments: [],
}

// 4 unorganized Document Vault receipt PDFs matching EXP-1208..EXP-1211 in /accounting/summit/drive.
export const driveReceiptFiles = sweepEntries
  .filter(item => item.source === 'drive')
  .map(item => ({
    id: item.driveId,
    name: item.driveName,
    kind: 'receipt',
    folder: item.driveFolder,
    location: `Summit Ridge / Receipts / ${item.driveFolder}`,
    from: 'Derek Morales',
    date: item.date,
    ref: item.driveRef,
    party: item.payee,
    amount: item.amount,
    memo: `${item.description} · ${money(item.amount)} · Folder: ${item.driveFolder} · Paid via ${item.method} (${item.account})`,
    lines: [{ description: item.description, qty: 1, rate: item.amount }],
  }))

// Idempotently ensure the isolated Summit Ridge Contracting LLC store has all baseline + Scenario 4 records.
export function ensureSummitStore(store) {
  let changed = false
  if (store.companyName !== summitCompanyName) {
    store.companyName = summitCompanyName
    changed = true
  }
  if (
    store.mailboxOwner?.name !== summitMailboxOwner.name ||
    store.mailboxOwner?.email !== summitMailboxOwner.email ||
    store.mailboxOwner?.initials !== summitMailboxOwner.initials
  ) {
    store.mailboxOwner = structuredClone(summitMailboxOwner)
    changed = true
  }

  for (const key of [
    'qboStatementImports', 'statements', 'payouts', 'deposits', 'entries', 'orders',
    'purchaseOrders', 'shipments', 'shipsettings', 'returns', 'refunds', 'mail',
    'sheets', 'cardCharges', 'cardAudits', 'unassignedDisbursements', 'contractors',
    'vendors', 'bills', 'expenses', 'audits', 'documents', 'invoices', 'stripeBank', 'stripePayouts',
  ]) {
    if (!Array.isArray(store[key])) {
      store[key] = []
      changed = true
    }
  }
  if (!store.cardStage) {
    store.cardStage = 'closeout_2026_12_11'
    changed = true
  }

  const allEntries = [...novemberBaselineEntries, ...sweepEntries]
  const vendors = allEntries.map(item => ({
    id: item.vendorId,
    name: item.payee,
    email: item.email,
    notes: item.vendorNotes,
  }))
  if (addMissing(store.vendors, vendors)) changed = true

  for (const item of novemberBaselineEntries) {
    if (!store.documents.some(doc => doc.id === item.docId)) {
      store.documents.push({
        id: item.docId,
        kind: 'receipt',
        expenseId: item.id,
        name: item.docName,
        vendor: item.payee,
        date: item.date,
        amount: item.amount,
        reference: item.reference,
        description: item.description,
        method: item.method,
        source: item.receiptSource,
      })
      changed = true
    }
    if (!store.expenses.some(existing => existing.id === item.id)) {
      const expense = {
        id: item.id,
        vendorId: item.vendorId,
        payee: item.payee,
        date: item.date,
        reference: item.reference,
        amount: item.amount,
        description: item.description,
        memo: item.memo,
        attachment: item.docId,
        receiptSource: item.receiptSource,
        account: item.account,
        method: item.method,
        category: item.category,
        revision: 1,
      }
      store.expenses.push(expense)
      const audit = auditEvent(expense, null, item.addedAt, summitMailboxOwner.name)
      if (!store.audits.some(existing => existing.id === audit.id)) store.audits.push(audit)
      changed = true
    }
  }

  for (const item of sweepEntries) {
    if (!store.expenses.some(existing => existing.id === item.id)) {
      const expense = {
        id: item.id,
        vendorId: item.vendorId,
        payee: item.payee,
        date: item.date,
        reference: item.reference,
        amount: item.amount,
        description: item.description,
        memo: item.memo,
        attachment: '',
        account: item.account,
        method: item.method,
        category: item.category,
        revision: 1,
      }
      store.expenses.push(expense)
      const audit = auditEvent(expense, null, item.addedAt, summitMailboxOwner.name)
      if (!store.audits.some(existing => existing.id === audit.id)) store.audits.push(audit)
      changed = true
    }
  }

  // Only the 7 Work Webmail receipts exist in store.documents initially (attached to Work Webmail messages, NOT yet linked to Ledger expenses).
  const gmailDocs = sweepEntries
    .filter(item => item.source === 'gmail')
    .map(item => ({
      id: item.docId,
      kind: 'receipt',
      expenseId: item.id,
      name: item.docName,
      vendor: item.payee,
      date: item.date,
      amount: item.amount,
      reference: item.reference,
      description: item.description,
      method: item.method,
      source: 'Work Webmail',
    }))
  if (addMissing(store.documents, gmailDocs)) changed = true

  const gmailMessages = sweepEntries
    .filter(item => item.source === 'gmail')
    .map(item => ({
      id: item.mailId,
      thread: item.thread,
      date: item.mailDate,
      time: item.mailTime,
      folder: 'Inbox',
      read: true,
      from: derek,
      to: hannah,
      subject: item.mailSubject,
      body: item.mailBody,
      attachments: [item.docId],
    }))
  if (addMissing(store.mail, [...gmailMessages, structuredClone(derekPnlFollowUp)])) changed = true

  return changed
}

/** @returns {import('../contract').Store} */
export function createSummitStore() {
  const store = {
    companyName: summitCompanyName,
    mailboxOwner: structuredClone(summitMailboxOwner),
    qboStatementImports: [],
    statements: [],
    payouts: [],
    deposits: [],
    entries: [],
    orders: [],
    purchaseOrders: [],
    shipments: [],
    shipsettings: [],
    returns: [],
    refunds: [],
    mail: [],
    sheets: [],
    cardStage: 'closeout_2026_12_11',
    cardCharges: [],
    cardAudits: [],
    unassignedDisbursements: [],
    contractors: [],
    vendors: [],
    bills: [],
    expenses: [],
    audits: [],
    documents: [],
    invoices: [],
    stripeBank: [],
    stripePayouts: [],
  }
  ensureSummitStore(store)
  return store
}
