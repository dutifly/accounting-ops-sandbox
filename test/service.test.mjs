import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PDFDocument } from 'pdf-lib'
import { statementAccounts, statementFilenames } from '../business/statementAccounts.mjs'
import { parseStatement } from '../business/statementImport.mjs'

const root = new URL('../', import.meta.url)
const origin = 'http://127.0.0.1:5197'

async function request(path, { status = 200, cookie, action, headers } = {}) {
  const url = new URL(path, origin)
  assert.equal(url.origin, origin)
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: { ...(cookie && { cookie }), ...(action && { 'Content-Type': 'application/json' }), ...headers },
    ...(action && { method: 'POST', body: JSON.stringify(action) }),
  })
  assert.equal(response.status, status, path)
  if (status >= 400) assert.ok((await response.json()).error, path)
  return response
}

async function newSession() {
  const response = await request('/api/store')
  const cookie = response.headers.get('set-cookie')
  assert.match(cookie, /; HttpOnly; SameSite=Strict;/i)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  return { cookie: cookie.split(';')[0], store: await response.json() }
}

test('local production server', async t => {
  // Wait for our own listen event. Never send writes to an already running instance.
  const server = spawn(process.execPath, ['server/main.mjs'], {
    cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
  })
  const closed = once(server, 'close')
  t.after(async () => {
    server.kill()
    await closed
  })
  const ready = await Promise.race([
    once(server.stdout, 'data', { signal: AbortSignal.timeout(15000) }),
    closed.then(([code]) => assert.fail('Server exited before listening (code ' + code + '). Build first and check port 5197.')),
  ])
  assert.ok(ready[0].toString().includes(origin))

  await t.test('desktop, all sites, benchmark inputs and compiled entry module', async () => {
    const { tasks } = JSON.parse(await readFile(new URL('benchmark/tasks.json', root), 'utf8'))
    const pages = new Set([
      '/', '/?app=desktop', '/shopify/orders', '/bank/transactions', '/quickbooks/deposits',
      '/gmail/inbox', '/sheets/tickets', '/shipstation/labels', '/stripe/payouts', '/xero',
      '/accounting', ...tasks.flatMap(task => task.inputs),
    ])
    for (const client of ['pine', 'maple', 'westbrook', 'harbor', 'summit']) {
      for (const app of ['books', 'bank', 'mail', 'drive', 'sheets']) pages.add('/accounting/' + client + '/' + app)
    }
    const entry = await readFile(new URL('dist/index.html', root), 'utf8')
    for (const page of pages) {
      assert.match(page, /^\/(?!\/)/)
      const response = await request(page)
      assert.match(response.headers.get('content-type'), /^text\/html/)
      assert.equal(await response.text(), entry, page)
    }
    const module = entry.match(/<script[^>]+src="(\/assets\/[^"]+\.js)"/)?.[1]
    assert.ok(module, 'Vite module is missing from index.html')
    const script = await request(module)
    assert.match(script.headers.get('content-type'), /javascript/)
    assert.ok((await script.text()).length > 0)
    await request('/benchmark/tasks.json', { status: 404 })
    await request('/server/main.mjs', { status: 404 })
  })

  await t.test('one browser can correct a deposit, export it and reset without affecting another', async () => {
    const a = await newSession()
    const b = await newSession()
    assert.notEqual(a.cookie, b.cookie)
    for (const key of ['orders', 'payouts', 'returns', 'refunds', 'shipments', 'mail', 'sheets', 'deposits', 'entries']) {
      assert.ok(a.store[key].length > 0, key)
    }
    const cookie = a.cookie
    const entry = a.store.entries.find(row => row.reference === 'PO-1042')
    assert.equal(entry.amount, 824050)
    const lookup = async cookie => (await request('/api/data/entries?reference=PO-1042', { cookie })).json()
    const download = async (cookie, reference = 'PO-1042') => {
      const response = await request('/api/exports/deposits.csv?reference=' + reference, { cookie })
      assert.match(response.headers.get('content-type'), /^text\/csv/)
      assert.match(response.headers.get('content-disposition'), /attachment; filename="?deposits\.csv"?/)
      return response.text()
    }
    const header = 'id,date,reference,account,amount,memo\r\n'
    const row = [entry.id, entry.date, entry.reference, entry.account].join(',') + ','
    const baseline = header + row + '8240.50,' + entry.memo + '\r\n'
    assert.equal(await download(cookie), baseline)
    assert.equal(await download(cookie, 'PO-1045'), header)
    assert.equal((await download(cookie, 'PO-1048')).match(/,PO-1048,/g)?.length, 2)
    const correction = { ...entry, amount: 842050, memo: 'Verified, "Friday"' }
    const action = { type: 'entry.save', entry: correction }
    await request('/api/action', { action, status: 409 })
    await request('/api/action', { cookie, action, headers: { origin: 'https://other.example' }, status: 403 })
    await request('/api/action', { cookie, action: { ...action, entry: { ...entry, amount: 1.5 } }, status: 400 })
    await request('/api/exports/deposits.csv?reference=A&reference=B', { cookie, status: 400 })
    assert.deepEqual(await lookup(cookie), [entry])
    await (await request('/api/action', { cookie, action })).json()
    assert.deepEqual(await lookup(cookie), [correction])
    assert.equal(await download(cookie), header + row + '8420.50,"Verified, ""Friday"""\r\n')
    assert.equal(await download(b.cookie), baseline)
    const second = { ...entry, memo: '=1+1' }
    await (await request('/api/action', { cookie: b.cookie, action: { ...action, entry: second } })).json()
    assert.equal(await download(b.cookie), header + row + "8240.50,'=1+1\r\n")
    await (await request('/api/action', { cookie, action: { type: 'reset' } })).json()
    assert.deepEqual(await lookup(cookie), [entry])
    assert.equal(await download(cookie), baseline)
    assert.deepEqual(await lookup(b.cookie), [second])
  })

  await t.test('statement downloads are readable and verified imports balance to the cent', async () => {
    assert.ok(statementFilenames.includes('CB-01-2026-11.pdf'))
    assert.ok(statementFilenames.includes('CB-01-Nov28-30-Verified.csv'))
    for (const name of statementFilenames) {
      const file = await request('/api/bank-statements/' + name)
      if (name.endsWith('.pdf')) {
        assert.equal(file.headers.get('content-type'), 'application/pdf')
        const pdf = await PDFDocument.load(await file.arrayBuffer())
        assert.ok(pdf.getPageCount() > 0)
      } else {
        assert.match(file.headers.get('content-type'), /^text\/csv/)
        const text = await file.text()
        assert.match(text, /^\*Date,\*Amount,Payee,Description,Reference\r?\n.+/)
        if (name.endsWith('-Verified.csv')) {
          const account = statementAccounts.find(a => name.startsWith(a.id + '-'))
          const { lines } = parseStatement(account, text)
          assert.equal(lines.reduce((sum, line) => sum + line.amount, account.syncedBalance), account.closing)
        }
      }
    }
    await request('/api/bank-statements/unknown.pdf', { status: 404 })
  })
})
