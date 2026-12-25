import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const outputs = new Set(['dist', 'node_modules', 'answers.json', 'prompts.json'])
const publicFiles = new Set([
  '.gitattributes', '.gitignore', 'LICENSE', 'README.md', 'contract.ts', 'index.html',
  'package.json', 'package-lock.json', 'tsconfig.json', 'docs/accounting.md', 'docs/scenarios.md',
  'benchmark/tasks.json', 'benchmark/cli.mjs', 'web/desktop/webos/NOTICE.txt',
])
const source = /^(?:server|business|test|web)\/(?:[\w-]+\/)*[\w-]+(?:\.d|\.test)?\.(?:mjs|mts|ts|tsx|css|svg)$/

// Check untracked source too. This also works with a source archive that lacks Git metadata.
function* files(prefix = '') {
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const path = prefix + entry.name
    if (path === '.git' || outputs.has(path) || entry.name === '.DS_Store' || entry.name.endsWith('.log')) continue
    if (entry.isDirectory()) yield* files(path + '/')
    else {
      assert.ok(entry.isFile(), 'Unexpected link or special file: ' + path)
      yield path
    }
  }
}

// Only report a file and a category. Never print a potentially sensitive line in CI.
const rules = {
  'private workspace': /(?:done|cloud)[ _-]?(?:flow|detail)|\.\.\/(?:frontend|playground)\/|(?:^|\/)node_modules\/\.\./i,
  'non-public integration': /pre[-_]?(?:learned|executed)|(?:product|browser)[-_]?bridge\b|collect[-_]learning|\bgateways?\b|\/api\/playground-/i,
  'private repository': /github\.com[/:]dutifly\/(?!(?:accounting-ops-sandbox|reconciliation-templates|\.github)(?:\.git)?(?:[\s/)"'`]|$))/i,
  'local path': /(?:^|[\s"'`(=])(?:\/(?:Users|home|root|private|tmp|var|srv|opt|Volumes)\/|[a-z]:[\\/]|file:\/\/)/im,
  'private host': /\.(?:internal|corp|lan|local)(?=[:/\s"'`]|$)|\b(?:ssh|git\+ssh):\/\//i,
  'embedded credentials': /https?:\/\/[^\s/]+@|\b(?:api[_-]?key|access[_-]?token|password|secret|_authToken)["']?\s*[:=]\s*["']?[^\s"'`]{6,}|\bBearer\s+[\w.-]{10,}/i,
  'private key or token': /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:AKIA[A-Z0-9]{16}|gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|(?:sk-|npm_|xox[baprs]-)[\w-]{20,})/,
}

function inspect(text) {
  const issues = []
  for (const [name, pattern] of Object.entries(rules)) if (pattern.test(text)) issues.push(name)
  for (const address of text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []) {
    if (isIPv4(address) && address !== '127.0.0.1') issues.push('non-loopback IP')
  }
  for (const [, domain] of text.matchAll(/[\w.+-]+@([\w.-]+\.[a-z]{2,})\b/gi)) {
    if (!/(?:\.example|^example\.(?:com|org|net))$/i.test(domain)) issues.push('non-fictional email domain')
  }
  for (const [url] of text.matchAll(/https?:\/\/www\.dutifly\.com[^\s)"'`<>]*/gi)) {
    if (!/^https:\/\/www\.dutifly\.com(?:\/[a-z0-9-]+)+$/.test(url)) issues.push('non-canonical product link')
  }
  return [...new Set(issues)]
}

test('the public tree contains only reviewed source types, notices and benchmark data', () => {
  const paths = new Set(files())
  if (existsSync(join(root, '.git'))) {
    const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    for (const path of tracked.split('\0')) if (path) assert.ok(paths.has(path), 'Missing or excluded tracked file: ' + path)
  }
  const violations = []
  for (const path of paths) {
    if (!publicFiles.has(path) && !source.test(path)) {
      violations.push(path + ' (unreviewed path)')
      continue
    }
    const text = new TextDecoder('utf8', { fatal: true }).decode(readFileSync(join(root, path)))
    if (text.includes('\0')) violations.push(path + ' (unexpected binary content)')
    for (const issue of inspect(path + '\n' + text)) violations.push(path + ' (' + issue + ')')
  }
  assert.deepEqual(violations, [])
  for (const path of publicFiles) assert.ok(paths.has(path), 'Required file missing: ' + path)
})

test('dependencies come from the public npm registry', () => {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
  for (const [path, pkg] of Object.entries(lock.packages)) {
    if (!path) continue
    const url = new URL(pkg.resolved)
    assert.ok(url.origin === 'https://registry.npmjs.org' && !url.username && !url.password && !url.search, path)
  }
})

test('release guard detects private content without echoing it', () => {
  assert.ok(inspect(['', 'Users', 'person', 'file'].join('/')).includes('local path'))
  assert.ok(inspect([10, 0, 0, 1].join('.')).includes('non-loopback IP'))
  assert.ok(inspect('ghp_' + 'x'.repeat(36)).includes('private key or token'))
  assert.deepEqual(inspect('support@pineandtrail.example'), [])
})
