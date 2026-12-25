import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runnerImport } from 'vite'

async function loadModule(path) {
  const { module } = await runnerImport('./web/accounting/' + path, { configFile: false, envFile: false })
  return module
}

const { clients, AS_OF, START } = await loadModule('types.ts')
const { generate } = await loadModule('data/index.ts')
const { render } = await loadModule('pdf/render.ts')
const { tasks } = JSON.parse(readFileSync(new URL('../benchmark/tasks.json', import.meta.url), 'utf8'))
const ledgers = new Map(clients.map(client => [client.id, generate(client)]))
const sum = (rows, field) => rows.reduce((n, row) => n + field(row), 0)
const open = item => item.total - item.paid - item.credited
const byRef = (a, b) => a.ref.localeCompare(b.ref)
const usd = cents => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

function expected(id) {
  const matches = tasks.filter(t => t.suite === 'accounting' && t.id === 'oakridge-' + id)
  assert.equal(matches.length, 1, id)
  return matches[0].groundTruth
}

// Exercise the same PDF writer as the browser. Independently parse the visible
// text, including the final page of a multi-page statement.
async function readPdf(client, file) {
  const blob = await render(client, ledgers.get(client.id).movements, file)
  assert.equal(blob.type, 'application/pdf')
  const loader = getDocument({ data: await blob.arrayBuffer(), useSystemFonts: true, isEvalSupported: false })
  try {
    const pdf = await loader.promise
    const text = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      text.push(...content.items.map(item => item.str))
    }
    const result = text.join(' ').replace(/\s+/g, ' ')
    assert.ok(result.includes(file.ref), file.name)
    assert.ok(result.includes(client.name), file.name)
    return result
  } finally {
    await loader.destroy()
  }
}

// Match signed amounts by reference within each account. Allow posting lag and
// consume each match once, so identical amounts cannot mask a duplicate.
function reconcile(books, account) {
  const name = account === 'checking' ? 'Checking' : 'Credit Card'
  const bankOnly = books.movements.filter(row => row.account === account)
  const ledgerOnly = []
  for (const entry of books.journal) {
    if (entry.lines.some(line => line.account === 'Opening Balance Equity')) continue
    for (const line of entry.lines.filter(line => line.account === name)) {
      const amount = line.debit - line.credit
      const index = bankOnly.findIndex(row => row.ref === entry.ref && row.amount === amount)
      if (index === -1) ledgerOnly.push({ memo: entry.memo, amount })
      else bankOnly.splice(index, 1)
    }
  }
  return { bankOnly, ledgerOnly }
}

test('Oakridge spans five independent September–November ledgers', () => {
  assert.deepEqual([...ledgers.keys()].sort(), ['harbor', 'maple', 'pine', 'summit', 'westbrook'])
  assert.equal(START, '2026-09-01')
  assert.equal(AS_OF, '2026-11-30')
  assert.equal(tasks.filter(t => t.suite === 'accounting').length, 9)
})

for (const client of clients) {
  const books = ledgers.get(client.id)
  test(client.name + ' | quarter close and missing documents', () => {
    const balances = new Map()
    for (const entry of books.journal) {
      assert.ok(entry.date >= START && entry.date <= AS_OF)
      assert.equal(sum(entry.lines, l => l.debit - l.credit), 0, entry.id)
      for (const { account, debit, credit } of entry.lines) {
        balances.set(account, (balances.get(account) ?? 0) + debit - credit)
      }
    }
    const ledgerCheckingCents = balances.get('Checking')
    const receivableCents = sum(books.invoices, open)
    const payableCents = sum(books.bills, open)
    assert.equal(receivableCents, balances.get('Accounts Receivable'))
    assert.equal(payableCents, -balances.get('Accounts Payable'))
    const trialBalanceCents = sum([...balances.values()], n => Math.max(n, 0))
    assert.equal(trialBalanceCents, sum([...balances.values()], n => Math.max(-n, 0)))
    // With no owner contributions or distributions, the change in book equity
    // independently checks the three monthly profit and loss reports.
    const netIncomeCents = ledgerCheckingCents + receivableCents - payableCents +
      balances.get('Credit Card') - books.opening.checking - books.opening.card

    const { bankOnly, ledgerOnly } = reconcile(books, 'checking')
    assert.equal(bankOnly.length, 1)
    assert.equal(ledgerOnly.length, 1)
    assert.deepEqual(reconcile(books, 'card'), { bankOnly: [], ledgerOnly: [] })
    const statementCheckingCents = books.files.find(f => f.account === 'checking' && f.end === AS_OF).closing
    const cardOwedCents = -books.files.find(f => f.account === 'card' && f.end === AS_OF).closing
    assert.equal(cardOwedCents, -balances.get('Credit Card'))
    const checkCents = -ledgerOnly[0].amount
    const feeCents = -bankOnly[0].amount
    assert.equal(statementCheckingCents - checkCents, ledgerCheckingCents - feeCents)
    const requests = books.sheets.find(sheet => sheet.id === 'requests')
    const receipts = books.files.filter(f => f.kind === 'receipt')
    const missingReceipts = books.movements.filter(m => m.account === 'card' && m.amount < 0)
      .filter(m => !receipts.some(f => f.ref === m.ref && f.party === m.party && f.date === m.date && f.amount === -m.amount))
      .sort(byRef).map(m => ({
        ref: m.ref, amountCents: -m.amount,
        requested: requests.rows.some(row => row[1] === m.ref && row.at(-1) === 'Requested'),
      }))
    assert.deepEqual({
      netIncomeCents, trialBalanceCents, receivableCents, payableCents,
      statementCheckingCents, ledgerCheckingCents, cardOwedCents,
      checkNumber: /Check #(\d+)/.exec(ledgerOnly[0].memo)[1],
      checkCents, feeRef: bankOnly[0].ref, feeCents, missingReceipts,
    }, expected(client.id + '-close'))
  })

  test(client.name + ' | six monthly statements and November PDF balances', async () => {
    for (const account of ['checking', 'card']) {
      const statements = books.files.filter(f => f.kind === 'statement' && f.account === account)
        .sort((a, b) => a.start.localeCompare(b.start))
      assert.deepEqual(statements.map(f => f.end), ['2026-09-30', '2026-10-31', AS_OF])
      let balance = books.opening[account]
      for (const file of statements) {
        assert.equal(file.opening, balance)
        const rows = books.movements.filter(m => m.account === account && m.date >= file.start && m.date <= file.end)
        balance += sum(rows, row => row.amount)
        assert.equal(file.closing, balance)
        if (file.end !== AS_OF) continue
        const text = await readPdf(client, file)
        const amount = usd(account === 'card' ? -balance : balance)
        assert.ok(text.includes('End of statement ' + amount), file.name)
        if (account === 'checking') assert.ok(text.includes('SVC-2026-11'))
      }
    }
  })
}

for (const [id, refs] of [['pine', ['LON-3925']], ['westbrook', ['BUC-6213', 'PRI-6215']]]) {
  test(id + ' | read invoice PDFs, reconcile revisions, forwards and booked liabilities', async () => {
    const client = clients.find(c => c.id === id)
    const books = ledgers.get(id)
    const invoices = []
    for (const ref of refs) {
      const attachments = books.mail.flatMap(m => m.attachments)
        .map(key => books.files.find(f => f.id === key)).filter(f => f.ref === ref)
      const docs = [...new Set(attachments)].sort((a, b) => a.date.localeCompare(b.date))
      const [first] = docs
      const last = docs.at(-1)
      for (const file of docs) {
        const text = await readPdf(client, file)
        assert.equal(file.amount, sum(file.lines, l => l.qty * l.rate))
        assert.ok(text.includes('Total (USD) ' + usd(file.amount)), file.name)
        if (file.version) assert.ok(text.includes('VERSION ' + file.version))
        assert.equal(text.includes('Priority processing'), file !== last)
        if (file !== last) assert.ok(text.includes('Priority processing 1 $79.00 $79.00'))
        const due = new Date(file.due).toLocaleDateString('en-US', {
          month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
        })
        assert.ok(text.includes('DUE DATE ' + due), file.name)
      }
      const bills = books.bills.filter(b => b.ref === ref && b.party === last.party)
      assert.equal(bills.length, 1)
      const [bill] = bills
      assert.equal(bill.documentId, last.id)
      assert.equal(bill.total, last.amount)
      assert.equal(bill.due, first.due)
      assert.equal(last.due, first.due)
      const postings = books.journal.filter(j => j.ref === ref).flatMap(j => j.lines)
      const outstandingCents = sum(postings.filter(l => l.account === 'Accounts Payable'), l => l.credit - l.debit)
      assert.equal(outstandingCents, open(bill))
      invoices.push({
        ref, attachmentCount: attachments.length, distinctPdfCount: docs.length,
        firstTotalCents: first.amount, removedRushFeeCents: first.amount - last.amount,
        acceptedFile: last.name, due: last.due, bookedCents: bill.total, outstandingCents,
      })
    }
    assert.deepEqual({ invoices }, expected(id + '-bills'))
  })
}

for (const id of ['pine', 'summit']) {
  test(id + ' | overdue balances from original documents, posted cash, credits and correspondence', () => {
    const books = ledgers.get(id)
    const invoices = books.invoices.filter(i => i.due < AS_OF && open(i) > 0).sort(byRef).map(i => {
      const ref = i.ref
      const originalCents = books.files.find(f => f.id === i.documentId).amount
      const lines = books.journal.filter(j => j.ref === ref).flatMap(j => j.lines)
      const paidCents = sum(lines.filter(l => l.account === 'Checking'), l => l.debit)
      const creditCents = sum(lines.filter(l => l.account === 'Sales Returns'), l => l.debit)
      const openCents = originalCents - paidCents - creditCents
      assert.deepEqual([originalCents, paidCents, creditCents, openCents], [i.total, i.paid, i.credited, open(i)])
      const replies = books.mail.filter(m => m.folder === 'Inbox' && m.subject.includes(ref))
      const status = paidCents ? 'partial' : creditCents ? 'credited'
        : replies.some(m => m.body.includes('disputing')) ? 'disputed'
        : replies.some(m => m.body.includes('Can we send the payment')) ? 'proposed' : 'other'
      return { ref, originalCents, paidCents, creditCents, openCents, status }
    })
    assert.deepEqual({ invoices }, expected(id + '-overdue'))
  })
}
