// USD cents. Only the already-posted feed is shared with the accounting apps.
// Each row carries the amount for CB-01, CB-02 and CB-03, respectively.
const feed = [
  [2, 'STORE ADMIN *TRANSFER 8720', 'Store Admin', '4000 — Sales', 182500, 135000, 120000],
  [4, 'RAPIDPOST *77410829', 'Rapidpost', '5200 — Freight', -23750, -8410, -13850],
  [6, 'MARKET MKTP US*2K84L9', 'Online Marketplace', '6100 — Office Supplies', -12498, -11350, -14150],
  [9, 'PAYMENTS *PAYOUT 2019', 'Payments', '4000 — Sales', 210000, 97500, 104000],
  [12, 'HILLVIEW UTILITIES *AUTOPAY', 'Hillview Utilities', '6120 — Utilities', -38200, -21400, -32800],
  [16, 'STORE ADMIN *TRANSFER 8786', 'Store Admin', '4000 — Sales', 147500, 77500, 136000],
  [18, 'FUEL STOP 57442910', 'Fuel Stop', '6210 — Fuel', -16500, -12124, -11200],
  [20, 'PAYROLL DESK *PAYROLL 8821', 'Payroll Desk', '6200 — Payroll', -80900, -42500, -95000],
  [24, 'WAREHOUSE *FAC LEASE', 'Warehouse Leasing', '6000 — Rent', -129500, -69500, -142000],
  [27, 'TERMINAL *TRANSFER 1527', 'Card Terminal', '4000 — Sales', 113715, 137760, 53845],
]

function syncedLines(id, index) {
  return feed.map(([day, description, payee, what, ...amounts], i) => ({
    date: '2026-11-' + String(day).padStart(2,'0'), description, payee,
    reference: id.replace('-','') + '-' + String(i+1).padStart(4,'0'), amount: amounts[index],
    coding: { who: payee, what, why: description },
  }))
}

export const clientName = 'Pine & Trail Holdings LLC'
export const statementAccounts = [
  ['Clearbend Operating 01 — East Warehouse', '7741', 2298368, 1862500],
  ['Clearbend Operating 02 — Facilities & Stores', '7758', 1305203, 942017],
  ['Clearbend Operating 03 — Austin Flagship Retail', '7764', 903379, 715033],
  ['Dallas Retail', '7781', 1263128],
  ['Houston Retail', '7799', 1642286],
  ['Denver Outpost', '7804', 873415],
  ['Seattle Pop-Up', '7812', 518590],
  ['Wholesale Lockbox', '7820', 4875820],
  ['Payroll Clearing', '7835', 3650174],
  ['Sales Tax Escrow', '7843', 2321732],
  ['Freight & Customs', '7851', 1189721],
  ['Equipment Reserve', '7868', 6420050],
  ['San Antonio Retail', '7876', 792150],
  ['Portland Outlet', '7882', 1342167],
  ['West Warehouse', '7891', 1912386],
  ['Online Store Settlements', '7905', 3147794],
  ['Corporate Travel', '7913', 386650],
  ['Employee Benefits', '7921', 2084698],
  ['Returns Clearing', '7939', 573112],
  ['Vendor Disbursements', '7947', 3826049],
  ['Capital Improvements', '7954', 8724122],
  ['Treasury Reserve', '7962', 21482096],
].map(([name, last4, closing, opening], i) => {
  const id = 'CB-' + String(i + 1).padStart(2, '0')
  const disconnected = opening !== undefined
  const synced = disconnected ? syncedLines(id, i) : []
  return {
    id, name, last4, closing, opening: opening ?? closing, disconnected, synced,
    syncedBalance: synced.reduce((balance, line) => balance + line.amount, opening ?? closing),
    status: disconnected ? 'Bank feed stopped Nov 27, 2026 · Missing Nov 28 – Nov 30 (Error 503)'
      : 'Direct feed active · Synced Nov 30, 2026',
  }
})

export const statementFilenames = Object.freeze(statementAccounts.filter(a => a.disconnected).flatMap(({ id }) => [
  id + '-2026-11.pdf', id + '-2026-11-Redacted.pdf', id + '-Nov28-30-Import-Draft.csv',
  ...(id === 'CB-03' ? [] : [id + '-Nov28-30-Verified.csv']),
]))

// Match only the imported description.
export const defaultBankRules = [
  { terms:['DESIGN DESK','DESIGN SUITE'], who:'Design Desk', what:'6240 — Software Subscriptions' },
  { terms:['MEETING DESK'], who:'Meeting Desk', what:'6240 — Software Subscriptions' },
  { terms:['BOX SUPPLY'], who:'Box Supply', what:'5310 — Warehouse Supplies' },
  { terms:['FACILITY SUPPLY'], who:'Facility Supply', what:'5340 — Facilities & Maintenance Supplies' },
  { terms:['STORE ADMIN'], who:'Store Admin', what:'4000 — Sales' },
  { terms:['PARCEL EXPRESS *BILLING'], who:'Parcel Express', what:'5200 — Freight' },
  { terms:['METRO FIBER'], who:'Metro Fiber', what:'6120 — Utilities' },
  { terms:['SVC CHG'], who:'Clearbend Bank', what:'6300 — Bank Fees' },
]
