import { depositReport } from './csv.mjs'
import { forms } from '../business/w9Forms.mjs'
import { statementFile, serveStatement } from './statementFiles.mjs'
import { randomUUID } from 'node:crypto'
import { createStore } from '../business/index.mjs'
import { createSummitStore } from '../business/receiptSweep.mjs'
import { applyAction, InputError, query, storeView, checkXeroOrganization } from './store.mjs'

const ttl = 2 * 60 * 60
const sessions = new Map()
const sessionLimit = 100

function collectExpired() {
  const now = Date.now()
  for (const [key, session] of sessions) if (session.until <= now) sessions.delete(key)
}
setInterval(collectExpired, 60_000).unref()

function openSession(req, res) {
  let id = req.headers.cookie?.match(/(?:^|;\s*)pine_trail=([a-f0-9-]+)(?:;|$)/)?.[1]
  let session = sessions.get(id)
  if (!session || Date.now() >= session.until) {
    // An edit from an expired tab must never silently overwrite a fresh sample.
    if (req.method === 'POST') throw new InputError('Session expired. Refresh data to start again.', 409)
    if (sessions.size >= sessionLimit) collectExpired()
    if (sessions.size >= sessionLimit) throw new InputError('All workspace sessions are in use.', 503)
    id = randomUUID()
    session = { store: createStore(), summitStore: createSummitStore() }
    sessions.set(id, session)
  }
  session.until = Date.now() + ttl * 1000
  res.setHeader('Set-Cookie', `pine_trail=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ttl}`)
  return session
}

export async function readAction(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new InputError('Expected a JSON action.', 415)
  }
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 96 * 1024) throw new InputError('Action is too large.', 413)
  }
  try { return JSON.parse(body) }
  catch { throw new InputError('Invalid JSON.') }
}

export function resolveStoreClient(req, url) {
  const queryClient = url.searchParams.get('client')
  if (queryClient !== null) {
    if (queryClient !== 'summit') throw new InputError('Unknown client workspace.', 400)
    return 'summit'
  }
  const referer = req.headers.referer
  if (referer && URL.canParse(referer)) {
    const refClient = new URL(referer).searchParams.get('client')
    if (refClient === 'summit') return 'summit'
  }
  return null
}

function hasUnexpectedNonClientQuery(url) {
  for (const key of url.searchParams.keys()) {
    if (key !== 'client') return true
  }
  return false
}

export async function api(req, res, url, org) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  const { pathname, searchParams } = url
  checkXeroOrganization(req, org)
  const file = statementFile(pathname)
  if (file && !url.search) return serveStatement(req, res, file)
  const form = forms.find(item => pathname === '/api/documents/' + item.filename)
  if (form && !url.search) {
    if (req.method !== 'GET') throw new InputError('Read-only document.', 405)
    const { renderW9 } = await import('../web/finance/w9.mjs')
    const pdf = await renderW9(form.filename)
    res.setHeader('Content-Type', pdf.type)
    res.setHeader('Content-Disposition', `inline; filename="${form.filename}"`)
    return res.end(Buffer.from(await pdf.arrayBuffer()))
  }
  if (pathname === '/api/exports/deposits.csv' && !org) {
    if (req.method !== 'GET') throw new InputError('Read-only report.', 405)
    const reference = searchParams.get('reference')
    if (searchParams.size > (reference === null ? 0 : 1) || reference === '' || reference?.length > 100) {
      throw new InputError('Use one optional deposit reference.')
    }
    const { store } = openSession(req, res)
    const rows = query(store, 'entries', searchParams)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="deposits.csv"')
    return res.end(depositReport(rows))
  }
  const collection = pathname.match(/^\/api\/data\/([a-z]+|purchaseOrders|qboStatementImports|stripeBank|stripePayouts|unassignedDisbursements|cardCharges|cardAudits)$/)?.[1]
  const write = pathname === '/api/action' || (pathname === '/api/store' && req.method === 'POST')
  if (!write && !collection && pathname !== '/api/store') throw new InputError('Unknown API route.', 404)
  if (req.method !== (write ? 'POST' : 'GET')) throw new InputError('Method not allowed.', 405)
  if (!collection && hasUnexpectedNonClientQuery(url)) throw new InputError('Unexpected query parameters.')
  const client = org ? null : resolveStoreClient(req, url)
  const action = write ? await readAction(req) : null
  // One synchronous read-modify-write after receiving the entire request, including across tabs.
  const session = openSession(req, res)
  const key = client === 'summit' ? 'summitStore' : 'store'
  if (write) session[key] = applyAction(session[key], action, org)
  const filterParams = collection ? new URLSearchParams(searchParams) : null
  filterParams?.delete('client')
  res.end(JSON.stringify(collection ? query(session[key], collection, filterParams) : storeView(session[key], org)))
}
