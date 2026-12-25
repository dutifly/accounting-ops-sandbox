import { createServer } from 'node:http'
import { readFile, access } from 'node:fs/promises'
import { businessPath, isSite } from './pages.mjs'
import { api } from './api.mjs'
import { InputError, normalizeXeroAPI } from './store.mjs'

const host = '127.0.0.1'
const port = 5197
const dist = new URL('../dist/', import.meta.url)
const pages = /^\/(?:index\.html|(?:accounting|shopify|shipstation|bank|quickbooks|gmail|sheets)\/?)?$/
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' }

async function staticFiles(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new InputError('Method not allowed.', 405)
  const file = pages.test(pathname) || isSite(pathname) ? 'index.html' : pathname.slice(1)
  if (file !== 'index.html' && !/^assets\/[\w.-]+\.(js|css|svg|png|woff2)$/.test(file)) {
    throw new InputError('Page not found.', 404)
  }
  const bytes = await readFile(new URL(file, dist)).catch(err => {
    if (err.code === 'ENOENT') throw new InputError('File not found.', 404)
    throw err
  })
  res.setHeader('Content-Type', mime[file.split('.').pop()])
  res.setHeader('Cache-Control', file === 'index.html' ? 'no-cache' : 'public, max-age=31536000, immutable')
  res.end(bytes)
}

const server = createServer(async (req, res) => {
  try {
    const name = req.headers.host
    if (name !== `${host}:${port}` && name !== `localhost:${port}`) throw new InputError('Unknown host.', 403)
    const origin = 'http://' + name
    const url = new URL(req.url, origin)
    if (url.origin !== origin) throw new InputError('Invalid request.', 400)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const route = businessPath(url.pathname)
    if ((req.method === 'GET' || req.method === 'HEAD') && route !== url.pathname && isSite(route)) {
      res.writeHead(302, { Location: route + url.search, 'Cache-Control': 'no-store' })
      return res.end()
    }
    const org = normalizeXeroAPI(url)
    if (url.pathname.startsWith('/api/')) {
      const site = req.headers['sec-fetch-site']
      if ((req.headers.origin && req.headers.origin !== origin) || (site && !['same-origin', 'none'].includes(site))) {
        throw new InputError('Use the workspace origin.', 403)
      }
      await api(req, res, url, org)
    } else if (dev) dev(req, res)
    else await staticFiles(req, res, url.pathname)
  } catch (error) {
    const input = error instanceof InputError
    if (!input) console.error(error)
    res.writeHead(input ? error.status : 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ error: input ? error.message : 'Workspace unavailable.' }))
  }
})

const dev = process.argv[2] === 'dev' && await (await import('./vite.mjs')).startDev(server)
if (!dev) await access(new URL('index.html', dist))
server.listen(port, host, () => console.log(`Accounting Ops Sandbox at http://${host}:${port}`))
