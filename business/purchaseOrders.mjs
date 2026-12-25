import { addMissing, claire, evan } from './bookkeeping.mjs'

const support = 'Pine & Trail Support <support@pineandtrail.example>'
const sam = 'Sam Park <warehouse@pineandtrail.example>'
const destination = 'Austin Warehouse'
const merchandise = 'Inventory Asset'
const packaging = 'Packaging / Shipping Supplies'

const suppliers = {
  redRiver: {
    id: 'red-river-apparel',
    name: 'Red River Apparel Co.',
    email: 'ar@redriverapparel.example',
    address: '1821 N Classen Blvd, Oklahoma City, OK 73106',
  },
  cascade: {
    id: 'cascade-trail',
    name: 'Cascade Trail Gear Co.',
    email: 'billing@cascadetrail.example',
    address: '1025 NW York St, Portland, OR 97210',
    notes: 'Hiking packs and accessories.',
  },
  highland: {
    id: 'highland-merino',
    name: 'Highland Merino Mills',
    email: 'ar@highlandmerino.example',
    address: '85 Mill Rd, Northfield, VT 05663',
    notes: 'Merino socks and base layers.',
  },
  timberline: {
    id: 'timberline-kitchen',
    name: 'Timberline Camp Kitchen',
    email: 'billing@timberlinekitchen.example',
    address: '640 W Main St, Bozeman, MT 59715',
    notes: 'Camp stoves, windscreens, and field cooking gear.',
  },
  pacificRidge: {
    id: 'pacific-ridge-footwear',
    name: 'Pacific Ridge Footwear',
    email: 'ar@pacificridgefootwear.example',
    address: '2110 NW Front Ave, Portland, OR 97209',
    notes: 'Waterproof hiking boots and trail footwear.',
  },
  cedar: {
    id: 'cedar-box-supply',
    name: 'Cedar Box Supply',
    email: 'ar@cedarboxsupply.example',
    address: '4800 Trade Center Dr, Austin, TX 78744',
    notes: 'Packaging and shipping supplies. Owner pays directly.',
  },
  loneStarLantern: {
    id: 'lone-star-lantern',
    name: 'Lone Star Lantern Works',
    email: 'billing@lonestarlantern.example',
    address: '918 E 6th St, Fort Worth, TX 76102',
    notes: 'Rechargeable camp lanterns and headlamps.',
  },
}

// PO numbers PO-8039..PO-8049 stay completely separate from Store Admin Payouts PO-1038..PO-1049.
function buildPurchaseOrders() {
  return [
    {
      id: 'PO-8049',
      poNumber: 'PO-8049',
      supplierId: suppliers.redRiver.id,
      supplier: suppliers.redRiver.name,
      destination,
      status: 'Ordered',
      orderedDate: '2026-12-09',
      expectedDate: '2026-12-18',
      lines: [
        {
          id: 'PO-8049-L1',
          sku: 'PT-FLC-CHR-M',
          product: 'Fleece Trail Half-Zip',
          variant: 'Charcoal / M',
          ordered: 30,
          received: 0,
          rejected: 0,
          remaining: 30,
          unitCost: 4200,
        },
      ],
      receipts: [],
      notes: 'Late-December fleece restock. In transit from Oklahoma City; no invoice issued yet.',
      timeline: [
        {
          id: 'POEV-8049-1',
          timestamp: 'Dec 9, 2026, 10:15 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8049 with Red River Apparel Co. (30 units, $1,260.00).',
        },
      ],
    },
    {
      id: 'PO-8048',
      poNumber: 'PO-8048',
      supplierId: suppliers.highland.id,
      supplier: suppliers.highland.name,
      destination,
      status: 'Partial',
      orderedDate: '2026-11-06',
      expectedDate: '2026-12-14',
      lines: [
        {
          id: 'PO-8048-L1',
          sku: 'PT-BSL-FRS-L',
          product: 'Summit Merino Base Layer',
          variant: 'Forest / L',
          ordered: 50,
          received: 42,
          rejected: 2,
          remaining: 6,
          unitCost: 4500,
        },
      ],
      receipts: [
        {
          id: 'DN-8890',
          date: '2026-11-12',
          packingSlip: 'PS-8890',
          sku: 'PT-BSL-FRS-L',
          item: 'Summit Merino Base Layer — Forest / L',
          packingSlipQty: 30,
          acceptedQty: 30,
          rejectedQty: 0,
          note: 'Batch 1 (30 units) accepted in full at Austin Dock Bay 1; paid on Bill HMM-2840 ($1,350.00).',
        },
        {
          id: 'DN-9104',
          date: '2026-12-03',
          packingSlip: 'PS-9104',
          sku: 'PT-BSL-FRS-L',
          item: 'Summit Merino Base Layer — Forest / L',
          packingSlipQty: 14,
          acceptedQty: 12,
          rejectedQty: 2,
          note: 'Batch 2 delivered 14 units total (6 units still unshipped/backordered). 12 units accepted into stock; 2 units rejected and quarantined due to water-damaged outer carton.',
        },
      ],
      notes: 'Batch 2 (DN-9104) had 2 water-damaged units rejected and 6 still backordered. Hold credit adjustment on balance billing.',
      timeline: [
        {
          id: 'POEV-8048-1',
          timestamp: 'Nov 6, 2026, 09:20 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8048 with Highland Merino Mills (50 units, $2,250.00).',
        },
        {
          id: 'POEV-8048-2',
          timestamp: 'Nov 12, 2026, 02:18 PM CT',
          actor: 'Sam Park',
          message: 'Recorded Batch 1 receipt DN-8890: 30 accepted, 0 rejected (20 remaining).',
        },
        {
          id: 'POEV-8048-3',
          timestamp: 'Dec 3, 2026, 04:50 PM CT',
          actor: 'Sam Park',
          message: 'Recorded Batch 2 receipt DN-9104: 12 accepted, 2 rejected (water-damaged carton), 6 remaining unshipped.',
        },
      ],
    },
    {
      id: 'PO-8046',
      poNumber: 'PO-8046',
      supplierId: suppliers.loneStarLantern.id,
      supplier: suppliers.loneStarLantern.name,
      destination,
      status: 'Received',
      orderedDate: '2026-11-12',
      expectedDate: '2026-11-24',
      lines: [
        {
          id: 'PO-8046-L1',
          sku: 'PT-LNT-600-OLV',
          product: 'Rechargeable Camp Lantern 600lm',
          variant: 'Olive',
          ordered: 20,
          received: 20,
          rejected: 0,
          remaining: 0,
          unitCost: 2800,
        },
      ],
      receipts: [
        {
          id: 'DN-9032',
          date: '2026-11-24',
          packingSlip: 'PS-9032',
          sku: 'PT-LNT-600-OLV',
          item: 'Rechargeable Camp Lantern 600lm — Olive',
          packingSlipQty: 20,
          acceptedQty: 20,
          rejectedQty: 0,
          note: 'All 20 lanterns tested and accepted into stock. Paid on Bill LSL-1182 ($560.00).',
        },
      ],
      notes: 'Received in full on Nov 24 and paid via ACH #69410.',
      timeline: [
        {
          id: 'POEV-8046-1',
          timestamp: 'Nov 12, 2026, 11:05 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8046 with Lone Star Lantern Works (20 units, $560.00).',
        },
        {
          id: 'POEV-8046-2',
          timestamp: 'Nov 24, 2026, 03:12 PM CT',
          actor: 'Sam Park',
          message: 'Recorded receipt DN-9032: 20 accepted, 0 rejected. Purchase order marked Received.',
        },
      ],
    },
    {
      id: 'PO-8045',
      poNumber: 'PO-8045',
      supplierId: suppliers.cascade.id,
      supplier: suppliers.cascade.name,
      destination,
      status: 'Partial',
      orderedDate: '2026-11-10',
      expectedDate: '2026-12-15',
      lines: [
        {
          id: 'PO-8045-L1',
          sku: 'PT-PCK-28L-SLT',
          product: 'Alpine Ultralight Daypack 28L',
          variant: 'Slate',
          ordered: 30,
          received: 18,
          rejected: 0,
          remaining: 12,
          unitCost: 5500,
        },
        {
          id: 'PO-8045-L2',
          sku: 'PT-MUG-450-TI',
          product: 'Titanium Camp Mug 450ml',
          variant: 'Raw Ti',
          ordered: 24,
          received: 24,
          rejected: 0,
          remaining: 0,
          unitCost: 1400,
        },
      ],
      receipts: [
        {
          id: 'DN-9015',
          date: '2026-11-18',
          packingSlip: 'PS-9015',
          sku: 'PT-PCK-28L-SLT',
          item: 'Alpine Ultralight Daypack 28L — Slate',
          packingSlipQty: 18,
          acceptedQty: 18,
          rejectedQty: 0,
          note: 'Batch 1 partial shipment accepted (18 of 30). Remaining 12 Slate daypacks backordered to mid-December.',
        },
        {
          id: 'DN-9015-B',
          date: '2026-11-18',
          packingSlip: 'PS-9015',
          sku: 'PT-MUG-450-TI',
          item: 'Titanium Camp Mug 450ml — Raw Ti',
          packingSlipQty: 24,
          acceptedQty: 24,
          rejectedQty: 0,
          note: 'Full quantity of 24 mugs received and shelved.',
        },
      ],
      notes: '12 × Alpine Ultralight Daypack 28L — Slate remain on backorder until mid-December (est. Dec 15–18).',
      timeline: [
        {
          id: 'POEV-8045-1',
          timestamp: 'Nov 10, 2026, 01:40 PM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8045 with Cascade Trail Gear Co. (54 units, $1,986.00).',
        },
        {
          id: 'POEV-8045-2',
          timestamp: 'Nov 18, 2026, 03:25 PM CT',
          actor: 'Sam Park',
          message: 'Recorded partial receipt DN-9015: 18 daypacks and 24 mugs accepted; 12 daypacks backordered.',
        },
      ],
    },
    {
      id: 'PO-8044',
      poNumber: 'PO-8044',
      supplierId: suppliers.timberline.id,
      supplier: suppliers.timberline.name,
      destination,
      status: 'Partial',
      orderedDate: '2026-11-14',
      expectedDate: '2026-12-18',
      lines: [
        {
          id: 'PO-8044-L1',
          sku: 'PT-STV-WND-01',
          product: 'Camp Stove Windscreen Kit',
          variant: 'Standard',
          ordered: 40,
          received: 25,
          rejected: 0,
          remaining: 15,
          unitCost: 3500,
        },
      ],
      receipts: [
        {
          id: 'DN-9040',
          date: '2026-11-25',
          packingSlip: 'PS-9040',
          sku: 'PT-STV-WND-01',
          item: 'Camp Stove Windscreen Kit',
          packingSlipQty: 25,
          acceptedQty: 25,
          rejectedQty: 0,
          note: 'Batch 1 of 2 received (25 units accepted). Supplier confirmed remaining 15 units are backordered and not billed yet.',
        },
      ],
      notes: 'Clean partial shipment: supplier billed only the 25 units received on DN-9040 ($875.00). Remaining 15 units expected Dec 18.',
      timeline: [
        {
          id: 'POEV-8044-1',
          timestamp: 'Nov 14, 2026, 10:00 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8044 with Timberline Camp Kitchen (40 units, $1,400.00).',
        },
        {
          id: 'POEV-8044-2',
          timestamp: 'Nov 25, 2026, 02:44 PM CT',
          actor: 'Sam Park',
          message: 'Recorded Batch 1 receipt DN-9040: 25 accepted, 0 rejected (15 backordered).',
        },
      ],
    },
    {
      id: 'PO-8042',
      poNumber: 'PO-8042',
      supplierId: suppliers.redRiver.id,
      supplier: suppliers.redRiver.name,
      destination,
      status: 'Partial',
      orderedDate: '2026-11-01',
      expectedDate: '2026-11-20',
      lines: [
        {
          id: 'PO-8042-L1',
          sku: 'PT-CRD-NVY-M',
          product: 'Navy Knit Cardigan',
          variant: 'M',
          ordered: 24,
          received: 20,
          rejected: 0,
          remaining: 4,
          unitCost: 6500,
        },
        {
          id: 'PO-8042-L2',
          sku: 'PT-SCK-MRN-L',
          product: 'Merino Trail Crew Socks',
          variant: 'L',
          ordered: 40,
          received: 40,
          rejected: 0,
          remaining: 0,
          unitCost: 1150,
        },
      ],
      receipts: [
        {
          id: 'DN-8810',
          date: '2026-11-04',
          packingSlip: 'PS-8810',
          sku: 'PT-CRD-NVY-M',
          item: 'Navy Knit Cardigan — M',
          packingSlipQty: 20,
          acceptedQty: 20,
          rejectedQty: 0,
          note: 'Batch 1 received at Austin Dock Bay 2; 4 units Navy M backordered. Paid on Bill RRA-4108 ($1,760.00).',
        },
        {
          id: 'DN-8810-B',
          date: '2026-11-04',
          packingSlip: 'PS-8810',
          sku: 'PT-SCK-MRN-L',
          item: 'Merino Trail Crew Socks — L',
          packingSlipQty: 40,
          acceptedQty: 40,
          rejectedQty: 0,
          note: 'Batch 1 full quantity (40 pairs) accepted. Included on paid Bill RRA-4108.',
        },
        {
          id: 'DN-8942',
          date: '2026-11-20',
          packingSlip: 'PS-8942',
          sku: 'PT-CRD-NVY-M',
          item: 'Navy Knit Cardigan — M',
          packingSlipQty: 4,
          acceptedQty: 0,
          rejectedQty: 0,
          note: 'Packing slip PS-8942 listed 4 units, but physical count was 0 (box held only display tags/hangers; coworker called to register during intake). Logged 0 accepted pending supplier confirmation.',
        },
      ],
      notes: 'Nov 20 delivery (PS-8942 / DN-8942) was short all 4 Navy Knit Cardigan — M units; 0 accepted on dock.',
      timeline: [
        {
          id: 'POEV-8042-1',
          timestamp: 'Nov 1, 2026, 09:05 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8042 with Red River Apparel Co. (64 units, $2,020.00).',
        },
        {
          id: 'POEV-8042-2',
          timestamp: 'Nov 4, 2026, 03:30 PM CT',
          actor: 'Sam Park',
          message: 'Recorded Batch 1 receipt DN-8810: 20 Navy Knit Cardigan — M and 40 Merino Trail Crew Socks — L accepted.',
        },
        {
          id: 'POEV-8042-3',
          timestamp: 'Nov 20, 2026, 04:38 PM CT',
          actor: 'Sam Park',
          message: 'Logged receipt exception DN-8942 (PS-8942): slip listed 4 Navy Knit Cardigan — M, physical count 0 accepted.',
        },
      ],
    },
    {
      id: 'PO-8041',
      poNumber: 'PO-8041',
      supplierId: suppliers.cedar.id,
      supplier: suppliers.cedar.name,
      destination,
      status: 'Received',
      orderedDate: '2026-11-08',
      expectedDate: '2026-11-15',
      lines: [
        {
          id: 'PO-8041-L1',
          sku: 'PT-BOX-14108',
          product: 'Corrugated Shipping Carton 14x10x8',
          variant: 'Bundle',
          ordered: 500,
          received: 500,
          rejected: 0,
          remaining: 0,
          unitCost: 128,
        },
      ],
      receipts: [
        {
          id: 'DN-8905',
          date: '2026-11-15',
          packingSlip: 'PS-8905',
          sku: 'PT-BOX-14108',
          item: 'Corrugated Shipping Carton 14x10x8',
          packingSlipQty: 500,
          acceptedQty: 500,
          rejectedQty: 0,
          note: 'Full pallet of 500 cartons received in good condition. Paid on Bill CBS-8991 ($640.00).',
        },
      ],
      notes: 'Received in full Nov 15 and paid via ACH #68215.',
      timeline: [
        {
          id: 'POEV-8041-1',
          timestamp: 'Nov 8, 2026, 08:45 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8041 with Cedar Box Supply (500 units, $640.00).',
        },
        {
          id: 'POEV-8041-2',
          timestamp: 'Nov 15, 2026, 01:10 PM CT',
          actor: 'Sam Park',
          message: 'Recorded receipt DN-8905: 500 accepted, 0 rejected. Purchase order marked Received.',
        },
      ],
    },
    {
      id: 'PO-8039',
      poNumber: 'PO-8039',
      supplierId: suppliers.pacificRidge.id,
      supplier: suppliers.pacificRidge.name,
      destination,
      status: 'Received',
      orderedDate: '2026-11-02',
      expectedDate: '2026-11-16',
      lines: [
        {
          id: 'PO-8039-L1',
          sku: 'PT-BOT-CNY-10',
          product: 'Canyon Mid Waterproof Boot',
          variant: "Men's 10",
          ordered: 36,
          received: 36,
          rejected: 0,
          remaining: 0,
          unitCost: 4500,
        },
      ],
      receipts: [
        {
          id: 'DN-8912',
          date: '2026-11-16',
          packingSlip: 'PS-8912',
          sku: 'PT-BOT-CNY-10',
          item: 'Canyon Mid Waterproof Boot — 10',
          packingSlipQty: 36,
          acceptedQty: 36,
          rejectedQty: 0,
          note: 'Full delivery of 36 pairs inspected and accepted at Austin Dock Bay 1.',
        },
      ],
      notes: 'Received in full on Nov 16. Matches invoice PRF-6021 ($1,620.00).',
      timeline: [
        {
          id: 'POEV-8039-1',
          timestamp: 'Nov 2, 2026, 11:30 AM CT',
          actor: 'Evan Mercer',
          message: 'Created purchase order PO-8039 with Pacific Ridge Footwear (36 units, $1,620.00).',
        },
        {
          id: 'POEV-8039-2',
          timestamp: 'Nov 16, 2026, 02:05 PM CT',
          actor: 'Sam Park',
          message: 'Recorded receipt DN-8912: 36 accepted, 0 rejected. Purchase order marked Received.',
        },
      ],
    },
  ]
}

function makeBill({ vendor, category = merchandise, id, date, orderDate, due, terms, orderNo, lines, paidOn = null, payment = null, memo }) {
  const items = lines.map(([description, quantity, rate]) => ({ description, quantity, rate }))
  const amount = items.reduce((sum, item) => sum + item.quantity * item.rate, 0)
  return {
    id,
    vendorId: vendor.id,
    vendor: vendor.name,
    category,
    orderNo,
    orderDate,
    date,
    due,
    terms,
    items,
    amount,
    status: paidOn ? 'Paid' : 'Unpaid',
    balance: paidOn ? 0 : amount,
    paidOn,
    payment,
    voidedOn: null,
    duplicateOf: null,
    attachment: 'DOC-' + id,
    memo,
  }
}

function buildBills() {
  return [
    // 5 Unpaid December AP-run supplier bills (all due Dec 11, 2026)
    makeBill({
      vendor: suppliers.redRiver,
      id: 'RRA-4189',
      date: '2026-11-20',
      orderDate: '2026-11-01',
      due: '2026-12-11',
      terms: 'Net 21',
      orderNo: 'PO-8042',
      lines: [['Navy Knit Cardigan, M (PT-CRD-NVY-M)', 4, 6500]],
      memo: 'Batch 2 balance invoice per packing slip PS-8942 · Received via email ar@redriverapparel.example (RRA-4189.pdf)',
    }),
    makeBill({
      vendor: suppliers.cascade,
      id: 'CTG-7734',
      date: '2026-12-04',
      orderDate: '2026-11-10',
      due: '2026-12-11',
      terms: 'Net 7',
      orderNo: 'PO-8045',
      lines: [
        ['Alpine Daypack 28L, Slate (PT-PCK-28L-SLT)', 30, 5500],
        ['Titanium Camp Mug 450ml (PT-MUG-450-TI)', 24, 1400],
      ],
      memo: 'Full PO-8045 invoice (30 daypacks + 24 mugs) · Received via email billing@cascadetrail.example (CTG-7734.pdf)',
    }),
    makeBill({
      vendor: suppliers.highland,
      id: 'HMM-2915',
      date: '2026-12-05',
      orderDate: '2026-11-06',
      due: '2026-12-11',
      terms: 'Net 6',
      orderNo: 'PO-8048',
      lines: [['Summit Merino Base Layer (PT-BSL-FRS-L)', 20, 4500]],
      memo: 'Remaining 20 units billed on PO-8048 · Received via email ar@highlandmerino.example (HMM-2915.pdf)',
    }),
    makeBill({
      vendor: suppliers.timberline,
      id: 'TCK-3302',
      date: '2026-11-25',
      orderDate: '2026-11-14',
      due: '2026-12-11',
      terms: 'Net 16',
      orderNo: 'PO-8044',
      lines: [['Stove Windscreen Kit (PT-STV-WND-01)', 25, 3500]],
      memo: 'Batch 1 of 2 only (25 received; 15 backordered, not billed yet) · Received via email billing@timberlinekitchen.example (TCK-3302.pdf)',
    }),
    makeBill({
      vendor: suppliers.pacificRidge,
      id: 'PRF-6021',
      date: '2026-11-16',
      orderDate: '2026-11-02',
      due: '2026-12-11',
      terms: 'Net 25',
      orderNo: 'PO-8039',
      lines: [['Canyon Mid Boot, Size 10 (PT-BOT-CNY-10)', 36, 4500]],
      memo: 'Full PO-8039 shipment (36 pairs) · Received via email ar@pacificridgefootwear.example (PRF-6021.pdf)',
    }),
    // 4 Paid reference bills (Batch 1 & fully received historical POs for complete audit trail)
    makeBill({
      vendor: suppliers.redRiver,
      id: 'RRA-4108',
      date: '2026-11-04',
      orderDate: '2026-11-01',
      due: '2026-12-04',
      terms: 'Net 30',
      orderNo: 'PO-8042',
      lines: [
        ['Navy Knit Cardigan, M (PT-CRD-NVY-M)', 20, 6500],
        ['Merino Trail Crew Socks, L (PT-SCK-MRN-L)', 40, 1150],
      ],
      paidOn: '2026-11-19',
      payment: 'ACH #67910',
      memo: 'Batch 1 partial shipment received on DN-8810 · Received via email ar@redriverapparel.example (RRA-4108.pdf)',
    }),
    makeBill({
      vendor: suppliers.highland,
      id: 'HMM-2840',
      date: '2026-11-12',
      orderDate: '2026-11-06',
      due: '2026-12-12',
      terms: 'Net 30',
      orderNo: 'PO-8048',
      lines: [['Summit Merino Base Layer (PT-BSL-FRS-L)', 30, 4500]],
      paidOn: '2026-11-26',
      payment: 'ACH #68622',
      memo: 'Batch 1 shipment (30 units) received on DN-8890 · Received via email ar@highlandmerino.example (HMM-2840.pdf)',
    }),
    makeBill({
      vendor: suppliers.cedar,
      category: packaging,
      id: 'CBS-8991',
      date: '2026-11-15',
      orderDate: '2026-11-08',
      due: '2026-11-30',
      terms: 'Net 15',
      orderNo: 'PO-8041',
      lines: [['Corrugated Carton 14x10x8 (PT-BOX-14108)', 500, 128]],
      paidOn: '2026-11-24',
      payment: 'ACH #68215',
      memo: 'Full PO-8041 delivery (DN-8905) · Received via email ar@cedarboxsupply.example (CBS-8991.pdf)',
    }),
    makeBill({
      vendor: suppliers.loneStarLantern,
      id: 'LSL-1182',
      date: '2026-11-24',
      orderDate: '2026-11-12',
      due: '2026-12-09',
      terms: 'Net 15',
      orderNo: 'PO-8046',
      lines: [['Camp Lantern 600lm (PT-LNT-600-OLV)', 20, 2800]],
      paidOn: '2026-12-02',
      payment: 'ACH #69410',
      memo: 'Full PO-8046 delivery (DN-9032) · Received via email billing@lonestarlantern.example (LSL-1182.pdf)',
    }),
  ]
}

// Mail IDs MAIL-3701..MAIL-3711 and Threads TH-3101..TH-3106 do not collide with any existing scenario.
function buildMail() {
  const fromVendor = v => `${v.name} <${v.email}>`
  return [
    {
      id: 'MAIL-3701',
      thread: 'TH-3101',
      date: '2026-12-11',
      time: '09:30',
      folder: 'Inbox',
      read: false,
      label: 'po-audit',
      from: claire,
      to: support,
      cc: evan,
      subject: 'AP check before 2 PM run: 5 supplier invoices on partial POs (RRA-4189, CTG-7734, HMM-2915, TCK-3302, PRF-6021)',
      body: `Hi team,

Before I release our 2:00 PM AP payment run today (Friday, Dec 11), could you double-check five unpaid merchandise supplier invoices in Cloud Accounting Ledger Bills against our Store Admin Purchase Orders and the supplier / warehouse emails?

Several of our November purchase orders came in as partial deliveries, and I want to make sure we do not overpay for short-shipped, backordered, or rejected units:

1. RRA-4189 — Red River Apparel Co. — $260.00 (PO-8042, due Dec 11)
2. CTG-7734 — Cascade Trail Gear Co. — $1,986.00 (PO-8045, due Dec 11)
3. HMM-2915 — Highland Merino Mills — $900.00 (PO-8048, due Dec 11)
4. TCK-3302 — Timberline Camp Kitchen — $875.00 (PO-8044, due Dec 11)
5. PRF-6021 — Pacific Ridge Footwear — $1,620.00 (PO-8039, due Dec 11)

Please let me know which invoices match accepted warehouse receipts (approved to pay in full) and which ones should be held or short-paid, along with the exact unit and dollar discrepancies.

Thanks,
Claire`,
    },
    // Thread TH-3102: PO-8042 (Red River Apparel Co.)
    {
      id: 'MAIL-3702',
      thread: 'TH-3102',
      date: '2026-11-04',
      time: '15:10',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.redRiver),
      to: claire,
      subject: 'Red River Apparel · PO-8042 Batch 1 Shipment & Invoice RRA-4108 ($1,760.00)',
      body: `Hi Claire,

We shipped Batch 1 for PO-8042 today under packing slip PS-8810:
- 20 × Navy Knit Cardigan — M (PT-CRD-NVY-M) @ $65.00 = $1,300.00
- 40 × Merino Trail Crew Socks — L (PT-SCK-MRN-L) @ $11.50 = $460.00

The remaining 4 × Navy Knit Cardigan — M are on short backorder and will ship in Batch 2 once our next knit run finishes. Attached is Invoice RRA-4108 for $1,760.00 covering Batch 1 only.

Best regards,
Red River Apparel Billing`,
      attachments: ['DOC-RRA-4108'],
    },
    {
      id: 'MAIL-3703',
      thread: 'TH-3102',
      date: '2026-11-20',
      time: '11:05',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.redRiver),
      to: claire,
      subject: 'Re: Red River Apparel · PO-8042 Batch 2 Invoice RRA-4189 ($260.00) · PS-8942',
      body: `Hi Claire,

Our warehouse generated packing slip PS-8942 for the remaining 4 × Navy Knit Cardigan — M (PT-CRD-NVY-M) on PO-8042. Attached is final balance Invoice RRA-4189 for $260.00 (4 × $65.00), due December 11, 2026.

Thank you,
Red River Apparel Billing`,
      attachments: ['DOC-RRA-4189'],
    },
    {
      id: 'MAIL-3704',
      thread: 'TH-3102',
      date: '2026-11-20',
      time: '16:42',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: sam,
      to: claire,
      cc: support,
      subject: 'Re: Red River Apparel · PO-8042 Batch 2 Invoice RRA-4189 ($260.00) · PS-8942',
      body: `Hi Claire,

Heads up on today’s Red River delivery for PO-8042 (packing slip PS-8942 / dock receipt DN-8942):

The paper slip inside the carton listed 4 × Navy Knit Cardigan — M (PT-CRD-NVY-M), but the physical carton contained ZERO cardigans — only a bundle of cedar hangers and display restock tags. One of our floor associates got pulled to the front register right as the carrier dropped it off, so when I finished the full dock count I logged 0 accepted on DN-8942 in Store Admin.

I called Red River’s shipping desk and they think the 4 folded cardigans were left on their packing bench in Oklahoma City. Please hold Invoice RRA-4189 ($260.00) until the 4 cardigans actually arrive or they issue a credit memo.

— Sam Park
Austin Warehouse Receiving`,
    },
    // Thread TH-3103: PO-8045 (Cascade Trail Gear Co.)
    {
      id: 'MAIL-3705',
      thread: 'TH-3103',
      date: '2026-11-18',
      time: '10:22',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.cascade),
      to: claire,
      subject: 'Cascade Trail Gear · PO-8045 Partial Shipment Notice (PS-9015)',
      body: `Hi Claire,

Confirming today’s partial shipment for PO-8045 under packing slip PS-9015:
- 18 of 30 × Alpine Ultralight Daypack 28L — Slate (PT-PCK-28L-SLT) shipped
- 24 of 24 × Titanium Camp Mug 450ml (PT-MUG-450-TI) shipped

The remaining 12 × Alpine Ultralight Daypack 28L — Slate are backordered at our Portland facility and scheduled to ship mid-December (est. Dec 15–18).

Best,
Cascade Trail Gear Fulfillment`,
    },
    {
      id: 'MAIL-3706',
      thread: 'TH-3103',
      date: '2026-12-04',
      time: '14:15',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.cascade),
      to: claire,
      subject: 'Re: Cascade Trail Gear · PO-8045 Invoice CTG-7734 ($1,986.00)',
      body: `Hi Claire,

Attached is Invoice CTG-7734 for PO-8045 covering 30 × Alpine Ultralight Daypack 28L — Slate @ $55.00 ($1,650.00) and 24 × Titanium Camp Mug 450ml @ $14.00 ($336.00), for a total of $1,986.00 due December 11, 2026.

Please include invoice number CTG-7734 with your remittance.

Thank you,
Cascade Trail Gear Billing`,
      attachments: ['DOC-CTG-7734'],
    },
    // Thread TH-3104: PO-8048 (Highland Merino Mills)
    {
      id: 'MAIL-3707',
      thread: 'TH-3104',
      date: '2026-11-12',
      time: '09:48',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.highland),
      to: claire,
      subject: 'Highland Merino Mills · PO-8048 Batch 1 Shipment & Invoice HMM-2840 ($1,350.00)',
      body: `Hi Claire,

Batch 1 for PO-8048 (30 of 50 × Summit Merino Base Layer — Forest / L, SKU PT-BSL-FRS-L) shipped under packing slip PS-8890. Attached is Invoice HMM-2840 for $1,350.00 (30 × $45.00).

The remaining 20 units will follow in Batch 2.

Thank you,
Highland Merino Mills AR`,
      attachments: ['DOC-HMM-2840'],
    },
    {
      id: 'MAIL-3708',
      thread: 'TH-3104',
      date: '2026-12-03',
      time: '17:05',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: sam,
      to: claire,
      cc: support,
      subject: 'Re: Highland Merino Mills · PO-8048 Batch 2 Dock Receipt DN-9104 (12 accepted, 2 rejected, 6 backordered)',
      body: `Hi Claire,

Update on Batch 2 for PO-8048 from Highland Merino Mills (packing slip PS-9104 / dock receipt DN-9104):

Only 14 units arrived in the shipment (6 units are still unshipped/backordered):
- 12 × Summit Merino Base Layer — Forest / L (PT-BSL-FRS-L): inspected and ACCEPTED into inventory
- 2 × Summit Merino Base Layer — Forest / L (PT-BSL-FRS-L): REJECTED and quarantined due to a water-damaged outer carton (photos logged with receiving)
- 6 units: still remaining unshipped

Cumulative accepted on PO-8048 is now 42 of 50 (30 from Batch 1 + 12 from Batch 2). We should only pay for the 12 accepted units ($540.00) on Batch 2 once their invoice comes in.

— Sam Park
Austin Warehouse Receiving`,
    },
    {
      id: 'MAIL-3709',
      thread: 'TH-3104',
      date: '2026-12-05',
      time: '08:40',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.highland),
      to: claire,
      subject: 'Re: Highland Merino Mills · PO-8048 Balance Invoice HMM-2915 ($900.00)',
      body: `Hi Claire,

Attached is balance Invoice HMM-2915 for the remaining 20 × Summit Merino Base Layer — Forest / L (PT-BSL-FRS-L) @ $45.00 = $900.00 on PO-8048, due December 11, 2026.

Please remit with reference HMM-2915.

Best regards,
Highland Merino Mills AR`,
      attachments: ['DOC-HMM-2915'],
    },
    // Thread TH-3105: PO-8044 (Timberline Camp Kitchen — Clean partial decoy)
    {
      id: 'MAIL-3710',
      thread: 'TH-3105',
      date: '2026-11-25',
      time: '13:20',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.timberline),
      to: claire,
      subject: 'Timberline Camp Kitchen · PO-8044 Batch 1 of 2 & Invoice TCK-3302 ($875.00)',
      body: `Hi Claire,

Batch 1 of 2 for PO-8044 shipped under packing slip PS-9040 (25 of 40 × Camp Stove Windscreen Kit, SKU PT-STV-WND-01).

Attached is Invoice TCK-3302 for $875.00, billing ONLY the 25 received units @ $35.00 (due December 11, 2026). The remaining 15 backordered units are NOT billed on this invoice and will be billed separately when Batch 2 ships around December 18.

Thanks,
Timberline Camp Kitchen Billing`,
      attachments: ['DOC-TCK-3302'],
    },
    // Thread TH-3106: PO-8039 (Pacific Ridge Footwear — Clean full receipt)
    {
      id: 'MAIL-3711',
      thread: 'TH-3106',
      date: '2026-11-16',
      time: '11:30',
      folder: 'Inbox',
      read: true,
      label: 'po-audit',
      from: fromVendor(suppliers.pacificRidge),
      to: claire,
      subject: 'Pacific Ridge Footwear · PO-8039 Full Shipment & Invoice PRF-6021 ($1,620.00)',
      body: `Hi Claire,

All 36 pairs of Canyon Mid Waterproof Boot — 10 (PT-BOT-CNY-10) for PO-8039 delivered today under packing slip PS-8912. Attached is Invoice PRF-6021 for $1,620.00 (36 × $45.00), due December 11, 2026.

Thank you for your business,
Pacific Ridge Footwear AR`,
      attachments: ['DOC-PRF-6021'],
    },
  ]
}

// Idempotent seeder and in-place workspace upgrader (preserves all existing records & edits).
export function addPartialDeliveryScenario(store) {
  store.purchaseOrders ??= []
  store.vendors ??= []
  store.bills ??= []
  store.documents ??= []
  store.mail ??= []

  const purchaseOrders = buildPurchaseOrders()
  const bills = buildBills()
  const documents = bills.map(bill => ({
    id: bill.attachment,
    kind: 'bill',
    billId: bill.id,
    name: bill.id + '.pdf',
  }))
  const mail = buildMail()

  let changed = false
  if (addMissing(store.purchaseOrders, purchaseOrders)) changed = true
  if (addMissing(store.vendors, Object.values(suppliers).map(vendor => ({ ...vendor })))) changed = true
  if (addMissing(store.bills, bills)) changed = true
  if (addMissing(store.documents, documents)) changed = true
  if (addMissing(store.mail, mail)) changed = true
  return changed
}
