const customers = [
  'Juniper Print Co.',
  'Maple Street Dental',
  'Beacon Interiors',
  'Hawthorn Florals',
  'Riverstone Coffee',
  'West End Pilates',
  'Summit Cycle Co.',
  'Elmwood Design',
  'Parkside Bakery',
  'Harbor Pet Care',
  'Fairview Electric',
  'Canyon Outfitters',
  'Birch & Oak',
  'Linden Hardware',
  'Lakeview Books',
]

// Business Books opens the account's single detailed settlement. Cloud Accounting Ledger names
// the payout in the register link. Summary-only bank history has no breakdown.
export function stripeSettlement(store, reference) {
  const match = store.payoutMatch
  const detailed = store.stripePayouts.filter(p => p.transactions?.length && p.revision != null)
  // Legacy journals lack the payout ID. Do not attribute them to one of several settlements.
  if (match && !match.payoutId && detailed.length !== 1) return
  const id = reference ?? match?.payoutId
  const candidates = id === undefined ? detailed : detailed.filter(p => p.id === id)
  if (candidates.length !== 1) return
  const [payout] = candidates
  const bank = store.stripeBank.find(row => row.reference === payout.id)
  if (!bank || bank.amount !== payout.amount) return
  const charges = payout.transactions.filter(t => t.type === 'Charge')
  const refunds = payout.transactions.filter(t => t.type === 'Refund')
  // The reconciliation form and its journal support one refund reference.
  if (!charges.length || refunds.length > 1) return
  const [reversal] = refunds
  if (match) {
    if (match.payoutId && match.payoutId !== payout.id) return
    if (bank.status !== 'Reconciled' || match.refundId !== (reversal?.id ?? '') ||
        match.invoiceIds.length !== charges.length || !charges.every(t => match.invoiceIds.includes(t.invoiceId))) return
  } else if (bank.status !== 'Unmatched') return
  return {
    bank, payout, charges,
    fee: charges.reduce((sum, t) => sum + t.fee, 0),
    refund: reversal ? -reversal.net : 0,
    refundId: reversal?.id ?? '',
  }
}

export function addStripe(store) {
  if (store.stripePayouts) {
    const original = store.invoices.find((row) => row.id === 'AR-1038')
    if (original.chargeId) return false
    Object.assign(original, { paidDate: '2026-09-12', chargeId: 'ch_8840_04' })
    return true
  }
  const numbers = [1038, 1042, ...Array.from({ length: 13 }, (_, i) => 1051 + i)]
  const amounts = [500, 600, 300, 300, 300, 300, 300, 450, 450, 450, 450, 600, 300, 450, 600]
  store.invoices = numbers.map((number, i) => {
    const amount = amounts[i] * 100
    const date = ['2026-09-12', '2026-09-26'][i] ?? `2026-10-0${1 + Math.floor((i - 2) / 4)}`
    const due = i >= 12 ? '2026-10-18' : new Date(Date.parse(date) + 14 * 86400000).toISOString().slice(0, 10)
    return {
      id: `AR-${number}`,
      number: `INV-${number}`,
      customer: customers[i],
      date,
      due,
      amount,
      status: i === 0 ? 'Paid' : 'Open',
      balance: i === 0 ? 0 : amount,
      ...(i === 0 ? { paidDate: '2026-09-12', chargeId: 'ch_8840_04' } : {}),
    }
  })
  const transactions = store.invoices.slice(1, 12).map(({ id, number, customer, date, amount }, i) => {
    const fee = i === 0 ? (amount * 3) / 100 : (amount * 29) / 1000 + 30
    return {
      id: `ch_8921_${String(i + 1).padStart(2, '0')}`,
      type: 'Charge',
      invoiceId: id,
      number,
      customer,
      date: i === 0 ? '2026-09-30' : date,
      card: i === 0 ? 'International/Corporate Card' : 'Payments Card',
      gross: amount,
      fee,
      net: amount - fee,
    }
  })
  transactions.push({
    id: 're_409',
    type: 'Refund',
    invoiceId: 'AR-1038',
    number: 'INV-1038',
    customer: customers[0],
    originalCharge: 'ch_8840_04',
    date: '2026-10-02',
    gross: -20000,
    fee: 0,
    net: -20000,
  })
  const common = { destination: 'Clearbend Bank •••• 4418', currency: 'USD', status: 'Paid' }
  store.stripePayouts = [
    { ...common, id: 'po_8921', date: '2026-10-04', amount: 416590, transactions, revision: 0 },
    { ...common, id: 'po_8840', date: '2026-09-27', amount: 358620 },
  ]
  store.stripeBank = [
    ['BF-8921', '2026-10-04', 'PAYMENTS PAYOUT #po_8921', 'po_8921', 416590],
    ['BF-8891', '2026-10-01', 'ACH Commercial rent · Willow Properties', 'ACH-1026', -235000],
    ['BF-8840', '2026-09-27', 'PAYMENTS PAYOUT #po_8840', 'po_8840', 358620],
  ].map(([id, date, description, reference, amount]) => ({
    id,
    date,
    description,
    reference,
    amount,
    accountId: 'CB-4418',
    posted: 'Posted',
    status: id === 'BF-8921' ? 'Unmatched' : 'Reconciled',
  }))
  return true
}
