import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function prompts({ version, currency, moneyUnit, tasks }) {
  return {
    version, currency, moneyUnit,
    instructions: 'Use only the simulated business apps. Do not edit records. Return one JSON object keyed by task ID. Follow each answerFormat. Arrays are unordered and may contain zero or more records. Amounts are integer cents.',
    tasks: tasks.map(({ id, suite, inputs, objective, answerFormat }) => {
      if (!answerFormat) throw new Error(`Missing answer format for ${id}`)
      return { id, suite, inputs, objective, answerFormat }
    }),
  }
}

// The tasks compare sets of records with multiplicity. Two identical deposits
// must not collapse into a single payment, even when their amounts match.
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).sort().join(',') + ']'
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  return '{' + Object.keys(value).sort().map(key =>
    JSON.stringify(key) + ':' + canonical(value[key])
  ).join(',') + '}'
}

export function score({ tasks }, answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    throw new Error('Expected a JSON object keyed by task ID.')
  }
  const known = new Set(tasks.map(task => task.id))
  if (known.size !== tasks.length || !tasks.length) throw new Error('Invalid task IDs.')
  for (const id of Object.keys(answers)) {
    if (!known.has(id)) throw new Error(`Unknown task ID: ${id}`)
  }
  const results = tasks.map(({ id, groundTruth }) => {
    if (!Object.hasOwn(answers, id)) return { id, status: 'missing' }
    return { id, status: canonical(answers[id]) === canonical(groundTruth) ? 'pass' : 'fail' }
  })
  return { passed: results.filter(r => r.status === 'pass').length, total: tasks.length, results }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const [command, file, ...extra] = process.argv.slice(2)
    const manifest = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'))
    let result
    if (command === 'prompts' && !file) {
      result = prompts(manifest)
    } else if (command === 'score' && file && !extra.length) {
      result = score(manifest, JSON.parse(readFileSync(file, 'utf8')))
      if (result.passed !== result.total) process.exitCode = 1
    } else {
      throw new Error('Usage: node benchmark/cli.mjs prompts | score <answers.json>')
    }
    console.log(JSON.stringify(result, null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
