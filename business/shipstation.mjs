import { addressChangeOverrides, afternoonPrint, formatUsTimestamp, recentlyShipped } from './shop.mjs'

const monthIndex = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' }

function addOneMinute(timestamp) {
  const match = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}) (AM|PM) CST$/.exec(timestamp)
  if (!match) return timestamp
  const [, mon, dd, yyyy, h12, mm, ampm] = match
  let h24 = Number(h12) % 12
  if (ampm === 'PM') h24 += 12
  const iso = `${yyyy}-${monthIndex[mon]}-${String(dd).padStart(2, '0')}`
  return formatUsTimestamp(iso, h24 * 60 + Number(mm) + 1)
}

function trackingFor(orderNumber, sequence = 0) {
  const num = Number(orderNumber.slice(1))
  const suffix = String((num * 7393 + sequence * 4129 + 104729) % 100000000).padStart(8, '0')
  const check = (num + sequence) % 10
  return `1Z999AA1${suffix}${check}`
}

export function shipstation(orders) {
  // Orders arrive newest-first from shop(). Sort ascending by numeric ID for deterministic batching.
  const ascending = [...orders].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
  const dec10Unfulfilled = ascending.filter(o => o.date === '2026-12-10' && o.fulfillment === 'Unfulfilled')
  const dec11Orders = ascending.filter(o => o.date === '2026-12-11')
  const recentFulfilled = recentlyShipped(ascending)

  // Batch #B-1211-0900: 44 labels printed at 09:00 AM CT on Dec 11 (24 Dec 10 evening + 20 overnight Dec 11)
  // waiting on the cart for the 3:00 PM CT Parcel Express pickup.
  const batchOrders = [...dec10Unfulfilled, ...dec11Orders.slice(0, 20)]
  // Remaining 6 Dec 11 orders arrived after 09:00 AM CT and have not been printed yet.
  const awaitingOrders = dec11Orders.slice(20)

  const shipments = []

  for (const order of batchOrders) {
    const num = Number(order.id.slice(1))
    const override = addressChangeOverrides.get(order.id)
    // Shipping Desk pulled orders 1 minute after checkout; Store Admin edits made afterwards did not sync back.
    const shippingAddress = override
      ? { name: order.customer, ...override.before }
      : { ...order.shippingAddress }
    const service = num % 7 === 0 ? 'Parcel Express 2nd Day Air' : 'Parcel Express Ground'
    shipments.push({
      id: 'SH-' + (40000 + num),
      orderId: order.id,
      batchId: 'B-1211-0900',
      customer: order.customer,
      email: order.email,
      item: order.item,
      sku: order.sku,
      qty: order.qty,
      carrier: 'Parcel Express',
      service,
      trackingNumber: trackingFor(order.id, 0),
      voidedTracking: [],
      status: 'Label Printed',
      orderCreatedAt: order.createdAt,
      importedAt: override ? override.importedAt : addOneMinute(order.createdAt),
      labelPrintedAt: 'Dec 11, 2026, 9:00 AM CST',
      voidedAt: null,
      shippingAddress,
    })
  }

  for (const order of awaitingOrders) {
    const num = Number(order.id.slice(1))
    shipments.push({
      id: 'SH-' + (40000 + num),
      orderId: order.id,
      batchId: null,
      customer: order.customer,
      email: order.email,
      item: order.item,
      sku: order.sku,
      qty: order.qty,
      carrier: 'Parcel Express',
      service: num % 5 === 0 ? 'Parcel Express 2nd Day Air' : 'Parcel Express Ground',
      trackingNumber: null,
      voidedTracking: [],
      status: 'Awaiting Shipment',
      orderCreatedAt: order.createdAt,
      importedAt: addOneMinute(order.createdAt),
      labelPrintedAt: null,
      voidedAt: null,
      shippingAddress: { ...order.shippingAddress },
    })
  }

  for (const order of recentFulfilled) {
    const num = Number(order.id.slice(1))
    shipments.push({
      id: 'SH-' + (40000 + num),
      orderId: order.id,
      batchId: order.date === '2026-12-10' ? 'B-1210-1430' : 'B-1209-1430',
      customer: order.customer,
      email: order.email,
      item: order.item,
      sku: order.sku,
      qty: order.qty,
      carrier: 'Parcel Express',
      service: num % 6 === 0 ? 'Parcel Express 2nd Day Air' : 'Parcel Express Ground',
      trackingNumber: trackingFor(order.id, 0),
      voidedTracking: [],
      status: 'Shipped',
      orderCreatedAt: order.createdAt,
      importedAt: addOneMinute(order.createdAt),
      labelPrintedAt: formatUsTimestamp(order.date, afternoonPrint),
      voidedAt: null,
      shippingAddress: { ...order.shippingAddress },
    })
  }

  // Sort newest order first to match Store Admin Orders ordering.
  shipments.sort((a, b) => Number(b.orderId.slice(1)) - Number(a.orderId.slice(1)))

  const shipsettings = [
    {
      id: 'SS-STORE-PT',
      storeName: 'Pine & Trail (Store Admin)',
      platform: 'Store Admin',
      importDelayMinutes: 1,
      defaultCarrier: 'Parcel Express Ground',
      nextPickup: 'Today, 3:00 PM CST · Parcel Express',
      autoImport: true,
      lastSyncAt: shipments.map(s => s.importedAt).reduce((a, b) => Date.parse(a) > Date.parse(b) ? a : b),
    },
  ]

  return { shipments, shipsettings }
}
