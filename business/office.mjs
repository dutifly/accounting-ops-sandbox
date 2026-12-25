const support = 'support@pineandtrail.example'
const queue = 'Pine & Trail Support <tickets@pineandtrail.example>'
const dock = 'Austin Receiving <dock@pineandtrail.example>'
const address = order => order.customer + ' <' + order.email + '>'
const earlier = (date, days) => new Date(Date.parse(date) - days * 86400000).toISOString().slice(0, 10)

export function office(orders, returns, refunds) {
  const mail = []
  let nextMail = 3305
  const warehouse = {
    id: 'returns', name: 'Warehouse returns',
    columns: ['Return ID', 'Order', 'Customer', 'SKU', 'Qty', 'Status', 'Received', 'Location', 'Reason'],
    rows: [],
  }
  const tickets = {
    id: 'tickets', name: 'Support tickets',
    columns: ['Ticket', 'Order', 'Customer', 'Opened', 'Owner', 'Status', 'Return ID', 'Topic'],
    rows: [],
  }
  function message(thread, sent, from, subject, body, read = true, folder = 'Inbox') {
    const [date, time] = sent.split('T')
    mail.push({
      id: 'MAIL-' + nextMail++, thread: 'TH-' + thread, date, time, subject, body, read, folder,
      from: folder === 'Inbox' ? from : support, to: folder === 'Inbox' ? support : from,
    })
  }

  const leadDays = [4, 7, 8, 3, 5, 6, 4, 7, 8, 5, 6, 7, 5, 6, 6, 5, 6, 5, 4, 2, 0]
  const ticketTime = [
    '12:31', '09:13', '16:22', '11:09', '08:54', '10:28', '15:35', '13:46', '08:11', '09:50',
    '15:23', '11:04', '14:18', '09:26', '10:18', '14:56', '16:30', '12:29', '18:20', '10:32', '09:13',
  ]
  for (const item of returns) {
    const order = orders.find(o => o.id === item.orderId)
    const index = Number(item.id.slice(4)) - 7818
    const ticket = 'CS-' + (4813 + index)
    const refund = refunds.find(r => r.orderId === order.id)
    const received = item.status === 'Received'
    const status = refund?.status === 'Succeeded' ? 'Closed' : 'Open'
    const location = received ? 'ATX · Bay ' + (1 + index % 4) : ''
    const owner = ['Sam Park', 'Avery Shaw', 'Jo Morales'][index % 3]
    const opened = earlier(item.date, leadDays[index])
    warehouse.rows.push([item.id, order.id, order.customer, order.sku, String(item.qty), item.status,
      received ? item.date : '', location, item.reason])
    tickets.rows.push([ticket, order.id, order.customer, opened, owner, status, item.id, item.reason])

    message(ticket, opened + 'T' + ticketTime[index], queue, `[${ticket}] Return request · ${order.id} · ${order.customer}`,
      `Assigned to ${owner}\n\nCustomer: ${address(order)}\nOrder: ${order.id}\nReturn: ${item.id}\nItem: ${order.item}\nReason: ${item.reason}\n\nReply from the shared inbox to keep the customer thread together.`)
    if (received && index >= 10) {
      const scan = ['11:42', '14:37', '09:18', '15:10', '10:36', '16:02', '14:13', '11:21', '12:51'][index - 10]
      message(item.id, item.date + 'T' + scan, dock, `Dock receipt ${item.id} · ${order.id}`,
        `${location} scanned one unit of ${order.sku} for ${order.customer}. The receiving log has been updated.\n\nAustin receiving team`)
    }
  }

  const buyer = number => address(orders.find(order => order.id === '#' + number))
  const maya = buyer(1082)
  message('2841', '2026-11-28T10:16', maya, 'Return label for order #1082',
    'Hi there,\n\nI tried the Ridgeline pack on with a jacket and the straps are a bit too narrow for me. Can I send it back? I still have the tags.\n\nThanks,\nMaya')
  message('2841', '2026-11-29T12:47', maya, 'Re: Return label for order #1082',
    'Hi Maya,\n\nI sent a return label in a separate email. Please put RMA-7832 on the packing slip so our warehouse can match the box to your order.\n\nJo\nPine & Trail', true, 'Sent')
  message('2841', '2026-11-30T10:02', maya, 'Re: Return label for order #1082',
    'Dropped the box off this morning. I put the number inside as you asked. Thanks!')
  message('2841', '2026-12-11T15:27', maya, 'Re: Return label for order #1082',
    'Hi Jo,\n\nThe tracking page says the bag arrived in Austin last Friday, but I still don’t see the $129.00 credit on my card. Can you check whether my return made it there and where things stand with the refund?\n\nMaya Chen', false)
  message('CS-4827', '2026-12-11T15:28', queue, '[CS-4827] New reply from Maya Chen · #1082',
    'Maya Chen replied to the thread for order #1082.\n\nAssigned to Jo Morales\nLinked return RMA-7832\nQueue: Austin / Returns\n\nPlease reply from the support mailbox.', false)
  message('2851', '2026-11-29T14:54', buyer(1083), 'Wrong color on #1083',
    'My daughter wanted the green one and I ordered Ink by mistake. Can I return the blue pack for a refund and place a separate order?\n\nLiam')
  message('2851', '2026-12-08T10:40', buyer(1083), 'Re: Wrong color on #1083',
    'Got the credit email for $129.00. Thank you for sorting that out so quickly!')
  message('2853', '2026-12-03T08:07', buyer(1127), 'Packing the Grove tent for return · #1127',
    'One section of the rear pole was bent when we opened the box. Should I send the rain fly and stakes in the same carton?')
  message('2853', '2026-12-04T16:42', buyer(1127), 'Re: Packing the Grove tent for return · #1127',
    'Hi Erin,\n\nYes, please include the fly and stakes. We can take it back as one package. Our receiving team has a note about the bent pole.\n\nAvery', true, 'Sent')
  message('2856', '2026-12-06T22:30', buyer(1166), 'Receipt for #1166',
    'I have my return label for the jacket. Could you send me a copy of the original payment receipt for my files?')
  message('2861', '2026-12-10T09:31', buyer(1194), 'Parcel pickup for #1194',
    'The carrier just picked up the hammock. Is the shipping confirmation enough or do you also need the printed receipt?', false)
  message('2870', '2026-12-11T09:11', buyer(1204), 'Returning the poles on #1204',
    'Hi, our hiking trip fell through so I’d like to return the poles. They’re still in the original wrapping. Can I drop them at your Austin location?', false)
  const wholesale = 'Casey Jones <casey@riverbend.example>'
  message('2848', '2026-12-02T11:46', wholesale, 'Spring program · invoice 2162',
    'We’re ready to put down the deposit for the spring group. Do you need a separate shipping address for the boathouse?')
  message('2848', '2026-12-08T13:05', wholesale, 'Re: Spring program · invoice 2162',
    'Our office sent the $3,250 deposit this morning. Please use the main camp address for everything except the dry bags.')
  message('2855', '2026-12-09T16:30', 'North Loop Textiles <billing@northloop.example>', 'December fabric shipment',
    'The last 24 rolls are on their way. Please include the batch number on your payment so we can allocate it against the October reservation.')
  message('2865', '2026-12-10T14:17', 'Rae Wilson <rae@hillcountry.example>', 'Gift packs for our guides',
    'The shipment arrived today and all the sizes are correct. Thanks for splitting the order into individual boxes!')
  message('2868', '2026-12-11T08:32', 'Austin Trail Club <outings@trailclub.example>', 'Saturday booth setup',
    'Can you bring the tent samples to the south entrance by 8:30? We have two tables reserved by the registration desk.', false)
  message('2868', '2026-12-11T10:28', 'Austin Trail Club <outings@trailclub.example>', 'Re: Saturday booth setup',
    'We have a Grove tent and two pads ready. I’ll confirm the arrival time with our driver this afternoon.', true, 'Drafts')

  message('2871', '2026-12-07T15:42', buyer(1532), 'Four gifts for our crew · #1532',
    'Hi folks,\n\nI ordered four cranberry camp mugs this afternoon for the guides who staffed our night hikes. Is there a way to get the receipt made out to Juniper Guides for the full $72? No need to wrap them individually.\n\nLena')
  message('2871', '2026-12-08T09:37', buyer(1532), 'Re: Four gifts for our crew · #1532',
    'Hi Lena,\n\nI sent the receipt to your gear inbox. All four mugs will ship in one box with paper dividers.\n\nSam', true, 'Sent')

  // General support requests can remain open without a merchandise return.
  const cases = [
    [1328, '2026-12-09T16:43', 'CS-4834', 'Sam Park', 'Closed', 'Delivery scan at wrong unit',
      'The delivery photo shows a blue door and our apartment has a red one. The parcel contains a Pecan bottle. Could you check which unit the driver used?'],
    [1417, '2026-12-10T12:15', 'CS-4835', 'Avery Shaw', 'Open', 'Swap Rust for Blue',
      'My rain shell arrived today. The fit is great but I’d like the same size in blue. Could you hold one while I send this one in? It still has the hang tag.'],
    [1540, '2026-12-11T13:45', 'CS-4836', 'Jo Morales', 'Open', 'Missing tent stakes',
      'We pitched the Grove tent in the yard and found only six stakes in the bag. Can you send the other two separately? I can send a photo of the label.'],
  ]
  for (const [number, date, ticket, owner, status, topic, body] of cases) {
    const order = orders.find(o => o.id === '#' + number)
    tickets.rows.push([ticket, order.id, order.customer, date.slice(0, 10), owner, status, '', topic])
    message(ticket, date, address(order), `${topic} · ${order.id}`, body, status === 'Closed')
  }
  message('CS-4834', '2026-12-10T12:33', buyer(1328), 'Re: Delivery scan at wrong unit · #1328',
    'Found it! Our neighbor in 4B brought the box over last night. You can close the carrier inquiry. Thanks for checking.\n\nAva')
  message('CS-4835', '2026-12-11T11:04', buyer(1417), 'Re: Swap Rust for Blue · #1417',
    'Hi Casey,\n\nCan you confirm the size printed on the inside tag? I can ask our floor team to check for a blue shell before we start the exchange.\n\nAvery', true, 'Sent')

  // Overnight post-checkout address change requests (Dec 10 evening) and morning warehouse escalation (Dec 11).
  nextMail = 3501 // Leave the existing bookkeeping (3360) and Cedar (3401) IDs intact.
  message('2873', '2026-12-10T21:31', buyer(1715), 'Need to fix ZIP code on order #1715',
    'Hey Pine & Trail team,\n\nChrome autofilled my old ZIP code on order #1715 (Cedar Down Quilt). The street is right (1420 Dexter Ave N, Seattle, WA), but the ZIP should be 98109 instead of 98101.\n\nCould you update that before the label prints?\n\nAppreciate it,\nLeo')
  message('2873', '2026-12-10T21:39', buyer(1715), 'Re: Need to fix ZIP code on order #1715',
    'Hi Leo,\n\nGot it taken care of — I updated the ZIP code on #1715 to 98109 in Store Admin.\n\nBest,\nSam\nPine & Trail Support', true, 'Sent')

  message('2874', '2026-12-10T22:46', buyer(1718), 'Wrong apartment number on order #1718',
    'Hi there,\n\nI just placed order #1718 about ten minutes ago and realized I typed the wrong apartment number. It should be Apt 4B, not Apt 4D (742 Clarkson St, Denver, CO 80203).\n\nCould you update that before it ships? Thanks so much!\n\nElise')
  message('2874', '2026-12-10T22:48', buyer(1718), 'Re: Wrong apartment number on order #1718',
    'Hi Elise,\n\nNo problem at all — I just updated order #1718 to Apt 4B in Store Admin for you. You’re all set!\n\nBest,\nSam\nPine & Trail Support', true, 'Sent')
  message('2874', '2026-12-11T09:14', 'Jo Morales <jo.morales@pineandtrail.example>', 'Fwd: Wrong apartment number on order #1718',
    'Hey fulfillment team — forwarding Elise’s ticket from last night (#1718, Apt 4D -> Apt 4B).\n\nSam updated it in Store Admin at 10:47 PM, but I know you already ran the 9 AM Shipping Desk batch. Can you pull this box off the Parcel Express cart and check if the label still has 4D before the 3 PM pickup?\n\nAlso, quick sanity check — were there any other post-checkout address edits from last night that didn’t sync over to Shipping Desk? Definitely don’t want to get hit with Parcel Express address correction fees.\n\nThanks,\nJo', false)

  message('2875', '2026-12-10T23:12', buyer(1712), 'Forgot my unit number on order #1712',
    'Hi,\n\nI forgot to put my unit number on order #1712 for the Tarrytown Rain Shell. Could you add Unit 12C to 2150 N Halsted St, Chicago, IL 60614? Parcel Express won’t drop packages without a unit number for our mailroom.\n\nThanks,\nLeah')
  message('2875', '2026-12-10T23:20', buyer(1712), 'Re: Forgot my unit number on order #1712',
    'Hi Leah,\n\nAll set! I’ve added Unit 12C to your shipping address on #1712.\n\nBest,\nSam\nPine & Trail Support', true, 'Sent')

  mail.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
  return { mail, sheets: [warehouse, tickets] }
}
