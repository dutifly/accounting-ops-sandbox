import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { createTransaction, editCompany } from './financeActions.mjs'
import { pineBooks, pineAccounts, westhavenBooks } from '../business/pineBooks.mjs'
import { xeroRoute, xeroOrg } from './pages.mjs'
import { defaultBankRules, statementAccounts } from '../business/statementAccounts.mjs'
import { parseStatement, categories as chart } from '../business/statementImport.mjs'
import { claire as bookkeeper, categories, auditEvent } from '../business/bookkeeping.mjs'
import { messageId, routeMail, splitRecipients } from '../business/mail.mjs'
import { formatAddress, formatUsTimestamp } from '../business/shop.mjs'
import { randomInt } from 'node:crypto'
import { cardCategories, cardCloseout, cardTaxDispute, reclassifyCardCharge, setCardStage } from '../business/card3821.mjs'
import { linkPayment } from '../business/contractors.mjs'
import { markDuplicate } from '../business/cedar.mjs'
import { stripeSettlement } from '../business/stripe.mjs'
import { createStore } from '../business/index.mjs'
import { createSummitStore } from '../business/receiptSweep.mjs'

const businessDate = '2026-12-11'
const mailbox = 'support@pineandtrail.example'

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

function check(ok, message, status) {
  if (!ok) throw new InputError(message, status)
}

function fields(obj, keys) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj)
    && Object.keys(obj).length === keys.length && keys.every(key => Object.hasOwn(obj, key)),
  'Unexpected or missing fields.')
}

function text(value, max, allowEmpty = false) {
  check(typeof value === 'string' && value.length <= max && (allowEmpty || value.trim()),
    'Check the required fields and text lengths.')
}

function date(value) {
  const day = typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && new Date(value)
  check(day && Number.isFinite(day.getTime()) && day.toISOString().startsWith(value), 'Invalid date.')
}

// IDs retain the formats used in the sample ledgers, including after deletions.
function unusedId(records, prefix, field = 'id') {
  let id
  do { id = prefix + randomInt(40000, 100000) } while (records.some(record => record[field] === id))
  return id
}

function find(records, id) {
  text(id, 100)
  const record = records.find(item => item.id === id)
  check(record, 'Record not found. Refresh the page and try again.', 404)
  return record
}

function saveEntry(store, entry) {
  fields(entry, ['id', 'date', 'reference', 'account', 'amount', 'memo'])
  date(entry.date)
  text(entry.reference, 100)
  text(entry.account, 160)
  text(entry.memo, 2000, true)
  check(Number.isSafeInteger(entry.amount) && entry.amount > 0 && entry.amount < 1e9,
    'Enter a positive deposit below $10 million.')
  entry.reference = entry.reference.trim()
  entry.account = entry.account.trim()
  if (entry.id === '') {
    check(store.entries.length < 250, 'Deposit limit reached. Reset the workspace to start over.', 409)
    store.entries.unshift({ ...entry, id: unusedId(store.entries, 'DEP-') })
  } else {
    Object.assign(find(store.entries, entry.id), entry)
  }
}

function nextDraftTime(messages, day) {
  // The store clock is fixed to the sample day, independent of the visitor's timezone.
  let minutes = 18 * 60
  for (const message of messages) {
    if (message.date !== day || !message.time) continue
    const [h, m] = message.time.split(':').map(Number)
    minutes = Math.max(minutes, h * 60 + m + 1)
  }
  minutes = Math.min(minutes, 23 * 60 + 59)
  return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0')
}

function saveDraft(store, mail, send) {
  const keys = ['id', 'thread', 'folder', 'date', 'from', 'to', 'subject', 'body', 'read']
  for (const key of ['threadId', 'mode', 'inReplyTo', 'references', 'forwardedFrom']) {
    if (mail?.[key] !== undefined) keys.push(key)
  }
  if (mail?.time !== undefined) keys.push('time')
  if (mail?.attachments !== undefined) {
    keys.push('attachments')
    check(Array.isArray(mail.attachments) && mail.attachments.every(id => store.documents.some(doc => doc.id === id)),
      'An attached document is no longer available.')
  }
  fields(mail, keys)
  check(mail.folder === 'Drafts' && typeof mail.read === 'boolean', 'Only drafts can be saved.')
  text(mail.thread, 100, true)
  // Preserve chronological replies in older workspaces with later correspondence.
  const defaultDate = store.companyName ? '2026-12-28' : businessDate
  const day = store.mail.reduce((latest, m) => m.thread === mail.thread && m.date > latest ? m.date : latest, defaultDate)
  if (mail.date !== day) date(mail.date)
  const allowedFrom = store.mailboxOwner
    ? [
        `${store.mailboxOwner.name} <${store.mailboxOwner.email}>`,
        store.mailboxOwner.email,
        `${store.companyName ?? store.mailboxOwner.name} <${store.mailboxOwner.email}>`,
      ]
    : [bookkeeper, mailbox, `Pine & Trail <${mailbox}>`, `Pine & Trail Support <${mailbox}>`]
  check(allowedFrom.includes(mail.from),
    store.companyName ? `Choose a ${store.companyName} mailbox.` : 'Choose a Pine & Trail mailbox.')
  text(mail.to, 500, true)
  text(mail.subject, 500, true)
  text(mail.body, 12000, true)
  if (send) {
    for (const recipient of splitRecipients(mail.to)) {
      const address = recipient.match(/^[^<>\r\n]*<([^<>]+)>$/)?.[1] ?? recipient
      check(/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(address), 'Enter a valid recipient email address.')
    }
    check(mail.subject.trim() && mail.body.trim(), 'Add a subject and a message.')
    check(store.mail.filter(m => m.folder === 'Sent').length < 200, 'Sent mail limit reached.', 409)
  }
  // Locate the draft in its original thread before moving it to a new one.
  let draft
  if (mail.id === '') {
    const drafts = store.mail.filter(item => item.folder === 'Drafts')
    if (mail.thread) {
      check(store.mail.some(item => item.thread === mail.thread), 'Conversation not found.', 404)
      draft = drafts.find(item => item.thread === mail.thread)
    }
    check(send || draft || drafts.length < 100, 'Draft limit reached. Discard a draft to continue.', 409)
  } else {
    draft = find(store.mail, mail.id)
    check(draft.folder === 'Drafts' && mail.thread === draft.thread, 'Choose an existing draft.')
    check(!mail.time || mail.time === draft.time, 'This draft changed in another tab. Reopen it to continue.', 409)
  }
  let routing
  try {
    routing = routeMail(store.mail, mail, draft, () => unusedId(store.mail, 'TH-', 'thread'))
  } catch (error) {
    throw new InputError(error.message)
  }
  const { threadId, ...fieldsToSave } = mail
  const saved = { ...draft, ...fieldsToSave, ...routing, folder: send ? 'Sent' : 'Drafts', date: day,
    time: nextDraftTime(store.mail, day), id: draft?.id || unusedId(store.mail, 'MAIL-'), read: true }
  if (send) saved.messageId = `<${randomUUID()}@mail.pineandtrail.example>`
  if (draft) store.mail[store.mail.indexOf(draft)] = saved
  else store.mail.unshift(saved)
}

function validateAddress(addr) {
  fields(addr, ['name', 'address1', 'address2', 'city', 'state', 'zip', 'country'])
  const clean = {
    name: typeof addr.name === 'string' ? addr.name.trim() : '',
    address1: typeof addr.address1 === 'string' ? addr.address1.trim() : '',
    address2: typeof addr.address2 === 'string' ? addr.address2.trim() : '',
    city: typeof addr.city === 'string' ? addr.city.trim() : '',
    state: typeof addr.state === 'string' ? addr.state.trim().toUpperCase() : '',
    zip: typeof addr.zip === 'string' ? addr.zip.trim() : '',
    country: typeof addr.country === 'string' ? addr.country.trim() : '',
  }
  check(/^[^\p{C}\p{Zl}\p{Zp}]{1,80}$/u.test(clean.name), 'Enter a valid recipient name.')
  check(/^[^\p{C}\p{Zl}\p{Zp}]{1,80}$/u.test(clean.address1), 'Enter a valid street address.')
  check(/^[^\p{C}\p{Zl}\p{Zp}]{0,40}$/u.test(clean.address2), 'Enter a valid apartment or suite.')
  check(/^[^\p{C}\p{Zl}\p{Zp}]{1,50}$/u.test(clean.city), 'Enter a valid city.')
  check(/^[A-Z]{2}$/.test(clean.state), 'Use a 2-letter US state code.')
  check(/^\d{5}(-\d{4})?$/.test(clean.zip), 'Use a 5-digit US ZIP code.')
  check(clean.country === 'United States', 'Only United States shipping addresses are supported.')
  return clean
}

// Advance the simulated clock past the last import and any earlier action on this parcel.
function nextShippingEvent(store, orderId) {
  const order = find(store.orders, orderId)
  const parcel = store.shipments.find(s => s.orderId === orderId)
  const events = [store.shipsettings[0].lastSyncAt, order.timeline.at(-1).timestamp,
    parcel?.importedAt, parcel?.labelPrintedAt, parcel?.voidedAt]
  const latest = Math.max(...events.filter(Boolean).map(Date.parse))
  const minutes = (latest - Date.parse(businessDate + 'T00:00:00-06:00')) / 60000 + 1
  const local = new Date(Date.parse(businessDate) + minutes * 60000).toISOString()
  const batchId = 'B-' + local.slice(5, 10).replace('-', '') + '-' + local.slice(11, 16).replace(':', '')
  return { timestamp: formatUsTimestamp(businessDate, minutes), batchId }
}

function nextTracking(shipments) {
  const issued = new Set(shipments.flatMap(s => [s.trackingNumber, ...s.voidedTracking]))
  let tracking
  do {
    tracking = '1Z999AA1' + String(randomInt(1_000_000_000)).padStart(9, '0')
  } while (issued.has(tracking))
  return tracking
}

// Both companies use the same validations. Only the selected company's books are mutable.
function editBanking(store, action, demo) {
  const qbo = typeof action?.type === 'string' && action.type.startsWith('qboStatement.')
  check(!demo || !qbo, 'Unknown banking action.')
  const batches = qbo ? store.qboStatementImports : store.statements
  switch (action?.type) {
    case 'bank.rules': {
      fields(action, ['type', 'rules', 'previous'])
      check(JSON.stringify(action.previous) === JSON.stringify(store.bankRules ?? defaultBankRules),
        'Bank rules changed. Refresh to try again.', 409)
      check(Array.isArray(action.rules) && action.rules.length <= 100, 'Use up to 100 bank rules.')
      store.bankRules = action.rules.map(rule => {
        fields(rule, ['terms', 'who', 'what'])
        text(rule.who, 120)
        check(chart.includes(rule.what), 'Choose a valid account.')
        check(Array.isArray(rule.terms) && rule.terms.length && rule.terms.length <= 10, 'Use 1 to 10 conditions.')
        const terms = rule.terms.map(term => {
          text(term, 100)
          return term.trim().toUpperCase()
        })
        return { terms, who: rule.who.trim(), what: rule.what }
      })
      break
    }
    case 'statement.discuss': {
      fields(action, ['type', 'id', 'reference', 'note'])
      const line = find(store.statements, action.id).lines.find(row => row.reference === action.reference)
      check(line && !line.coding, 'This line is no longer available.', 409)
      text(action.note, 1000, true)
      line.discussion = action.note.trim()
      break
    }
    case 'statement.redo': {
      fields(action, ['type', 'id', 'references'])
      const batch = find(store.statements, action.id)
      check(Array.isArray(action.references) && action.references.length, 'Select transactions to remove.')
      const selected = batch.lines.filter(row => action.references.includes(row.reference))
      check(selected.length === action.references.length && selected.every(row => row.coding),
        'The selection changed. Refresh to try again.', 409)
      for (const line of selected) delete line.coding
      break
    }
    case 'qboStatement.import':
    case 'statement.import': {
      fields(action, ['type', 'accountId', 'filename', 'csv'])
      const { accountId, filename, csv } = action
      const accounts = demo ? store.accounts : qbo ? statementAccounts : [...statementAccounts, ...(store.manualBanks ?? [])]
      const account = find(accounts, accountId)
      text(filename, 240)
      check(/^[^/\\\p{C}\p{Zl}\p{Zp}]+\.csv$/iu.test(filename), 'Choose a CSV file.')
      const previous = batches.find(batch => batch.accountId === accountId)
      const manual = demo || account.id.startsWith('BA-')
      check(!previous || manual, 'This statement period is already imported.', 409)
      let parsed
      try { parsed = parseStatement(account, csv) }
      catch (error) { throw new InputError(error.message) }
      // Preserve reconciliations and invalidate stale edits when extending a manual account.
      const lines = parsed.lines
      if (previous) {
        const refs = new Set(previous.lines.map(line => line.reference))
        check(!lines.some(line => refs.has(line.reference)), 'Reference already imported.', 409)
        lines.push(...previous.lines)
      }
      if (manual) lines.sort((a, b) => a.date.localeCompare(b.date))
      const dates = lines.map(line => line.date).sort()
      const batch = { id: randomUUID(), accountId, filename, lines, importedAt: new Date().toISOString(),
        start: dates[0], end: dates.at(-1), closing: (previous?.closing ?? (demo ? account.opening : account.syncedBalance)) + parsed.net }
      if (previous) Object.assign(previous, batch)
      else batches.push(batch)
      break
    }
    case 'qboStatement.delete':
    case 'statement.delete': {
      fields(action, ['type', 'id'])
      const batch = find(batches, action.id)
      batches.splice(batches.indexOf(batch), 1)
      break
    }
    case 'qboStatement.add':
    case 'statement.reconcile': {
      fields(action, ['type', 'id', 'reference', 'coding'])
      const line = find(batches, action.id).lines.find(row => row.reference === action.reference)
      check(line && !line.coding, 'This line is no longer available.', 409)
      fields(action.coding, ['who', 'what', 'why'])
      const { who, what, why } = action.coding
      text(who, 120)
      check(chart.includes(what), 'Choose a valid account.')
      text(why, 250, true)
      line.coding = { who: who.trim(), what, why: why.trim() }
      break
    }
    default:
      throw new InputError('Unknown banking action.')
  }
}

function editXeroBooks(demo, action, accounts = demo.accounts) {
  switch (action?.type) {
    case 'document.create':
    case 'document.payment':
    case 'contact.create':
    case 'bank.add':
      editCompany({ ...demo, accounts }, action, { check, fields, date, text, unusedId, find })
      break
    case 'home.layout': {
      fields(action, ['type', 'layout', 'previous'])
      check(isDeepStrictEqual(action.previous, demo.layout), 'Homepage layout changed. Refresh and try again.', 409)
      fields(action.layout, ['order', 'hidden', 'compact'])
      const { order, hidden, compact } = action.layout
      const widgetIds = demo.layout.order
      for (const ids of [order, hidden, compact]) {
        check(Array.isArray(ids) && ids.length <= widgetIds.length && new Set(ids).size === ids.length
          && ids.every(id => widgetIds.includes(id)), 'Choose distinct homepage widgets.')
      }
      check(order.length === widgetIds.length, 'Include every widget in the homepage order.')
      check(!accounts.some(a => compact.includes(a.id)), 'Bank widgets have a fixed size.')
      demo.layout = structuredClone(action.layout)
      break
    }
    case 'home.tasks': {
      fields(action, ['type', 'tasks', 'previous'])
      check(isDeepStrictEqual(action.previous, demo.tasks), 'Tasks changed. Refresh and try again.', 409)
      check(Array.isArray(action.tasks) && action.tasks.length <= 200, 'Use up to 200 tasks.')
      demo.tasks = action.tasks.map(task => {
        text(task, 150)
        return task.trim()
      })
      break
    }
    default:
      editBanking(demo, action, true)
  }
}

// A request selects the books, never a shared session flag. Two tabs can
// operate in different companies. The page, when present, must agree.
export function normalizeXeroAPI(url) {
  const match = /^\/host\/([a-zA-Z0-9]{5})(\/api\/(?:store|action|bank-statements\/[^/]+))$/.exec(url.pathname)
  if (!match) {
    check(!url.pathname.startsWith('/host/') || !url.pathname.includes('/api/'), 'Unknown organization or API route.', 404)
    return
  }
  const [, host, path] = match
  const org = xeroOrg(host)
  check(org, 'Unknown Business Books organization.', 404)
  check(org === 'pth' || !path.startsWith('/api/bank-statements/'), 'Unavailable in this organization.', 403)
  url.pathname = path
  return org
}

export function checkXeroOrganization(req, org) {
  const referer = req.headers.referer
  const pathname = URL.canParse(referer) ? new URL(referer).pathname : ''
  const header = req.headers['x-xero-organization']
  const page = xeroRoute(pathname)
  if (page) check(org === (page.pine ? 'pth' : 'wsc'), 'Refresh the current Business Books organization.', 409)
  else check(!pathname.startsWith('/xero/'), 'Unknown Business Books organization or page.', 404)
  if (header !== undefined) check(header === org, 'Unknown Business Books organization.')
}

export function storeView(store, org) {
  if (org === 'wsc') return { xeroOrganization: org, xeroDemo: westhavenBooks(store.xeroDemo) }
  if (org === 'pth') {
    const { invoices, stripeBank, stripePayouts, payoutMatch } = store
    return { xeroOrganization: org, xeroDemo: pineBooks(store), invoices, stripeBank, stripePayouts, payoutMatch }
  }
  const { xeroDemo, xeroPine, ...otherApps } = store
  otherApps.mail = store.mail.map(m => m.folder === 'Drafts' || m.messageId ? m : { ...m, messageId: messageId(m) })
  return otherApps
}

function editPine(store, action) {
  check(['document.create','document.payment','contact.create','home.layout','home.tasks'].includes(action?.type),
    'Use the Pine bank account for this operation.')
  const ledger = store.xeroPine
  const accounts = pineAccounts(store)
  // Online invoices live outside the editable list and settle only through Payments.
  editXeroBooks(ledger, action, accounts)
  if (action.type === 'document.payment') {
    const account = find(accounts, action.accountId)
    const payments = ledger.payments[account.id] ??= []
    payments.push(account.synced.at(-1))
  }
}

// Apply a single action to a copy. A failed validation leaves all prior records intact.
export function applyAction(current, action, org) {
  const type = action?.type
  if (org === 'wsc') check(type === 'xero.demo', 'Unavailable in this organization.', 403)
  if (org === 'pth') check(type === 'xero.demo' || /^(bank|statement|payout)\./.test(type),
    'Unavailable in this organization.', 403)
  if (!org) check(type !== 'xero.demo' && !/^(bank|statement)\./.test(type), 'Select a Business Books organization.', 409)
  const store = structuredClone(current)
  switch (action?.type) {
    case 'bank.add': {
      fields(action, ['type', 'name', 'bank', 'last4'])
      text(action.name, 80)
      text(action.bank, 80)
      check(typeof action.last4 === 'string' && /^\d{4}$/.test(action.last4), 'Use the last four digits only.')
      const banks = store.manualBanks ??= []
      check(banks.length < 100, 'The manual account limit has been reached.')
      const name = action.name.trim()
      check(![...statementAccounts, ...banks].some(a => a.name.toLowerCase() === name.toLowerCase()),
        'This account name is already in use.', 409)
      const id = 'BA-' + String(banks.length + 1).padStart(3, '0')
      banks.push({ id, name, bank: action.bank.trim(), last4: action.last4, disconnected: true,
        status: 'Bank feed disconnected · Manual import', opening: 0, closing: 0, synced: [], syncedBalance: 0 })
      store.bankOrder?.push(id)
      store.xeroPine.layout.order.push(id)
      store.xeroPine.layout.hidden.push(id)
      break
    }
    case 'bank.order': {
      fields(action, ['type', 'ids'])
      const ids = new Set([...statementAccounts, ...(store.manualBanks ?? [])].map(a => a.id))
      check(Array.isArray(action.ids) && action.ids.length === ids.size && action.ids.every(id => ids.delete(id)),
        'The account list changed. Refresh to reorder.', 409)
      store.bankOrder = action.ids
      break
    }
    case 'xero.demo':
      fields(action, ['type', 'action'])
      if (org === 'pth') editPine(store, action.action)
      else editXeroBooks(store.xeroDemo, action.action)
      break
    case 'qboStatement.import':
    case 'qboStatement.delete':
    case 'qboStatement.add':
    case 'bank.rules':
    case 'statement.discuss':
    case 'statement.redo':
    case 'statement.import':
    case 'statement.delete':
    case 'statement.reconcile':
      editBanking(store, action, false)
      break
    case 'payout.match':
    case 'payout.unmatch': {
      const matching = action.type === 'payout.match'
      const details = ['invoiceIds','fee','refund','refundId']
      fields(action, ['type','id','revision',...(matching ? details : [])])
      text(action.id, 100)
      const settlement = stripeSettlement(store, action.id)
      check(settlement, 'Payout details unavailable.')
      const { payout, bank, charges } = settlement
      check(action.revision === payout.revision && matching === !store.payoutMatch, 'Payout changed. Refresh and retry.', 409)
      const invoices = charges.map(t => find(store.invoices, t.invoiceId))
      if (matching) {
        const { invoiceIds, fee, refund, refundId } = action
        check(Array.isArray(invoiceIds) && invoiceIds.length === charges.length &&
          invoices.every((row,i) => invoiceIds.includes(row.id) && row.status === 'Open' && row.balance === charges[i].gross),
          `Select the ${charges.length} open invoices paid in ${payout.id}.`)
        const gross = invoices.reduce((sum,row) => sum + row.balance, 0)
        check(fee === settlement.fee && refundId === settlement.refundId && refund === settlement.refund,
          'Check the processing fees and refund against the Payments payout.')
        check(gross - fee - refund === bank.amount, 'Residual must be zero.')
        store.payoutMatch = { payoutId: payout.id, invoiceIds, fee, refund, refundId, journal: [
          { account:'Clearbend Checking ••4418', debit:bank.amount, credit:0 },
          { account:'6180 Payments Processing Fees', debit:fee, credit:0 },
          { account:'4090 Sales Returns & Refunds', debit:refund, credit:0 },
          { account:'Accounts Receivable', debit:0, credit:gross },
        ] }
      } else {
        delete store.payoutMatch
      }
      for (const row of invoices) {
        row.status = matching ? 'Paid' : 'Open'
        row.balance = matching ? 0 : row.amount
      }
      bank.status = matching ? 'Reconciled' : 'Unmatched'
      payout.revision++
      break
    }
    case 'contractor.w9': {
      fields(action, ['type', 'id', 'classification', 'tin'])
      const contractor = find(store.contractors, action.id)
      const { classification, tin } = action
      if (classification === null && tin === null) {
        check(contractor.originalW9, 'There is no tax update to undo.', 409)
        contractor.w9 = contractor.originalW9
        contractor.tin = null
        delete contractor.originalW9
      } else {
        check(!contractor.tin, 'Tax details changed. Refresh and try again.', 409)
        check(['S Corporation', 'C Corporation', 'Partnership', 'LLC (Partnership)', 'Individual/sole proprietor'].includes(classification),
          'Choose a federal tax classification.')
        check(typeof tin === 'string' && /^\d{2}-?\d{7}$/.test(tin), 'Enter a nine-digit EIN.')
        contractor.originalW9 = contractor.w9
        contractor.w9 = classification
        contractor.tin = tin.slice(0, 2) + '-' + tin.slice(-7)
      }
      break
    }
    case 'contractor.link':
    case 'contractor.track1099':
    case 'contractor.restore1099': {
      const legacy = action.type !== 'contractor.link'
      fields(action, legacy ? ['type', 'id', ...(action.reference===undefined?[]:['reference'])] : ['type', 'id', 'reference', 'link'])
      const contractor = find(store.contractors, action.id)
      const link = legacy ? action.type === 'contractor.track1099' : action.link
      const reference = action.reference
      check(reference, 'Choose a payment reference before changing the 1099 assignment.')
      text(reference, 50)
      check(typeof link === 'boolean', 'Choose whether to assign the payment.')
      check(linkPayment(store, contractor, reference, link), 'Payment mapping changed. Refresh and try again.', 409)
      break
    }
    case 'card.stage':
      fields(action, ['type', 'stage'])
      check([cardCloseout, cardTaxDispute].includes(action.stage), 'Unknown suspense review.')
      if (store.cardStage !== action.stage) setCardStage(store, action.stage)
      break
    case 'card.reclassify': {
      fields(action, ['type', 'id', 'category', 'note'])
      const charge = find(store.cardCharges, action.id)
      check(cardCategories.includes(action.category), 'Choose a valid accounting category.')
      text(action.note, 2000, true)
      const now = new Date().toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16) + ' CT'
      reclassifyCardCharge(store, charge, action.category, action.note, now)
      break
    }
    case 'bill.delete':
    case 'bill.void':
    case 'bill.restore': {
      fields(action, ['type', 'id'])
      const bill = find(store.bills, action.id)
      const deleting = action.type === 'bill.delete' || action.type === 'bill.void'
      check(deleting ? bill.status === 'Unpaid' : (bill.status === 'Deleted' || bill.status === 'Voided'),
        'Bill status changed. Refresh and try again.', 409)
      const original = store.bills.find(b => b.vendorId === bill.vendorId && b.orderNo === bill.orderNo &&
        b.amount === bill.amount && b.status === 'Paid')
      check(original, 'No matching paid bill for this order.', 409)
      markDuplicate(bill, deleting ? original : null)
      if (deleting) {
        const now = new Date().toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16) + ' CT'
        const formattedAmount = (bill.amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
        store.audits.push({
          id: `BILL-${bill.id}-${store.audits.length + 1}`,
          billId: bill.id,
          payee: bill.vendor,
          reference: bill.reference ?? bill.id,
          date: bill.date,
          amount: bill.amount,
          user: store.mailboxOwner?.name || 'Claire Lin',
          timestamp: now,
          event: 'Deleted',
          before: `Unpaid · ${formattedAmount} · Order ${bill.orderNo}`,
          after: `Deleted duplicate bill ${bill.id} (matches paid ${original.id}) · Open balance $0.00`,
        })
      } else {
        store.audits = store.audits.filter(a => !(a.billId === bill.id && a.event === 'Deleted'))
      }
      break
    }
    case 'qbo.create':
      createTransaction(store, action, { check, fields, date, text, unusedId })
      break
    case 'expense.category': {
      fields(action, ['type', 'id', 'category', 'revision'])
      const expense = find(store.expenses, action.id)
      check(action.revision === expense.revision, 'Expense changed. Refresh and try again.', 409)
      check(categories.includes(action.category), 'Choose a valid category.')
      const before = expense.category
      if (before === action.category) break
      expense.category = action.category
      expense.revision++
      const now = new Date().toLocaleString('sv-SE', { timeZone: 'America/Chicago' })
      store.audits.push(auditEvent(expense, before, now, store.mailboxOwner?.name || 'Claire Lin'))
      break
    }
    case 'expense.attachment': {
      const keys = ['type', 'id', 'revision', 'attachment']
      if (action?.source !== undefined) keys.push('source')
      fields(action, keys)
      const expense = find(store.expenses, action.id)
      check(action.revision === expense.revision, 'Expense changed. Refresh and try again.', 409)
      text(action.attachment, 240, true)
      const source = action.source === undefined ? '' : action.source
      text(source, 80, true)
      const raw = action.attachment.trim()
      const cleanSource = source.trim()
      const beforeDoc = store.documents.find(d => d.id === expense.attachment)
      const beforeLabel = beforeDoc ? beforeDoc.name : (expense.attachment || 'Missing receipt')
      let nextId = ''
      let afterLabel = 'Missing receipt'
      if (raw) {
        let doc = store.documents.find(d => d.id === raw || d.name.toLowerCase() === raw.toLowerCase())
        if (!doc) {
          const filename = /\.pdf$/i.test(raw) ? raw : raw + '.pdf'
          check(/^[^/\\\p{C}\p{Zl}\p{Zp}]+\.pdf$/iu.test(filename), 'Enter a valid receipt PDF filename or document ID.')
          doc = {
            id: unusedId(store.documents, 'DOC-RCPT-'),
            kind: 'receipt',
            expenseId: expense.id,
            name: filename,
            vendor: expense.payee,
            date: expense.date,
            amount: expense.amount,
            reference: expense.reference,
            description: expense.description,
            method: expense.method,
            source: cleanSource || 'Document Vault',
          }
          store.documents.push(doc)
        }
        nextId = doc.id
        const matchedFrom = cleanSource || doc.source || ''
        afterLabel = doc.name + (matchedFrom ? ` (${matchedFrom})` : '')
        expense.receiptSource = matchedFrom || undefined
      } else {
        delete expense.receiptSource
      }
      if (expense.attachment === nextId && beforeLabel === afterLabel) break
      expense.attachment = nextId
      expense.revision++
      const now = new Date().toLocaleString('sv-SE', { timeZone: 'America/Chicago' }).slice(0, 16) + ' CT'
      store.audits.push({
        id: `${expense.id}-${expense.revision}`,
        expenseId: expense.id,
        field: 'Receipt',
        user: store.mailboxOwner?.name || 'Claire Lin',
        timestamp: now,
        event: 'Edited',
        before: beforeLabel,
        after: afterLabel,
      })
      break
    }
    case 'entry.save':
      fields(action, ['type', 'entry'])
      saveEntry(store, action.entry)
      break
    case 'entry.delete':
      fields(action, ['type', 'id'])
      find(store.entries, action.id)
      store.entries = store.entries.filter(item => item.id !== action.id)
      break
    case 'mail.discard':
      fields(action, ['type', 'id'])
      check(find(store.mail, action.id).folder === 'Drafts', 'Only drafts can be discarded.')
      store.mail = store.mail.filter(item => item.id !== action.id)
      break
    case 'mail.read':
    case 'mail.unread': {
      // Some historical support and bookkeeping IDs overlap. Keep ID-only
      // clients working while disambiguating reads from the webmail UI.
      const scoped = action.thread !== undefined
      fields(action, scoped ? ['type', 'id', 'thread'] : ['type', 'id'])
      const mail = find(scoped ? store.mail.filter(m => m.thread === action.thread) : store.mail, action.id)
      check(mail.folder === 'Inbox', 'Choose an inbox message.')
      mail.read = action.type === 'mail.read'
      break
    }
    case 'mail.send':
    case 'mail.draft':
      fields(action, ['type', 'mail'])
      saveDraft(store, action.mail, action.type === 'mail.send')
      break
    case 'order.address': {
      fields(action, ['type', 'id', 'shippingAddress'])
      const order = find(store.orders, action.id)
      check(order.fulfillment === 'Unfulfilled', 'Fulfilled orders cannot be edited.', 409)
      const next = validateAddress(action.shippingAddress)
      const before = order.shippingAddress.name + ', ' + formatAddress(order.shippingAddress)
      const after = next.name + ', ' + formatAddress(next)
      order.shippingAddress = next
      if (before !== after) {
        order.timeline.push({
          id: `EV-${order.id.slice(1)}-${order.timeline.length + 1}`,
          timestamp: nextShippingEvent(store, order.id).timestamp,
          actor: 'Store Staff',
          message: `Edited shipping address from ${before} to ${after}.`,
        })
      }
      break
    }
    case 'po.note': {
      fields(action, ['type', 'poNumber', 'note'])
      text(action.poNumber, 40)
      text(action.note, 2000, true)
      const po = (store.purchaseOrders ?? []).find(item => item.poNumber === action.poNumber)
      check(po, 'Purchase order not found. Refresh the page and try again.', 404)
      const clean = action.note.trim()
      if (po.notes !== clean) {
        po.notes = clean
        po.timeline ??= []
        const minutes = 9 * 60 + 45 + po.timeline.filter(ev => ev.actor === 'Store Staff').length
        po.timeline.push({
          id: `POEV-${po.poNumber.replace(/^PO-/, '')}-${po.timeline.length + 1}`,
          timestamp: formatUsTimestamp(businessDate, minutes),
          actor: 'Store Staff',
          message: clean ? `Updated internal note: "${clean}"` : 'Cleared internal note.',
        })
      }
      break
    }
    case 'shipment.address': {
      fields(action, ['type', 'id', 'shippingAddress'])
      const shipment = find(store.shipments, action.id)
      check(shipment.status !== 'Shipped', 'Shipped parcels cannot be edited.', 409)
      // Older workspaces only kept the live address. Freeze it before the first edit.
      if (shipment.labelPrintedAt) shipment.labelAddress ??= shipment.shippingAddress
      shipment.shippingAddress = validateAddress(action.shippingAddress)
      break
    }
    case 'shipment.void': {
      fields(action, ['type', 'id'])
      const shipment = find(store.shipments, action.id)
      check(shipment.status === 'Label Printed' && shipment.trackingNumber, 'Only printed labels can be voided.', 409)
      shipment.voidedTracking.push(shipment.trackingNumber)
      shipment.trackingNumber = null
      shipment.status = 'Voided'
      shipment.voidedAt = nextShippingEvent(store, shipment.orderId).timestamp
      break
    }
    case 'shipment.reprint': {
      fields(action, ['type', 'id'])
      const shipment = find(store.shipments, action.id)
      check(shipment.status === 'Voided' || shipment.status === 'Awaiting Shipment', 'Void the existing label before reprinting.', 409)
      shipment.trackingNumber = nextTracking(store.shipments)
      shipment.labelAddress = shipment.shippingAddress
      shipment.status = 'Label Printed'
      const print = nextShippingEvent(store, shipment.orderId)
      shipment.labelPrintedAt = print.timestamp
      shipment.batchId = print.batchId
      break
    }
    case 'shipstation.settings': {
      fields(action, ['type', 'importDelayMinutes'])
      check(Number.isSafeInteger(action.importDelayMinutes) && action.importDelayMinutes >= 0,
        'Enter a whole number of minutes, zero or greater.')
      store.shipsettings[0].importDelayMinutes = action.importDelayMinutes
      break
    }
    case 'sheet.cell': {
      fields(action, ['type', 'id', 'row', 'col', 'value'])
      const { row, col, value } = action
      const sheet = find(store.sheets, action.id)
      check(Number.isInteger(row) && row >= 0 && row < sheet.rows.length
        && Number.isInteger(col) && col >= 0 && col < sheet.columns.length, 'No such cell.')
      text(value, 2000, true)
      sheet.rows[row][col] = value
      break
    }
    case 'reset':
      fields(action, ['type'])
      return current.companyName ? createSummitStore() : createStore()
    default:
      throw new InputError('Unknown action.')
  }
  return store
}

// Keep field validation independent of the visitor's records, even after deleting all entries.
// Nested company state is part of /api/store, not a flat /api/data collection.
const collections = Object.entries(createStore()).filter(([, rows]) => Array.isArray(rows))
const schema = Object.fromEntries(collections.map(([name, rows]) => [
  name, new Set(rows.flatMap(row => Object.keys(row).filter(key => row[key] === null || typeof row[key] !== 'object'))),
]))

export function isCollection(name) { return Object.hasOwn(schema, name) }

export function query(store, name, params) {
  check(isCollection(name), 'Unknown collection.', 404)
  const seen = new Set()
  for (const key of params.keys()) {
    check(schema[name].has(key) && !seen.has(key), 'Expected distinct, scalar fields.')
    seen.add(key)
  }
  const filters = Array.from(params)
  return store[name].filter(row => filters.every(([key, value]) => String(row[key]) === value))
}
