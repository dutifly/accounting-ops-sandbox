import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createStore } from '../business/index.mjs'

const manifest = JSON.parse(readFileSync(new URL('../benchmark/tasks.json', import.meta.url)))
const store = createStore()
const sum = (rows, value) => rows.reduce((n, row) => n + value(row), 0)
const byId = (a, b) => a.id.localeCompare(b.id)
const amount = row => row.amount

function one(rows, predicate) {
  const matches = rows.filter(predicate)
  assert.equal(matches.length, 1, 'Expected a unique match for ' + predicate)
  return matches[0]
}

function answer(id) {
  return one(manifest.tasks, t => t.suite === 'commerce' && t.id === id).groundTruth
}

test('payouts reconcile to transaction detail, posted credits and all matching deposits', () => {
  const payouts = store.payouts.filter(p => p.date >= '2026-12-07' && p.date <= '2026-12-11')
  const exceptions = []
  let netCents = 0, postedCents = 0, ledgerCents = 0
  for (const payout of payouts.sort(byId)) {
    const reference = payout.id
    const net = sum(payout.transactions, amount) - payout.fees
    assert.equal(net, payout.net, reference)
    const bank = one(store.deposits, row => row.reference === reference && row.status === 'Posted')
    assert.equal(bank.amount, net, reference)
    const deposits = store.entries.filter(row => row.reference === reference)
    const booked = sum(deposits, amount)
    netCents += net
    postedCents += bank.amount
    ledgerCents += booked
    if (deposits.length !== 1 || booked !== bank.amount) {
      exceptions.push({
        reference, netCents: net, postedCents: bank.amount,
        deposits: deposits.sort(byId).map(row => ({ id: row.id, amountCents: row.amount })),
        differenceCents: booked - bank.amount,
      })
    }
  }
  assert.deepEqual({
    payoutCount: payouts.length, matchedCount: payouts.length - exceptions.length,
    netCents, postedCents, ledgerCents, exceptions,
  }, answer('commerce-payouts'))
})

test('return, ticket and refund records distinguish two equal amounts', () => {
  const order = one(store.orders, o => o.id === '#1082')
  assert.ok(store.mail.some(m => m.thread === 'TH-2841' && m.from.includes(order.email) && m.subject.includes(order.id)))
  const returned = one(store.returns, r => r.orderId === order.id)
  const sheet = id => one(store.sheets, s => s.id === id).rows
  const receipt = one(sheet('returns'), row => row[0] === returned.id && row[1] === order.id)
  assert.equal(receipt[5], 'Received')
  assert.equal(Number(receipt[4]), returned.qty)
  assert.equal(receipt[6], returned.date)
  const ticket = one(sheet('tickets'), row => row[1] === order.id && row[6] === returned.id)
  assert.ok(store.mail.some(m => m.subject.includes(ticket[0]) && m.subject.includes(order.id)))
  const refund = one(store.refunds, r => r.orderId === order.id)
  const other = one(store.refunds, r => r.orderId !== order.id && r.date === refund.date &&
    r.amount === refund.amount && r.status === 'Succeeded')
  const payout = one(store.payouts, p => p.id === other.payoutId)
  const payment = one(payout.transactions, t => t.id === other.id && t.orderId === other.orderId)
  assert.equal(payment.amount, -other.amount)
  const settled = store.payouts.flatMap(p => p.transactions).filter(t => t.type === 'Refund' && t.orderId === order.id)
  assert.deepEqual({
    returnId: returned.id, receivedOn: receipt[6], units: Number(receipt[4]),
    ticketId: ticket[0], ticketStatus: ticket[5], refundId: refund.id, refundStatus: refund.status,
    attemptCents: refund.amount, refundedCents: sum(settled, t => -t.amount),
    otherRefund: { orderId: other.orderId, refundId: other.id, payoutId: payout.id },
  }, answer('commerce-refund'))
})

test('all active labels in the morning batch match the documented field-level differences', () => {
  const labels = store.shipments.filter(s => s.batchId === 'B-1211-0900' && s.status === 'Label Printed')
  assert.ok(store.mail.some(m => m.thread === 'TH-2874' && m.folder === 'Inbox'))
  const mismatches = []
  for (const label of labels.sort(byId)) {
    const order = one(store.orders, o => o.id === label.orderId)
    assert.ok(label.trackingNumber)
    for (const [field, current] of Object.entries(order.shippingAddress)) {
      const printed = label.shippingAddress[field]
      if (printed === current) continue
      assert.ok(store.mail.some(m => m.subject.includes(order.id)))
      mismatches.push({ orderId: order.id, shipmentId: label.id, field, printed, current })
    }
  }
  assert.deepEqual({
    labelCount: labels.length, importDelayMinutes: store.shipsettings[0].importDelayMinutes, mismatches,
  }, answer('commerce-labels'))
})

test('the Cedar reminder and paid bill represent one purchase with two bank debits', () => {
  const bills = store.bills.filter(b => b.orderNo === 'CB-7618' && b.vendor === 'Cedar Box Supply')
  const paid = one(bills, b => b.status === 'Paid')
  const reminder = one(store.mail, m => m.thread === 'TH-2941' && m.attachments?.length)
  const duplicate = one(bills, b => reminder.attachments.includes(b.attachment))
  assert.notEqual(paid.id, duplicate.id)
  assert.deepEqual(paid.items, duplicate.items)
  const orderValueCents = sum(paid.items, item => item.quantity * item.rate)
  assert.equal(duplicate.amount, orderValueCents)
  assert.equal(paid.amount, orderValueCents)
  const debits = store.deposits.filter(row => row.status === 'Posted' &&
    row.description.includes(paid.vendor.toUpperCase()) && row.amount === -orderValueCents)
    .map(row => ({ reference: row.reference, date: row.date, amountCents: -row.amount }))
    .sort((a, b) => a.date.localeCompare(b.date))
  assert.ok(debits.some(d => d.date === paid.paidOn && paid.payment.includes(d.reference.slice(4))))
  assert.deepEqual({
    bills: bills.sort(byId).map(b => ({ id: b.id, status: b.status, balanceCents: b.balance })),
    debits, orderValueCents, excessCents: sum(debits, d => d.amountCents) - orderValueCents,
  }, answer('commerce-duplicate'))
})

test('receipts support only accepted units that have not been paid for previously', () => {
  const request = one(store.mail, m => m.thread === 'TH-3101')
  const due = store.bills.filter(b => b.status === 'Unpaid' && b.due === request.date && request.body.includes(b.id))
  const invoices = due.sort(byId).map(bill => {
    const po = one(store.purchaseOrders, p => p.poNumber === bill.orderNo && p.supplierId === bill.vendorId)
    assert.ok(store.mail.some(m => m.attachments?.includes(bill.attachment)))
    assert.ok(store.documents.some(doc => doc.id === bill.attachment && doc.name === bill.id + '.pdf'))
    const priorItems = store.bills.filter(b => b.status === 'Paid' && b.orderNo === po.poNumber).flatMap(b => b.items)
    let supportedCents = 0, unsupportedUnits = 0
    for (const item of bill.items) {
      const line = one(po.lines, l => item.description.includes('(' + l.sku + ')'))
      assert.equal(item.rate, line.unitCost)
      const receipts = po.receipts.filter(r => r.sku === line.sku)
      const accepted = sum(receipts, r => r.acceptedQty)
      assert.equal(line.received, accepted)
      const paid = sum(priorItems.filter(i => i.description.includes('(' + line.sku + ')')), i => i.quantity)
      assert.ok(paid <= accepted)
      const supported = Math.min(item.quantity, accepted - paid)
      supportedCents += supported * line.unitCost
      unsupportedUnits += item.quantity - supported
    }
    const billedCents = sum(bill.items, i => i.rate * i.quantity)
    assert.equal(billedCents, bill.amount)
    return {
      billId: bill.id, purchaseOrder: po.poNumber, billedCents, supportedCents,
      holdCents: billedCents - supportedCents, unsupportedUnits,
    }
  })
  assert.deepEqual({
    invoices, billedCents: sum(invoices, i => i.billedCents), supportedCents: sum(invoices, i => i.supportedCents),
    holdCents: sum(invoices, i => i.holdCents),
  }, answer('commerce-receipts'))
})
