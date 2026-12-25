export const claire = 'Claire Lin <books@pineandtrail.example>'
export const evan = 'Evan Mercer <evan@pineandtrail.example>'

export const packaging = 'Cost of Goods Sold: Packaging'
export const categories = [
  packaging,
  'Consulting',
  'Office Supplies',
  'Advertising & Marketing',
  'Job Supplies & Materials',
  'Vehicle & Fuel',
  'Repairs & Maintenance',
  'Shipping & Delivery',
  'Software & Subscriptions',
  'Utilities',
]

// Existing messages can share an ID across different threads.
export function addMissing(rows, records) {
  let changed = false
  for (const record of records) {
    if (rows.some(row => row.id === record.id && row.thread === record.thread)) continue
    rows.push(record)
    changed = true
  }
  return changed
}

const vendor = {
  id: 'VEN-NORTHBOUND', name: 'Northbound Studio LLC', email: 'billing@northboundstudio.example',
  notes: 'Retail display consulting through October 2026. Merchandise packaging effective November 1. Payments by ACH.',
}

const invoices = [
  ['1041', '2026-10-14', 90000, 'October retail display & brand consulting retainer', '2026-10-15 10:12'],
  ['1108', '2026-11-06', 120000, 'Custom kraft gift boxes & insert sleeves (2,400 units)', '2026-11-07 09:24', '11:08'],
  ['1121', '2026-11-19', 80000, 'Protective mailer cartons & branded belly bands (1,600 units)', '2026-11-20 14:15', '11:11'],
]

export function auditEvent(expense, before, timestamp, user = 'Claire Lin') {
  return {
    id: expense.id + '-' + expense.revision, expenseId: expense.id, user,
    timestamp: timestamp + ' CT', event: before === null ? 'Added' : 'Edited',
    before, after: expense.category,
  }
}

export function bookkeeping() {
  const audits = []
  const expenses = invoices.map(([number, date, amount, description, added, edited]) => {
    const expense = {
      id: 'EXP-' + number, vendorId: vendor.id, payee: vendor.name, date, reference: 'NB-' + number,
      amount, description, memo: 'Northbound Studio • Invoice NB-' + number, attachment: 'DOC-NB-' + number,
      account: 'Clearbend Operating (4821)', method: 'ACH', category: 'Consulting', revision: 1,
    }
    audits.push(auditEvent(expense, null, added))
    if (edited) {
      expense.category = packaging
      expense.revision++
      audits.push(auditEvent(expense, 'Consulting', '2026-11-28 ' + edited))
    }
    return expense
  })
  audits.sort((a,b) => a.timestamp.localeCompare(b.timestamp))
  // The issued report is a snapshot. Subsequent edits only affect live reports.
  const documents = expenses.map(e => ({
    id: e.attachment, kind: 'invoice', expenseId: e.id,
    name: 'Northbound-INV-' + e.reference.slice(3) + (e.date.startsWith('2026-10') ? '-Oct' : '-Nov') + '2026.pdf',
  }))
  documents.push({
    id: 'DOC-PNL-NOV2026', kind: 'report', name: 'Pine-and-Trail-Profit-and-Loss-Nov2026.pdf',
    issued: '2026-11-30', expenses: structuredClone(expenses),
  })
  const billing = 'Northbound Studio Billing <' + vendor.email + '>'
  const check = 'Quick check on November Northbound Studio charges ($1,200 and $800)'
  const report = 'Pine & Trail — November 2026 Profit & Loss Report'
  const mail = []
  function message(thread, date, time, from, subject, body, attachments = []) {
    mail.push({
      id: 'MAIL-' + (3360 + mail.length), thread, date, time, from, to: from === claire ? evan : claire,
      folder: from === claire ? 'Sent' : 'Inbox', subject, body, read: thread !== 'TH-2925', attachments,
    })
  }
  for (const e of expenses) {
    message('TH-2904', e.date, '08:30', billing, 'Northbound Studio LLC — Invoice ' + e.reference,
      'Hi Claire,\n\nAttached is invoice ' + e.reference + ' for ' + e.description + '. We received your ACH payment. Thank you!\n\nNorthbound Studio Billing', [e.attachment])
  }
  message('TH-2910', '2026-11-27', '16:15', claire, check,
    "Hi Evan,\n\nAre the Nov 6 payment of $1,200.00 (NB-1108) and the Nov 19 payment of $800.00 (NB-1121) still consulting, like October’s $900.00 retainer (NB-1041)? I’d like to confirm before closing November.\n\nClaire")
  message('TH-2910', '2026-11-28', '09:42', evan, 'Re: ' + check,
    "Hi Claire,\n\nStarting November 1, 2026, Northbound Studio switched from consulting to product packaging for Pine & Trail’s merchandise. I’ve attached both packaging invoices, NB-1108 for the gift boxes and NB-1121 for the cartons.\n\nOctober’s $900.00 charge (NB-1041) was consulting. Please leave the already-issued October Profit & Loss report as-is, without any change or restatement.\n\nEvan",
    ['DOC-NB-1108', 'DOC-NB-1121'])
  message('TH-2910', '2026-11-28', '11:20', claire, 'Re: ' + check,
    "Thanks, Evan. I reclassified NB-1108 ($1,200.00) and NB-1121 ($800.00) from Consulting to Cost of Goods Sold: Packaging. I left October’s $900.00 (NB-1041) in Consulting and the October report untouched.\n\nClaire")
  message('TH-2914', '2026-11-30', '17:05', claire, report,
    'Hi Evan,\n\nAttached is Pine-and-Trail-Profit-and-Loss-Nov2026.pdf for November, with October alongside for comparison. November net income was $20,600.00.\n\nClaire', ['DOC-PNL-NOV2026'])
  message('TH-2914', '2026-11-30', '17:48', evan, 'Re: ' + report,
    'Thanks, Claire. I received the November report.\n\nEvan')
  message('TH-2925', '2026-12-11', '16:05', evan,
    'Question on November P&L — Northbound Studio charges & October report?',
    "Hi Claire,\n\nWhy did Northbound Studio’s fees move from Consulting to Cost of Goods Sold on November’s report? I see +$2,000 Packaging and -$2,000 Consulting. Can you walk me through the changes and confirm whether the October report was changed too?\n\nEvan")
  return { vendors: [{ ...vendor }], expenses, audits, documents, mail }
}

// Append after Cedar in both new and upgraded mailboxes. Existing IDs stay fixed.
export function addStatementMail(store) {
  const documents = ['CB-01','CB-02','CB-03'].map(account => ({
    id: 'DOC-' + account + '-NOV2026', kind: 'statement', name: account + '-2026-11-Redacted.pdf',
  }))
  store.documents.push(...documents)
  store.mail.push({
    id: 'MAIL-3430', thread: 'TH-2930', date: '2026-12-01', time: '09:15', folder: 'Inbox', read: true,
    from: evan, to: claire, subject: 'November PDF bank statements — feeds stopped on Nov 27 (CB-01, CB-02, CB-03)',
    body: 'Hi Claire,\n\nThe Clearbend feeds for CB-01, CB-02 and CB-03 stopped after November 27. The other 19 accounts synced through month-end.\n\nI’ve attached redacted copies of the three full November statements. The first ten transactions on each account are already in the books. Please convert only November 28–30 to CSV and check the descriptions against the PDFs before importing.\n\nThanks,\nEvan',
    attachments: documents.map(doc => doc.id),
  })
  return store
}
