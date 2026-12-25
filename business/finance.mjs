import { account, operating } from './bank.mjs'

const additionalActivity = [
  ['10-09', 'TX-53214', 'HILLVIEW UTILITIES · AUTOPAY', -21289],
  ['10-13', 'ACH-2945', 'Canyon Supply Co. · Pack inventory', -684400],
  ['10-14', 'INV-2140', 'Hill Country Guides · Fall outfitting', 227500],
  ['10-15', 'PR-2610A', 'PAYROLL DESK · Payroll', -947282],
  ['10-20', 'ACH-2981', 'Lone Star Cartons · 12x18 mailers', -43144],
  ['10-22', 'ACH-3021', 'Granite Peak Imports · Fall tent order', -1660500],
  ['10-27', 'TX-53318', 'Parcel Express · Weekly invoice', -69125],
  ['10-29', 'INV-2146', 'Barton Creek Canoe Club · Dry bags', 136000],
  ['10-30', 'PR-2610B', 'PAYROLL DESK · Payroll', -1047184],
  ['11-02', 'LEASE-11', 'South Congress Storage · November', -340000],
  ['11-04', 'TX-53441', 'Postal Service · Shipping labels', -48923],
  ['11-05', 'CC-1031', 'Clearbend Business Card · October statement', -487662],
  ['11-06', 'INV-2150', 'Pedernales Outfitters · Wholesale', 319850],
  ['11-09', 'CH-1194', 'Hilltop Mills · Down quilt restock', -534050],
  ['11-12', 'ACH-3640', 'Trail Days Co-op · Vendor credit', 12900],
  ['11-13', 'PR-2611A', 'PAYROLL DESK · Payroll', -982365],
  ['11-18', 'TX-53611', 'HILLVIEW UTILITIES · AUTOPAY', -18997],
  ['11-19', 'ACH-3778', 'Granite Peak Imports · Holiday stock', -2038400],
  ['11-20', 'INV-2154', 'Riverbend Camp · Winter equipment', 325000],
  ['11-23', 'TX-53648', 'Parcel Express · Weekly invoice', -80442],
  ['11-27', 'WIRE-71', 'North Loop Textiles · Deposit', -225000],
  ['11-30', 'PR-2611B', 'PAYROLL DESK · Payroll', -1191616],
  ['11-30', 'FEE-11', 'Account analysis fee · November', -2500],
  ['12-01', 'LEASE-12', 'South Congress Storage · December', -340000],
  ['12-02', 'INV-2159', 'Hill Country Guides · Holiday gift packs', 141000],
  ['12-03', 'ACH-4558', 'Canyon Supply Co. · Packs and coolers', -1183000],
  ['12-04', 'CC-1130', 'Clearbend Business Card · November statement', -552855],
  ['12-04', 'TX-53864', 'Postal Service · Shipping labels', -74398],
  ['12-07', 'CH-1203', 'Lone Star Cartons · Corrugated cases', -92864],
  ['12-08', 'INV-2162', 'Riverbend Camp · Spring deposit', 325000],
  ['12-08', 'TX-53901', 'Parcel Express · Weekly invoice', -114532],
  ['12-09', 'ACH-4889', 'Parcel claim · Broken tent poles', 17250],
  ['12-10', 'ACH-4931', 'Marfa Equipment Sales · Kitchen sets and mugs', -517890],
  ['12-10', 'TX-53968', 'State Street Print · Packing slips', -34866],
  ['12-11', 'WIRE-72', 'North Loop Textiles · Final payment', -225000],
  ['12-11', 'FEE-72', 'Domestic outgoing wire fee', -1500],
  ['12-11', 'INV-2166', 'Summit School · ACH credit', 678000, 'Pending'],
  ['12-11', 'TX-54013', 'Postal Service · Shipping labels', -31219, 'Pending'],
]

// Clearbend's posting dates for ACH batches that missed the same-day cutoff.
const bankDates = new Map([
  ['PO-1001', '2026-10-13'], ['PO-1002', '2026-10-13'],
  ['PO-1007', '2026-10-20'], ['PO-1016', '2026-11-02'],
  ['PO-1023', '2026-11-12'], ['PO-1033', '2026-11-27'],
  ['PO-1037', '2026-12-03'], ['PO-1042', '2026-12-08'],
  ['PO-1045', '2026-12-10'], ['PO-1049', '2026-12-11'],
])

// Keep the settlement trace IDs intact when upgrading an existing workspace.
export function addExpensePayments(store) {
  let changed = false
  for (const expense of store.expenses) {
    if (expense.vendorId !== 'VEN-NORTHBOUND' || expense.method !== 'ACH') continue
    const id = 'CB-' + expense.id
    if (store.deposits.some(row => row.id === id)) continue
    store.deposits.push({
      id, date: expense.date, reference: expense.reference, amount: -expense.amount,
      description: 'ACH DEBIT ' + expense.payee.toUpperCase(), status: 'Posted', account: operating,
    })
    changed = true
  }
  return changed
}

export function finance(payouts) {
  const activity = additionalActivity.map(([day, reference, description, amount, status = 'Posted']) => ({
    date: '2026-' + day, reference, description, amount, status,
  }))
  for (const { date, id, net } of payouts) {
    activity.push({ date: bankDates.get(id) ?? date, reference: id, amount: net,
      description: 'STORE PAYMENTS · ACH ' + id, status: 'Posted' })
  }
  activity.sort((a, b) => a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference))
  let trace = 826371
  const deposits = activity.map(row => {
    trace += 7 + Math.abs(row.amount) % 59
    return { id: 'CB-' + trace, ...row }
  })
  const entries = []
  function record(date, reference, amount, memo) {
    entries.push({ id: 'DEP-' + (24513 + entries.length), date, reference, amount, account, memo })
  }
  for (const row of deposits) {
    if (row.status !== 'Posted' || row.amount <= 0 || row.reference === 'PO-1045') continue
    const { date, reference, amount, description } = row
    const memo = reference.startsWith('PO-') ? 'Store Payments · Online store' : description
    record(date, reference, reference === 'PO-1042' ? 824050 : amount, memo)
    if (reference === 'PO-1048') record(date, reference, amount, 'Store Admin clearing · ACH transfer')
  }
  return { deposits: deposits.reverse(), entries: entries.reverse() }
}
