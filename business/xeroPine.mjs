import { statementAccounts } from './statementAccounts.mjs'

const wholesaleCustomers = ['Summit Cycle Co.', 'Canyon Outfitters', 'Hill Country Trail Club',
  'Barton Creek Outdoor School', 'Canyon Outfitters', 'Summit Cycle Co.']

// Monthly postings, July through December. Leave the three interrupted feeds intact.
const activity = {
  'CB-04': ['Card Terminal', '4000 — Sales', 38436, 41728, 32528, 39114, 46922, 31510],
  'CB-05': ['Card Terminal', '4000 — Sales', 31867, 29454, 36856, 41725, 51325, 25296],
  'CB-06': ['Card Terminal', '4000 — Sales', 26849, 33536, 37986, 27280, 54110, 31480],
  'CB-07': ['Card Terminal', '4000 — Sales', 22350, 25850, 28914, 35417, 32865, 18230],
  'CB-08': [wholesaleCustomers, '4000 — Sales', 129600, 137600, 158400, 122400, 174000, 86400],
  'CB-09': ['Payroll Desk', '6200 — Payroll', -135420, -148500, -145750, -157240, -162740, -124680],
  'CB-10': ['Clearbend Bank', '6300 — Bank Fees', -1500, -1500, -1500, -1500, -1500, -1500],
  'CB-11': ['Parcel Express', '5200 — Freight', -32522, -31712, -33560, -41850, -52164, -27548],
  'CB-12': ['Facility Supply', '5340 — Facilities & Maintenance Supplies', -12635, -9350, -12445, -18470, -9450, -11450],
  'CB-13': ['Card Terminal', '4000 — Sales', 24710, 31820, 34704, 35148, 35736, 22420],
  'CB-14': ['Card Terminal', '4000 — Sales', 36825, 32720, 40150, 39750, 45150, 27842],
  'CB-15': ['Warehouse Leasing', '6000 — Rent', -34800, -34800, -34800, -34800, -34800, -34800],
  'CB-16': ['Store Admin', '4000 — Sales', 74532, 88410, 81638, 94849, 125897, 62280],
  'CB-17': ['Regional Air', '6220 — Travel', -28120, -20698, -33152, -19750, -39128, -21160],
  'CB-18': ['Bluebonnet Commercial Insurance Inc.', '6230 — Insurance', -45500, -45500, -45500, -46800, -46800, -46800],
  'CB-19': ['Store Admin', '4100 — Sales Returns', -15480, -12500, -8900, -14200, -16580, -10200],
  'CB-20': ['Box Supply', '5310 — Warehouse Supplies', -32140, -36820, -34460, -39144, -48212, -28524],
  'CB-21': ['Summit HVAC & Electrical LLC', '5340 — Facilities & Maintenance Supplies', -41500, -38670, -43900, -41960, -46210, -38560],
  'CB-22': ['Clearbend Bank', '4900 — Interest Income', 11027, 11075, 10912, 11328, 11220, 4962],
}

export const pineAccountsWithHistory = statementAccounts.map(account => {
  if (account.synced.length || !activity[account.id]) return account
  const [merchant, what, ...amounts] = activity[account.id]
  const synced = amounts.map((amount, index) => {
    const payee = Array.isArray(merchant) ? merchant[index] : merchant
    const reference = account.id.replace('-', '') + '-' + String(index + 1).padStart(4, '0')
    const description = payee + ' · ' + account.name
    const day = 2 + (Number(account.id.slice(3)) + index * 3) % 12
    return {date:new Date(Date.UTC(2026, 6 + index, day)).toISOString().slice(0, 10),
      payee, amount, reference, description, coding:{who:payee, what, why:description}}
  })
  // The published balance is fixed. Derive the opening amount from the new history.
  return {...account, synced, opening:account.closing - amounts.reduce((sum,n) => sum + n, 0),
    status:'Direct feed active · Synced Dec 14, 2026'}
})

// Pine & Trail's December 14 books. Amounts are USD cents.
function document(id, contact, ref, date, deadline, due, status = 'awaiting') {
  return {id, contact, ref, date, deadline, due, paid:0, status,
    ...(status === 'repeating' ? {repeat:'Month'} : {})}
}

// These November bills were settled by existing East Warehouse bank transactions.
function paidBill(id, reference, date, deadline) {
  const account = statementAccounts.find(account => account.id === 'CB-01')
  const line = account.synced.find(line => line.reference === reference)
  return {...document(id, line.payee, reference, date, deadline, 0, 'paid'),
    paid:-line.amount, received:line.date}
}

export function createPineRecords() {
  const paidInvoices = pineAccountsWithHistory.find(a => a.id === 'CB-08').synced.map((line, index) => {
    const date = new Date(Date.parse(line.date) - 14 * 86400000).toISOString().slice(0, 10)
    return {...document('INV-' + (1026 + index), line.payee, line.reference, date, line.date, 0, 'paid'),
      paid:line.amount, received:line.date}
  })
  const accepted = {id:'QU-0216', contact:'Canyon Outfitters', ref:'Winter trail kits',
    date:'2026-12-04', status:'accepted', total:186000}
  const billed = {id:'PO-0831', contact:'Box Supply', ref:'East Warehouse mailers',
    date:'2026-12-02', status:'billed', total:78450}
  return {
    // Open online invoices are supplied by the Payments ledger.
    invoices: [
      document('INV-1067', accepted.contact, accepted.id, '2026-12-14', '2027-01-13', accepted.total, 'draft'),
      document('INV-1066', 'Hill Country Trail Club', 'Winter hike packs', '2026-12-12', '2026-12-27', 93600, 'approval'),
      document('INV-1065', 'Summit Cycle Co.', 'Hydration packs', '2026-12-10', '2026-12-24', 57800, 'draft'),
      document('INV-1064', 'Barton Creek Outdoor School', 'Gear rental', '2026-12-01', '2026-12-31', 45000, 'repeating'),
      ...paidInvoices.reverse(),
    ],
    bills: [
      document('B-0411', 'Rapidpost', 'FX-88419', '2026-12-14', '2026-12-28', 57128, 'draft'),
      document('B-0410', 'Austin Sign & Awning Co. LLC', 'AS-4237', '2026-12-11', '2026-12-26', 117500, 'approval'),
      {...document('B-0409', 'Pedernales Freight & Rigging Corp.', 'PF-7636', '2026-12-10', '2026-12-24', 165000),
        billableTo:accepted.contact, project:accepted.ref},
      document('B-0408', billed.contact, billed.id, '2026-12-09', '2026-12-16', billed.total),
      document('B-0407', 'Facility Supply', 'GR-513496', '2026-12-04', '2026-12-18', 49870),
      document('B-0406', 'Hillview Utilities', 'AE-7741-12', '2026-12-01', '2026-12-21', 41526),
      document('B-0405', 'Warehouse Leasing', 'East Warehouse lease', '2026-12-01', '2026-12-24', 129500, 'repeating'),
      {...document('B-0404', 'Parcel Express', 'PX-92114', '2026-11-30', '2026-12-14', 34980),
        billableTo:'Hill Country Trail Club', project:'Winter hike packs'},
      document('B-0403', 'Summit HVAC & Electrical LLC', 'SH-2081', '2026-11-24', '2026-12-08', 64750),
      document('B-0402', 'Box Supply', 'UL-73854', '2026-11-16', '2026-11-30', 31260),
      paidBill('B-0401', 'CB01-0009', '2026-11-01', '2026-11-24'),
      paidBill('B-0400', 'CB01-0002', '2026-10-28', '2026-11-04'),
    ],
    quotes: [
      {id:'QU-0218', contact:'Hill Country Trail Club', ref:'Spring day packs', date:'2026-12-14', status:'draft', total:134400},
      {id:'QU-0217', contact:'Barton Creek Outdoor School', ref:'Field trip tents', date:'2026-12-09', status:'sent', total:318000},
      accepted,
      {id:'QU-0215', contact:'Summit Cycle Co.', ref:'Bikepacking bags', date:'2026-10-29', status:'expired', total:89400},
    ],
    purchaseOrders: [
      {id:'PO-0834', contact:'Box Supply', ref:'Return cartons', date:'2026-12-14', status:'draft', total:53600},
      {id:'PO-0833', contact:'Facility Supply', ref:'Warehouse safety rails', date:'2026-12-11', status:'approval', total:121840},
      {id:'PO-0832', contact:'Austin Sign & Awning Co. LLC', ref:'Dallas window graphics', date:'2026-12-07', status:'approved', total:83200},
      billed,
    ],
    contactGroups: {
      customers: ['Hill Country Trail Club', 'Barton Creek Outdoor School'],
      suppliers: ['Rapidpost', 'Box Supply', 'Facility Supply', 'Parcel Express', 'Warehouse Leasing', 'Hillview Utilities'],
      contractors: ['Austin Sign & Awning Co. LLC', 'Summit HVAC & Electrical LLC', 'Pedernales Freight & Rigging Corp.'],
      training: ['Barton Creek Outdoor School'],
    },
    tasks: [
      'Confirm the winter trail kit quantities with Canyon Outfitters',
      'Check the East Warehouse delivery receipt for PO-0831',
      'Review the Dallas window graphics proof',
    ],
    claims: {name:'Evan Mercer', initials:'EM', count:2, amount:38672, payCount:1, payAmount:9460},
    profitChangePercent: 0,
  }
}
