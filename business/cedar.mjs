import { addMissing, claire, evan } from './bookkeeping.mjs'
import { billActivity } from './bank.mjs'

const packaging = 'Packaging / Shipping Supplies'
const merchandise = 'Inventory Asset'
function supplier(id, name, email, address, notes, category, days) {
  return { vendor: { id, name, email, address, notes }, category, days }
}
const cedar = supplier('cedar-box-supply', 'Cedar Box Supply', 'ar@cedarboxsupply.example',
  '4800 Trade Center Dr, Austin, TX 78744', 'Packaging and shipping supplies. Owner pays directly.', packaging, 15)
const cascade = supplier('cascade-trail', 'Cascade Trail Gear Co.', 'billing@cascadetrail.example',
  '1025 NW York St, Portland, OR 97210', 'Hiking packs and accessories.', merchandise, 30)
const highland = supplier('highland-merino', 'Highland Merino Mills', 'ar@highlandmerino.example',
  '85 Mill Rd, Northfield, VT 05663', 'Merino socks and base layers.', merchandise, 30)
const ozark = supplier('ozark-camp', 'Ozark Camp Kitchen Supply', 'accounts@ozarkcamp.example',
  '410 S Industrial Dr, Springdale, AR 72764', 'Camp cookware and utensils.', merchandise, 30)
const sunridge = supplier('sunridge-hydration', 'Sunridge Hydration Co.', 'ar@sunridgehydration.example',
  '702 E Watkins St, Phoenix, AZ 85034', 'Hydration packs and bottles.', merchandise, 15)
const brazos = supplier('brazos-freight', 'Brazos Freight & Cartage', 'billing@brazosfreight.example',
  '1601 Exchange Pkwy, Waco, TX 76712', 'Regional deliveries to the Austin store.', 'Freight-in', 15)
const loneStar = supplier('lone-star-display', 'Lone Star Display Fixtures', 'ar@lonestardisplay.example',
  '321 Regal Row, Dallas, TX 75247', 'Store fixtures and display hardware.', 'Store Supplies', 15)
const gulf = supplier('gulf-coast-corrugated', 'Gulf Coast Corrugated Supply', 'invoices@gulfcoastcorrugated.example',
  '229 Portwall St, Houston, TX 77029', 'Bulk shipping cartons.', packaging, 15)
const canyon = supplier('canyon-footwear', 'Canyon Footwear Wholesale', 'credit@canyonfootwear.example',
  '525 Industrial Way, Reno, NV 89502', 'Trail shoes and hiking boots.', merchandise, 30)
const redRiver = supplier('red-river-apparel', 'Red River Apparel Co.', 'ar@redriverapparel.example',
  '1821 N Classen Blvd, Oklahoma City, OK 73106', 'Seasonal outerwear.', merchandise, 30)
const austin = supplier('austin-packaging', 'Austin Retail Packaging', 'invoices@austinretailpackaging.example',
  '713 Burleson Rd, Austin, TX 78741', 'Checkout bags, tags and labels.', packaging, 15)

// Each invoice and its PDF, email and bank posting share one set of line items (in cents).
function orders() {
  const rows = []
  function order({ vendor, category, days }, id, day, orderNo, lines, paid, payment = null) {
    const date = '2026-' + day
    const due = new Date(date)
    due.setUTCDate(due.getUTCDate() + days)
    const items = lines.map(([description, quantity, rate]) => ({ description, quantity, rate }))
    const amount = items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
    const bill = {
      id, vendorId: vendor.id, vendor: vendor.name, category, orderNo, orderDate: date, date,
      due: due.toISOString().slice(0, 10), terms: 'Net ' + days, items, amount,
      status: paid ? 'Paid' : 'Unpaid', balance: paid ? 0 : amount,
      paidOn: paid ? '2026-' + paid : null, payment, deletedOn: null, duplicateOf: null,
      attachment: 'DOC-' + id, memo: items.map(item => item.description).join(', '),
    }
    rows.push(bill)
    return bill
  }
  order(cascade, 'CT-38104', '10-05', 'CT-8902', [['Summit 28L daypack', 36, 5250], ['Pack rain cover', 24, 975]], '10-27', 'ACH #65538')
  order(cedar, 'INV-0918', '10-06', 'CB-7402', [['Corrugated mailers', 400, 150], ['Kraft void fill rolls', 20, 1700]], '10-19', 'ACH #64810')
  order(brazos, 'BF-61590', '10-07', 'BOL-1810', [['Dallas to Austin, two pallets', 1, 38500], ['Liftgate service', 1, 6500]], '10-19', 'Check #1102')
  order(highland, 'HM-7042', '10-08', 'HM-3621', [['Merino crew socks', 144, 825], ['Liner socks', 72, 525]], '11-03', 'ACH #66193')
  order(austin, 'AR-9726', '10-09', 'AR-4410', [['Twist-handle kraft bags', 1200, 42], ['Hang tags', 1500, 8]], '10-22', 'Check #1105')
  order(ozark, 'OK-28937', '10-12', 'OK-8221', [['Nesting cook set', 48, 3150], ['Titanium spork', 96, 475]], '11-05', 'ACH #66501')
  order(canyon, 'CF-78220', '10-14', 'CF-4581', [['Waterproof hikers, assorted sizes', 48, 7850]], '11-09', 'ACH #66870')
  order(loneStar, 'LS-15480', '10-16', 'LS-3119', [['Slatwall hooks', 180, 215], ['Acrylic sign holders', 24, 725]], '10-29', 'Check #1109')
  order(cedar, 'INV-0964', '10-20', 'CB-7489', [['Kraft shipping boxes', 350, 280], ['Packing tape', 42, 500]], '11-02', 'ACH #66025')
  order(redRiver, 'RR-51083', '10-21', 'RR-2491', [['Grid fleece pullover', 72, 2850], ['Thermal vest', 24, 3400]], '11-16', 'ACH #67801')
  order(gulf, 'GC-86155', '10-23', 'GC-2908', [['Double-wall cartons, 24 x 18 x 18', 200, 435]], '11-04', 'Check #1113')
  order(sunridge, 'SH-30354', '10-26', 'SH-9861', [['Insulated bottle, 32 oz', 96, 1325], ['Replacement cap', 48, 295]], '11-06', 'ACH #66694')
  order(cascade, 'CT-38218', '10-28', 'CT-8991', [['Folding trekking poles, pair', 60, 3900]], '11-20', 'ACH #68509')
  order(cedar, 'INV-1005', '10-30', 'CB-7551', [['Corrugated mailers', 600, 150], ['Paper cushioning rolls', 20, 2600]], '11-12', 'ACH #67419')
  order(brazos, 'BF-61824', '11-03', 'BOL-1996', [['Houston to Austin, three pallets', 1, 52500]], '11-16', 'Check #1117')
  order(highland, 'HM-7189', '11-05', 'HM-3735', [['Merino base layer, crew neck', 60, 3650]], '11-25', 'ACH #69014')
  order(austin, 'AR-9814', '11-09', 'AR-4510', [['Recycled paper shoppers', 2000, 38], ['Thermal label rolls', 48, 650]], '11-23', 'ACH #68771')
  const original = order(cedar, 'INV-1042', '11-12', 'CB-7618', [
    ['Corrugated mailers', 400, 150], ['Kraft shipping boxes', 200, 280], ['Packing tape', 24, 500],
  ], '11-18', 'ACH #68142 · Evan Mercer')
  order(loneStar, 'LS-15603', '11-13', 'LS-3258', [['Pegboard baskets', 36, 1875], ['Wire shelf dividers', 72, 425]], '11-24', 'Check #1120')
  order(gulf, 'GC-86326', '11-13', 'GC-3022', [['Boot cartons, 18 x 14 x 8', 450, 235]], '11-25', 'ACH #69102')
  order(sunridge, 'SH-30516', '11-16', 'SH-9974', [['Hydration reservoir, 2L', 72, 1650], ['Bite valve kit', 36, 375]], '11-27', 'ACH #69253')
  order(canyon, 'CF-78491', '11-17', 'CF-4756', [['Low trail runners, assorted sizes', 48, 5450]], '11-30', 'ACH #69531')
  order(ozark, 'OK-29153', '11-18', 'OK-8397', [['Enamel camp mugs', 144, 625], ['Coffee press', 24, 1875]], '11-30', 'ACH #69537')
  order(brazos, 'BF-61988', '11-19', 'BOL-2081', [['Waco to Austin, one pallet', 1, 27500]], '11-25', 'Check #1122')
  order(redRiver, 'RR-51310', '11-20', 'RR-2605', [['Quilted trail jacket', 36, 6200]], '11-30', 'ACH #69552')
  order(cascade, 'CT-38372', '11-20', 'CT-9087', [['Ridge 45L backpack', 36, 7950], ['Pack liner', 36, 725]])
  order(austin, 'AR-9850', '11-23', 'AR-4546', [['Gift receipt envelopes', 2000, 16], ['Seasonal gift tags', 1500, 12]], '11-30', 'Check #1125')
  order(cedar, 'INV-1081', '11-24', 'CB-7694', [['Holiday gift boxes', 400, 265], ['Tissue paper, 100-sheet pack', 40, 700]], '12-09', 'ACH #69918')
  order(highland, 'HM-7293', '11-24', 'HM-3814', [['Merino boot socks', 216, 875], ['Merino beanie', 48, 1250]])
  order(gulf, 'GC-86430', '11-25', 'GC-3092', [['Flat shipping cartons, 16 x 12 x 4', 500, 195]])
  order(canyon, 'CF-78594', '11-27', 'CF-4828', [['Mid-height hiking boots', 36, 8100]])
  order(ozark, 'OK-29241', '11-30', 'OK-8473', [['Cast iron skillet, 10 in', 48, 2450], ['Silicone handle cover', 48, 385]])
  order(brazos, 'BF-62065', '12-01', 'BOL-2156', [['Dallas to Austin, four pallets', 1, 68500], ['Liftgate service', 1, 6500]])
  order(redRiver, 'RR-51406', '12-01', 'RR-2681', [['Rain shell, assorted sizes', 60, 4750]])
  const duplicate = { ...original, id: 'INV1042', date: '2026-12-02', due: '2026-12-02', terms: 'Due on receipt',
    status: 'Unpaid', balance: original.amount, paidOn: null, payment: null, deletedOn: null, voidedOn: null, duplicateOf: null, attachment: 'DOC-INV1042' }
  rows.push(duplicate)
  order(sunridge, 'SH-30632', '12-02', 'SH-10049', [['Trail flask, 500 ml', 96, 1180], ['Bottle brush kit', 48, 425]])
  return rows.reverse()
}

const billing = `Cedar Box Supply Billing <${cedar.vendor.email}>`
const reminder = {
  id: 'MAIL-3401', thread: 'TH-2941', date: '2026-12-02', time: '08:15', folder: 'Inbox', read: false,
  from: billing, to: claire, subject: 'Cedar Box Supply payment reminder · INV1042 · $1,280.00',
  body: 'Hi Claire,\n\nOur records show $1,280.00 outstanding on INV1042 for the Nov 12 packaging supplies order CB-7618. The attached reminder lists the mailers, boxes and packing tape.\n\nThis is an automated reminder. Payments can take time to post to our billing system. If you’ve already paid, please disregard this email.\n\nCedar Box Supply Billing',
  attachments: ['DOC-INV1042'],
}
const followUps = [{
  ...reminder, id: 'MAIL-3404', thread: 'TH-2944', date: '2026-12-10', time: '08:20', cc: evan,
  subject: 'Second reminder: Cedar Box Supply · INV1042 · $1,280.00',
  body: 'Hi Claire,\n\nOur billing system still shows a balance of $1,280.00 for order CB-7618. Please see the attached copy of our Dec 2 reminder and include INV1042 with your payment.\n\nThis is an automated notice. If you’ve already paid, please disregard it.\n\nCedar Box Supply Billing',
}]

export function markDuplicate(bill, original) {
  bill.status = original ? 'Deleted' : 'Unpaid'
  bill.balance = original ? 0 : bill.amount
  bill.deletedOn = original ? bill.date : null
  bill.voidedOn = null
  bill.duplicateOf = original?.id ?? null
}

// Fill gaps in earlier workspaces without replacing restored bills or read receipts.
export function addCedarBills(store) {
  store.bills ??= []
  let changed = false
  for (const bill of store.bills) {
    if (bill.status === 'Voided') {
      bill.status = 'Deleted'
      bill.deletedOn = bill.deletedOn ?? bill.voidedOn ?? bill.date
      bill.voidedOn = null
      changed = true
    }
  }
  const suppliers = [cedar, cascade, highland, ozark, sunridge, brazos, loneStar, gulf, canyon, redRiver, austin]
  const invoices = orders()
  const documents = invoices.map(bill => ({
    id: bill.attachment, kind: 'bill', billId: bill.id, name: bill.id + '.pdf',
  }))
  const mail = structuredClone([reminder, ...followUps])
  const invoiceMail = [
    ['INV-1042', '09:14'], ['SH-30516', '11:26'], ['OK-29153', '14:38'], ['CT-38372', '10:05'],
    ['INV-1081', '13:42'], ['HM-7293', '15:09'], ['CF-78594', '10:54'], ['RR-51406', '16:32'],
  ]
  for (const [index, [id, time]] of invoiceMail.entries()) {
    const bill = invoices.find(b => b.id === id)
    const { vendor } = suppliers.find(s => s.vendor.id === bill.vendorId)
    const due = new Date(bill.due).toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
    const total = (bill.amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
    mail.push({
      id: 'MAIL-' + (3601 + index), thread: 'TH-' + (3001 + index), date: bill.date, time, folder: 'Inbox',
      read: bill.date < '2026-12-01', from: `${vendor.name} <${vendor.email}>`, to: claire,
      subject: `${vendor.name} · Invoice ${id} · ${total}`,
      body: `Hi Claire,\n\nAttached is invoice ${id} for order ${bill.orderNo} (${bill.memo}). Payment of ${total} is due ${due}. Please include the invoice number with your payment.\n\nThank you,\n${vendor.name}`,
      attachments: [bill.attachment],
    })
    bill.memo = `Received via email · ${vendor.email} (${id}.pdf)`
  }
  const imported = invoices.find(b => b.id === 'INV1042')
  imported.memo = `Received via email · ${cedar.vendor.email} (INV1042.pdf)`
  if (addMissing(store.vendors, suppliers.map(({ vendor }) => ({ ...vendor })))) changed = true
  if (addMissing(store.bills, invoices)) changed = true
  if (addMissing(store.documents, documents)) changed = true
  if (addMissing(store.deposits, billActivity(invoices))) changed = true
  if (addMissing(store.mail, [...mail, ...(store.billReplies ?? [])])) changed = true
  if ('billStage' in store || 'billReplies' in store) {
    delete store.billStage
    delete store.billReplies
    changed = true
  }
  return changed
}
