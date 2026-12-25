// Austin business dates, represented as calendar days rather than instants.
export const day = (offset) => new Date(Date.UTC(2026, 9, 5 + offset)).toISOString().slice(0, 10)
const december = date => `2026-12-${String(date).padStart(2, '0')}`

const catalog = [
  ['RD18-MS', 'Ridgeline Daypack · Moss', 12900],
  ['RD18-IN', 'Ridgeline Daypack · Ink', 12900],
  ['BK35-SD', 'Barton Weekender · Sand', 18900],
  ['TR55-GR', 'Traverse 55L Pack · Granite', 24900],
  ['RFL-ON', 'River Fly Fishing Vest · Onyx', 9900],
  ['GL-02', 'Grove Two-Person Tent', 36900],
  ['CAM-4', 'Camp Kitchen Set · 4 piece', 8400],
  ['MUG-CR', 'Enamel Camp Mug · Cranberry', 1800],
  ['CED-WH', 'Cedar Down Quilt · Wheat', 22500],
  ['VEL-5', 'Valley Trekking Poles · Pair', 11500],
  ['TAR-RD', 'Tarrytown Rain Shell · Rust', 15900],
  ['TAR-BL', 'Tarrytown Rain Shell · Blue', 15900],
  ['SIL-1', 'Silica Water Filter', 4800],
  ['LM-600', 'Longhorn Lantern · 600 lm', 5900],
  ['FOX-9', 'Foxtail Hammock · Juniper', 7900],
  ['RC-4', 'Rock Creek Merino Socks', 2400],
  ['DRY-25', 'Dry Bag · 25L', 3400],
  ['PEC-16', 'Pecan Insulated Bottle · 16 oz', 3200],
  ['CV-20', 'Cove Cooler · 20L', 14900],
  ['ED-2', 'Edwards Sleeping Pad', 11900],
]
const first = 'Alex Olivia Elliot Evelyn Cam Charlie Kai Quinn Will Nora Leo Landon Morgan Isaac Eddie Jo Brooke Max Casey Theo Ava Adrian Cora Reese Riley Bianca Kelly Rafael Janine Iris Alan Emi Noah Samuel Neha Luke Lucy Scott Jordan June Javier Elise Micah Arden Tate Imani Danielle Claire'.split(' ')
const last = 'Patel Green Hill Ramirez Silva Long Tran Chen Lewis Wright Anderson Edwards Silva-Adams Lopez Park Wilson Morrison Cooper Jones Brown Baker Foster Evans Martin Johnson Ahmed Singh Bishop Herrera Davis Blair Kim Robinson Garcia Lee Li'.split(' ')

const regulars = new Map([
  [1082, ['Maya Chen', 0]],
  [1083, ['Liam Foster', 1]],
  [1102, ['Maya Chen', 12]],
  [1127, ['Erin Reid', 5]],
  [1166, ['Julia Coleman', 10]],
  [1176, ['Tyler Larson', 8]],
  [1194, ['Noel Reed', 14]],
  [1204, ['Alex Chen', 9]],
  [1532, ['Juniper Guides', 7, 4, 'gear@juniperguides.example']],
])

function shopOrders() {
  const orders = []
  const customers = new Map()
  // A repeatable assortment, including repeat shoppers and orders with several units.
  let seed = 2102
  const sample = n => {
    seed = seed * 48271 % 2147483647
    return seed % n
  }
  function sale(date, product = sample(catalog.length), qty = sample(7) ? 1 : 2) {
    const number = 424 + orders.length
    const named = regulars.get(number)
    if (named) {
      product = named[1]
      qty = named[2] ?? 1
    }
    let customer = named?.[0] ?? `${first[sample(first.length)]} ${last[sample(last.length)]}`
    // Avoid creating unrelated same-day orders for an existing customer.
    // The original order number seeds a repeat buyer's card and customer identity.
    if (!named && customers.get(customer)?.lastOrder === date) {
      const surname = customer.split(' ')[1]
      customer = ['Leah', 'Ramon', 'Sadie', 'Ben', 'Andrew'].map(name => name + ' ' + surname)
        .find(name => customers.get(name)?.lastOrder !== date)
    }
    if (!customers.has(customer)) {
      customers.set(customer, {
        customerId: 'C-' + (51824 + customers.size),
        method: ['Credit Card', 'Debit Card', 'Business Card'][number % 3] + ' •• ' + (number * 487 % 9000 + 1000),
      })
    }
    const buyer = customers.get(customer)
    buyer.lastOrder = date
    const [sku, item, price] = catalog[product]
    orders.push({
      id: '#' + number, date, customer, email: named?.[3] ?? (customer.toLowerCase().replace(' ', '.') + '@example.com'),
      customerId: buyer.customerId, method: buyer.method, transactionId: 'CH-' + (7028560 + number), payoutId: null,
      sku, item, qty, total: price * qty, payment: 'Paid',
      fulfillment: date === december(11) || (date === december(10) && number % 3) ? 'Unfulfilled' : 'Fulfilled',
    })
  }

  // Daily counts from Oct 5 through Dec 2, in Monday–Sunday rows.
  const dailyOrders = [
    13, 10, 15, 17, 14, 18, 11,
    10, 14, 16, 10, 13, 20, 15,
    11,  9, 11, 12, 16, 18, 13,
    15, 13, 17, 15, 14, 20, 11,
    14, 12, 16, 12, 17, 19, 11,
    12, 13, 14, 14, 15, 16, 12,
    13, 11, 16, 14, 16, 18, 10,
    12, 12, 15,  7, 26, 14, 12,
    21,  9, 10,
  ]
  dailyOrders.forEach((count, i) => {
    for (let j = 0; j < count; j++) sale(day(i))
  })

  // December captured sales. Single-unit order counts follow catalog order.
  // Larger orders carry their own SKU and quantity. Each row settles as a separate batch.
  const batches = []
  for (const [date, counts, bundles] of [
    [3, [3,0,0,3,1,0,1,0,3,0,1,2,0,1,0,1,0,0,0,0], [['GL-02', 2]]],
    [4, [1,4,2,2,5,4,2,2,0,1,2,2,4,0,3,3,1,2,0,2], []],
    [5, [3,6,3,4,1,3,4,6,5,3,6,0,2,4,3,1,1,6,4,4], []],
    [6, [0,1,0,0,0,2,1,0,3,1,1,0,2,1,1,0,0,0,3,1], []],
    [6, [2,1,1,2,1,3,2,0,0,3,2,3,1,0,4,1,3,0,2,1], []],
    [7, [5,3,3,0,2,3,6,2,4,1,3,4,6,0,2,1,1,1,3,1], [['CED-WH', 2]]],
    [7, [5,4,2,2,5,2,4,4,4,2,1,2,1,2,3,1,3,1,2,4], [['CV-20', 2], ['MUG-CR', 4]]],
    [7, [4,2,2,1,1,3,1,0,0,1,4,2,2,0,0,0,0,0,1,1], []],
    [8, [1,2,1,0,1,1,0,2,2,0,2,2,1,1,0,5,2,3,2,1], [['BK35-SD', 2]]],
    [8, [4,1,1,1,1,2,1,1,0,3,5,2,3,0,1,1,3,3,2,3], [['CED-WH', 2]]],
    [9, [4,3,0,1,1,5,0,1,0,1,0,3,1,0,3,1,2,3,2,1], [['CV-20', 2]]],
    [9, [2,0,1,1,2,1,3,0,2,1,2,1,0,1,1,0,1,2,2,1], [['CED-WH', 2]]],
  ]) {
    const start = orders.length
    const products = counts.flatMap((count, index) => Array(count).fill(index))
    while (products.length) {
      const [index] = products.splice(sample(products.length), 1)
      sale(december(date), index, 1)
    }
    for (const [sku, qty] of bundles) {
      sale(december(date), catalog.findIndex(row => row[0] === sku), qty)
    }
    batches.push(orders.slice(start))
  }
  for (let i = 0; i < 62; i++) sale(december(i < 36 ? 10 : 11))
  return { orders, batches }
}

// Number, receipt date, reason, processor date and outcome.
const returnsLog = [
  [437, '2026-10-14', 'Ordered the wrong item', '2026-10-15', 'Succeeded'],
  [485, '2026-10-20', 'Changed plans', '2026-10-21', 'Succeeded'],
  [538, '2026-10-26', 'Arrived damaged', '2026-10-27', 'Succeeded'],
  [584, '2026-10-28', 'Duplicate gift', '2026-10-30', 'Succeeded'],
  [651, '2026-11-02', 'Incorrect item delivered', '2026-11-03', 'Succeeded'],
  [747, '2026-11-10', 'Changed plans', '2026-11-12', 'Succeeded'],
  [773, '2026-11-12', 'Arrived damaged', '2026-11-13', 'Succeeded'],
  [805, '2026-11-16', 'Delivered after trip', '2026-11-17', 'Succeeded'],
  [870, '2026-11-19', 'Duplicate order', '2026-11-20', 'Succeeded'],
  [884, '2026-11-23', 'Changed plans', '2026-11-23', 'Succeeded'],
  [923, '2026-11-25', 'Ordered the wrong item', '2026-11-27', 'Succeeded'],
  [974, '2026-11-30', 'Arrived damaged', '2026-12-01', 'Succeeded'],
  [998, '2026-12-01', 'Duplicate gift', '2026-12-02', 'Succeeded'],
  [1014, '2026-12-03', 'Changed plans', '2026-12-04', 'Succeeded'],
  [1082, '2026-12-04', 'Shoulder straps too narrow', '2026-12-07', 'Failed'],
  [1083, '2026-12-04', 'Ordered the wrong color', '2026-12-07', 'Succeeded'],
  [1127, '2026-12-08', 'Tent pole bent in transit', '2026-12-09', 'Succeeded'],
  [1166, '2026-12-09', 'Sleeves too long', '2026-12-10', 'Succeeded'],
  [1176, '2026-12-10', 'Duplicate gift', '2026-12-11', 'Pending'],
  [1194, '2026-12-10', 'Ordered the wrong color', null, 'In transit'],
  [1204, '2026-12-11', 'Changed plans', null, 'Requested'],
]

function returnsAndRefunds(orders) {
  const returns = []
  const refunds = []
  returnsLog.forEach(([number, date, reason, processed, status], i) => {
    const orderId = '#' + number
    const order = orders.find(item => item.id === orderId)
    const id = 'RMA-' + (7818 + i)
    returns.push({ id, orderId, date, status: processed ? 'Received' : status, qty: 1, reason })
    if (!processed) return
    refunds.push({
      id: 'RF-' + (8207 + i), date: processed, orderId, amount: order.total / order.qty, status,
      method: order.method, payoutId: null,
      note: id + ' · ' + reason,
    })
    if (status === 'Succeeded') order.payment = order.qty > 1 ? 'Partially refunded' : 'Refunded'
  })
  return { returns, refunds }
}

function settlements(orders, batches, refunds) {
  const payouts = []
  function settle(date, sales, adjustments, fee) {
    // Friday's close owns the contiguous reference block PO-1038…PO-1049.
    // References are allocated independently of the settlement date. Keep
    // the two prior-week batches outside that block and preserve all amounts.
    const sequence = 1000 + payouts.length
    const reference = sequence === 1038 || sequence === 1039 ? sequence + 12
      : sequence === 1050 || sequence === 1051 ? sequence - 12 : sequence
    const id = 'PO-' + reference
    // Copy the actual postings into the closed batch. Later order and refund
    // edits must never re-select transactions from the current payment state.
    const transactions = []
    for (const order of sales) {
      order.payoutId = id
      transactions.push({
        id: order.transactionId, type: 'Charge', date: order.date, orderId: order.id, amount: order.total,
      })
    }
    for (const credit of adjustments) {
      credit.payoutId = id
      transactions.push({
        id: credit.id, type: 'Refund', date: credit.date, orderId: credit.orderId, amount: -credit.amount,
      })
    }
    transactions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    const gross = sales.reduce((total, order) => total + order.total, 0)
    const fees = fee ?? Math.round(gross * 29 / 1000) + sales.length * 30
    const returned = adjustments.reduce((total, item) => total + item.amount, 0)
    payouts.push({
      id, date, gross, fees, refunds: returned, net: gross - returned - fees, status: 'Paid', transactions,
    })
  }
  const paid = refunds.filter(item => item.status === 'Succeeded')
  let cutoff = ''
  for (let i = 3; i <= 60; i++) {
    if (i % 7 >= 5 || ['2026-11-11', '2026-11-26'].includes(day(i))) continue
    const sales = orders.filter(order => order.date > cutoff && order.date <= day(i - 2))
    const credits = paid.filter(credit => credit.date > cutoff && credit.date <= day(i - 2))
    settle(day(i), sales, credits)
    cutoff = day(i - 2)
  }
  const fees = [10426, 16113, 26850, 8302, 14088, 21500, 21000, 12336, 10200, 15972, 14815, 11632]
  const dates = [7, 7, 7, 8, 8, 9, 9, 9, 10, 10, 11, 11]
  batches.forEach((sales, index) => {
    const through = sales[0].date
    const credits = paid.filter(credit => credit.date > cutoff && credit.date <= through)
    settle(december(dates[index]), sales, credits, fees[index])
    cutoff = through
  })
  return payouts
}

export function formatAddress(addr) {
  return [addr.address1, addr.address2, `${addr.city}, ${addr.state} ${addr.zip}`].filter(Boolean).join(', ')
}

const streets = [
  'Barton Springs Rd', 'S Congress Ave', 'Burnet Rd', 'N Lamar Blvd', 'Clarkson St',
  'Dexter Ave N', 'N Halsted St', 'W Burnside St', 'Pearl St', 'Market St',
  'Division St', 'Capitol Hill Ave', 'Hawthorne Blvd', 'Blake St', 'Fulton St',
  'Piedmont Ave', 'E 6th St', 'Cedar Springs Rd', 'Waveland Ave', 'Tremont St',
  'Linden Ave', 'Oak Lawn Ave', 'Canyon Blvd', 'Juniper St', 'Red River St',
]
const cities = [
  ['Austin', 'TX', '78704'], ['Austin', 'TX', '78702'], ['Denver', 'CO', '80203'],
  ['Denver', 'CO', '80211'], ['Seattle', 'WA', '98109'], ['Seattle', 'WA', '98103'],
  ['Portland', 'OR', '97205'], ['Portland', 'OR', '97214'], ['Chicago', 'IL', '60614'],
  ['Chicago', 'IL', '60647'], ['Boulder', 'CO', '80302'], ['San Diego', 'CA', '92103'],
  ['Salt Lake City', 'UT', '84102'], ['Asheville', 'NC', '28801'], ['Madison', 'WI', '53703'],
  ['Minneapolis', 'MN', '55408'], ['Phoenix', 'AZ', '85004'], ['Boston', 'MA', '02116'],
  ['Atlanta', 'GA', '30308'], ['Nashville', 'TN', '37206'],
]
const unitLabels = ['Apt', 'Unit', 'Ste']

const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatUsTimestamp(isoDate, totalMinutes) {
  let dayMs = Date.parse(isoDate + 'T00:00:00Z')
  let mins = totalMinutes
  while (mins >= 1440) { mins -= 1440; dayMs += 86400000 }
  while (mins < 0) { mins += 1440; dayMs -= 86400000 }
  const d = new Date(dayMs)
  const mon = monthShort[d.getUTCMonth()]
  const dd = d.getUTCDate()
  const yyyy = d.getUTCFullYear()
  const h24 = Math.floor(mins / 60)
  const mm = String(mins % 60).padStart(2, '0')
  const ampm = h24 >= 12 ? 'PM' : 'AM'
  const h12 = h24 % 12 || 12
  return `${mon} ${dd}, ${yyyy}, ${h12}:${mm} ${ampm} CST`
}

// Overnight Dec 10 orders edited in Store Admin after Shipping Desk auto-imported them at +1 min.
export const addressChangeOverrides = new Map([
  ['#1718', {
    createdAt: 'Dec 10, 2026, 10:36 PM CST',
    importedAt: 'Dec 10, 2026, 10:37 PM CST',
    editedAt: 'Dec 10, 2026, 10:47 PM CST',
    actor: 'Sam Park (Evening CS)',
    before: { address1: '742 Clarkson St', address2: 'Apt 4D', city: 'Denver', state: 'CO', zip: '80203', country: 'United States' },
    after: { address1: '742 Clarkson St', address2: 'Apt 4B', city: 'Denver', state: 'CO', zip: '80203', country: 'United States' },
    note: 'Customer emailed 10 min after checkout to correct apartment number.',
  }],
  ['#1715', {
    createdAt: 'Dec 10, 2026, 9:18 PM CST',
    importedAt: 'Dec 10, 2026, 9:19 PM CST',
    editedAt: 'Dec 10, 2026, 9:38 PM CST',
    actor: 'Sam Park (Evening CS)',
    before: { address1: '1420 Dexter Ave N', address2: '', city: 'Seattle', state: 'WA', zip: '98101', country: 'United States' },
    after: { address1: '1420 Dexter Ave N', address2: '', city: 'Seattle', state: 'WA', zip: '98109', country: 'United States' },
    note: 'Browser autofilled old ZIP code; updated per customer email.',
  }],
  ['#1712', {
    createdAt: 'Dec 10, 2026, 11:04 PM CST',
    importedAt: 'Dec 10, 2026, 11:05 PM CST',
    editedAt: 'Dec 10, 2026, 11:19 PM CST',
    actor: 'Sam Park (Evening CS)',
    before: { address1: '2150 N Halsted St', address2: '', city: 'Chicago', state: 'IL', zip: '60614', country: 'United States' },
    after: { address1: '2150 N Halsted St', address2: 'Unit 12C', city: 'Chicago', state: 'IL', zip: '60614', country: 'United States' },
    note: 'Added missing unit number for building mailroom delivery.',
  }],
])

// Both generators receive this list in ascending order number.
export function recentlyShipped(orders) {
  return orders.filter(o => o.fulfillment === 'Fulfilled').slice(-24)
}

export const afternoonPrint = 14 * 60 + 30

function attachShippingDetails(orders) {
  // Independent PRNG seed so existing order totals, SKUs, customers and payouts remain unchanged.
  let seed = 884121
  const next = n => {
    seed = seed * 48271 % 2147483647
    return seed % n
  }
  const byCustomer = new Map()
  const shipped = new Set(recentlyShipped(orders))
  const dec10Unfulfilled = orders.filter(o => o.date === '2026-12-10' && o.fulfillment === 'Unfulfilled')
  const dec11Orders = orders.filter(o => o.date === '2026-12-11')

  for (const order of orders) {
    if (!byCustomer.has(order.customerId)) {
      const [city, state, zip] = cities[next(cities.length)]
      const streetNum = 120 + next(4800)
      const street = streets[next(streets.length)]
      const hasUnit = next(3) === 0
      const unit = hasUnit ? `${unitLabels[next(unitLabels.length)]} ${1 + next(14)}${['A', 'B', 'C', 'D'][next(4)]}` : ''
      byCustomer.set(order.customerId, {
        name: order.customer,
        address1: `${streetNum} ${street}`,
        address2: unit,
        city,
        state,
        zip,
        country: 'United States',
      })
    }
    const baseAddr = byCustomer.get(order.customerId)
    const override = addressChangeOverrides.get(order.id)

    let createdAt
    if (override) {
      createdAt = override.createdAt
    } else if (order.date === '2026-12-10' && order.fulfillment === 'Unfulfilled') {
      const idx = dec10Unfulfilled.indexOf(order)
      // Evening orders on Dec 10 between 4:05 PM and 11:45 PM CST.
      createdAt = formatUsTimestamp('2026-12-10', 16 * 60 + 5 + idx * 19)
    } else if (order.date === '2026-12-11') {
      const idx = dec11Orders.indexOf(order)
      // First 20 orders arrive overnight/early morning (12:14 AM–8:48 AM CST) before the 9:00 AM batch print;
      // the remaining 6 orders arrive after 9:00 AM (9:08 AM–10:38 AM CST).
      const mins = idx < 20 ? 14 + idx * 27 : 9 * 60 + 8 + (idx - 20) * 18
      createdAt = formatUsTimestamp('2026-12-11', mins)
    } else {
      let mins = 8 * 60 + 10 + next(11 * 60)
      // Same-day labels need a minute for auto-import before the 2:30 PM batch.
      if (shipped.has(order) && mins + 1 >= afternoonPrint) mins -= 5 * 60
      createdAt = formatUsTimestamp(order.date, mins)
    }

    order.createdAt = createdAt
    order.shippingAddress = override ? { name: order.customer, ...override.after } : { ...baseAddr }

    const timeline = [
      {
        id: `EV-${order.id.slice(1)}-1`,
        timestamp: createdAt,
        actor: 'Online Store',
        message: `${order.customer} placed this order on Online Store (${order.item} × ${order.qty}). Payment ${order.transactionId} was captured via ${order.method}.`,
      },
    ]
    if (override) {
      const oldText = formatAddress(override.before)
      const newText = formatAddress(override.after)
      timeline.push({
        id: `EV-${order.id.slice(1)}-2`,
        timestamp: override.editedAt,
        actor: override.actor,
        message: `Edited shipping address from ${oldText} to ${newText}. Note: ${override.note}`,
      })
    } else if (order.id === '#1717') {
      timeline.push({
        id: `EV-${order.id.slice(1)}-2`,
        timestamp: 'Dec 10, 2026, 10:55 PM CST',
        actor: 'Sam Park (Evening CS)',
        message: 'Added order note: "Leave parcel on covered front porch." No shipping address change.',
      })
    }
    order.timeline = timeline
  }
}

export function shop() {
  const { orders, batches } = shopOrders()
  attachShippingDetails(orders)
  const { returns, refunds } = returnsAndRefunds(orders)
  const payouts = settlements(orders, batches, refunds)
  return { orders: orders.reverse(), returns: returns.reverse(), refunds: refunds.reverse(), payouts: payouts.reverse() }
}
