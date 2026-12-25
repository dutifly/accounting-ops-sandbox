import { addMissing, claire, evan } from './bookkeeping.mjs'
import { checkingActivity } from './bank.mjs'
import { forms } from './w9Forms.mjs'

const operating = 'Clearbend Operating (4821)'
const services = 'Contract Services'
const repairs = 'Repairs & Maintenance'
const redwoodTransfer = 'ZEL-91426'

const precheckMail = {
  id: 'MAIL-3452', thread: 'TH-2952', date: '2026-12-11', time: '14:36', folder: 'Drafts', read: true,
  label: '1099-w9', from: claire, to: evan,
  subject: '2026 1099 Pre-Check: Action required — Missing W-9 for Redwood Media ($2,800)',
  body: `Hi Evan,

Please request a signed Form W-9 from Redwood Media Productions LLC today and send it to me securely before our January 31, 2027 internal deadline. I found no W-9 or taxpayer identification number (TIN) for Redwood in Cloud Accounting Ledger or Work Webmail.

I checked Cloud Accounting Ledger against Clearbend Checking ••4821 and our accounting Work Webmail on December 11. For our simulation, use a 2026 Form 1099-NEC review threshold of $2,000.00 in non-card payments per contractor.

Redwood Media Productions LLC — $2,800.00, action required
Cloud Accounting Ledger counted only the June 18 check #1084 for $1,500.00. Your September 14 Instant Pay transfer of $1,300.00 for the rest of the photo shoot appears as “INSTANT PAY TO REDWOOD MEDIA PROD” in Clearbend. It was recorded under Promotional Events, which wasn’t mapped to 1099-NEC. Together those payments put Redwood over the threshold.

Oakline Digital Agency LLC — $3,600.00 by ACH, exempt
The signed Oakline-Form-W9.pdf in Work Webmail confirms S Corporation status for the website redesign work.

Summit HVAC & Electrical LLC — $2,900.00 total, no 1099-NEC required
The $1,800.00 paid on Business Card ••3821 falls under the card processor’s Form 1099-K reporting. That leaves $1,100.00 by check, below the threshold.

I have read-only bank access. You handle payments and vendor requests, so I’m counting on you to get Redwood’s form. Without the TIN we can’t complete our e-filing on time. Please flag the missing paperwork for our tax adviser.

Claire`,
}

function bankPayment(reference, category = services) {
  const row = checkingActivity.find(item => item.reference === reference)
  const method = reference.startsWith('ZEL-') ? 'Instant Pay' : /^\d+$/.test(reference) ? 'Check #' + reference : 'ACH'
  return { reference, date: row.date, method, account: operating, amount: -row.amount, category, mapped: true }
}

function card(date, amount, category) {
  return { date, method: 'Credit Card', account: 'Business Card ••3821', amount, category, mapped: false }
}

function overhead() {
  return [
    ['ZEL-92126', 'Meals & Team Events'],
    [redwoodTransfer, 'Advertising & Marketing: Promotional Events'],
    ['UTIL-0910', 'Utilities'],
    ['ACH-R0901', 'Store Rent'],
    ['UTIL-0812', 'Utilities'],
    ['ZEL-72926', 'Shipping & Delivery'],
  ].map(([reference, category]) => ({
    ...bankPayment(reference, category), mapped: false,
    memo: checkingActivity.find(row => row.reference === reference).description,
  }))
}

// Move the register entry, never the underlying bank debit. The original coding
// is retained for undo even after a different vendor was selected by mistake.
export function linkPayment(store, contractor, reference, link) {
  if (link) {
    const index = store.unassignedDisbursements.findIndex(row => row.reference === reference)
    if (index < 0) return false
    const [payment] = store.unassignedDisbursements.splice(index, 1)
    contractor.payments.push({ ...payment, originalCategory: payment.category, category: services,
      mapped: true, mappedBy: 'Claire Lin', mappedOn: '2026-12-11' })
  } else {
    const index = contractor.payments.findIndex(row => row.reference === reference && row.originalCategory)
    if (index < 0) return false
    const [{ originalCategory, mappedBy, mappedOn, ...payment }] = contractor.payments.splice(index, 1)
    store.unassignedDisbursements.push({ ...payment, category: originalCategory, mapped: false })
    store.unassignedDisbursements.sort((a, b) => b.date.localeCompare(a.date))
  }
  return true
}

export function addContractors(store) {
  let changed = false
  function add(rows, record) {
    if (addMissing(rows, [record])) changed = true
  }
  store.contractors ??= []
  function contractor(key, name, email, notes, w9, tin, payments) {
    const id = 'VEN-' + key
    add(store.vendors, { id, name, email, notes })
    add(store.contractors, { id, w9, tin, payments })
  }
  function signed(key, email, notes, references) {
    const form = forms.find(item => item.vendor === key)
    const name = form.business || form.name
    const missing = key === 'OAKLINE'
    const classification = form.classification === 'LLC' ? 'LLC (Partnership)' : form.classification
    contractor(key, name, email, notes, missing ? 'Not entered in ledger' : classification,
      missing ? null : '••-•••' + form.ein.slice(-4), references.map(ref => bankPayment(ref)))
    const id = 'DOC-' + key + '-W9'
    add(store.documents, { id, kind: 'w9', name: form.filename })
    add(store.mail, {
      id: 'MAIL-34' + form.number, thread: 'TH-29' + form.number, date: form.date, time: form.time,
      folder: 'Inbox', read: true, label: '1099-w9', from: `${name} <${email}>`, to: claire,
      subject: form.subject, body: `Hi Claire,\n\n${form.message}\n\nThanks,\n${form.signature}\n${name}`,
      attachments: [id],
    })
  }
  signed('OAKLINE', 'accounting@oaklinedigital.example', 'Website redesign services', ['ACH-0522'])
  contractor('SUMMIT', 'Summit HVAC & Electrical LLC', 'service@summithvac.example',
    'Warehouse HVAC and electrical maintenance', 'LLC (Partnership)', '••-•••6418', [
      card('2026-04-16', 180000, repairs), bankPayment('1091', repairs),
    ])
  contractor('REDWOOD', 'Redwood Media Productions LLC', 'studio@redwoodmedia.example',
    'Commercial product photography', 'Missing', null, [bankPayment('1084')])
  signed('BARTON', 'accounts@bartoncreeklegal.example', 'Business legal counsel', ['ACH-0505', 'ACH-0818'])
  signed('LONESTAR', 'billing@lonestartax.example', 'Accounting and tax planning', ['ACH-0603', 'ACH-0908'])
  signed('HANNAH', 'hannah@hannahbrooks.example', 'Graphic design and trail map illustration', ['ACH-0518', 'ACH-0721'])
  signed('HILL', 'sofia@hillcountryfacility.example', 'Storefront cleaning', ['1077', '1081', '1086', '1090', '1094'])
  contractor('TRAVIS', 'Travis Peak IT Services LLC', 'help@travispeakit.example',
    'POS and Wi-Fi maintenance', 'LLC (Partnership)', '••-•••7361', [bankPayment('ACH-0609'), bankPayment('ACH-0917')])
  contractor('VANCE', 'Marcus Vance', 'marcus@vanceoutdoors.example',
    'Outdoor workshop and clinic host', 'Individual/sole proprietor', '•••-••-3912', [bankPayment('1085'), bankPayment('1096')])
  contractor('BLUEBONNET', 'Bluebonnet Commercial Insurance Inc.', 'billing@bluebonnetins.example',
    'Commercial coverage', 'C Corporation', '••-•••0619', [bankPayment('ACH-0511', 'Insurance')])
  signed('SILVERLEAF', 'finance@silverleafpr.example', 'Summer press campaign', ['ACH-0724'])
  contractor('PEDERNALES', 'Pedernales Freight & Rigging Corp.', 'ar@pedernalesfreight.example',
    'Warehouse equipment rigging', 'C Corporation', '••-•••5731', [bankPayment('ACH-0707')])
  contractor('OUTREACH', 'Outreach Marketing Platform', 'billing@outreach.example',
    'Email marketing subscription', 'Missing', null, [card('2026-03-05', 288000, 'Software subscriptions')])
  contractor('AUSTINSIGN', 'Austin Sign & Awning Co. LLC', 'orders@austinsign.example',
    'Awning repair and installation', 'LLC (Partnership)', '••-•••8164', [
      card('2026-06-23', 185000, repairs), bankPayment('1087', repairs),
    ])
  contractor('RIDGEWAY', 'Ridgeway Equipment Rental LLC', 'billing@ridgewayrental.example',
    'Lift rental and operator services', 'Missing', null, [
      card('2026-08-04', 140000, 'Equipment rental'), bankPayment('ACH-0821'),
    ])
  contractor('CANOPY', 'Canopy Cloud Hosting Inc.', 'billing@canopycloud.example',
    'Managed web hosting', 'Missing', null, [card('2026-02-09', 216000, 'Web hosting')])
  contractor('BALCONES', 'Balcones Pest & Termite LLC', 'service@balconespest.example',
    'Warehouse pest control', 'Missing', null, ['ACH-0506', 'ACH-0630', 'ACH-0805', 'ACH-0930'].map(ref => bankPayment(ref, repairs)))
  contractor('CONGRESS', 'South Congress Locksmith LLC', 'office@soclocksmith.example',
    'Storefront lock replacement', 'Missing', null, [bankPayment('1080', repairs)])
  contractor('ZILKER', 'Zilker Window Tinting & Graphics LLC', 'sales@zilkergraphics.example',
    'Storefront window film installation', 'Missing', null, [bankPayment('1093')])
  contractor('EASTSIDE', 'Eastside Espresso Machine Repair', 'service@eastsideespresso.example',
    'Staff kitchen espresso machine repair', 'Missing', null, [bankPayment('ZEL-62226', repairs)])
  for (const movement of checkingActivity) add(store.deposits, { ...movement })
  if (!store.unassignedDisbursements) {
    // Upgrade the three-vendor seed. Preserve an already completed manual link.
    const redwood = store.contractors.find(c => c.id === 'VEN-REDWOOD')
    const linked = redwood.payments.some(row => row.editable && row.mapped)
    redwood.payments = redwood.payments.filter(row => !row.editable)
    store.unassignedDisbursements = overhead()
    if (linked) linkPayment(store, redwood, redwoodTransfer, true)
    changed = true
  }
  return changed
}
