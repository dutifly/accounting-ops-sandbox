import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { prompts, score } from '../benchmark/cli.mjs'

const sample = {
  tasks: [{
    id: 'sample', answerFormat: { entries: ['integer'] },
    groundTruth: { entries: [1, 1, 2], verified: true }, privateNotes: 'withhold',
  }],
}

test('prompt export projects only public fields', () => {
  const [task] = prompts(sample).tasks
  assert.equal('groundTruth' in task, false)
  assert.equal('privateNotes' in task, false)
  assert.deepEqual(task.answerFormat, sample.tasks[0].answerFormat)
})

test('scores are order independent but require exact amounts, types and multiplicities', () => {
  const check = entries => score(sample, { sample: { verified: true, entries } }).passed
  assert.equal(check([2, 1, 1]), 1)
  assert.equal(check([1, 2]), 0)
  assert.equal(check([1, 1, 3]), 0)
  assert.equal(check([1, '1', 2]), 0)
  assert.equal(score(sample, {}).results[0].status, 'missing')
  assert.throws(() => score(sample, { typo: {} }), /Unknown task ID/)
})

test('every published task has a prompt and a scorable reference answer', () => {
  const manifest = JSON.parse(readFileSync(new URL('../benchmark/tasks.json', import.meta.url), 'utf8'))
  const exported = prompts(manifest)
  const reference = Object.fromEntries(manifest.tasks.map(task => [task.id, task.groundTruth]))
  for (const task of exported.tasks) {
    assert.ok(task.id && task.suite && task.objective && task.inputs.length && task.answerFormat)
    assert.ok(reference[task.id])
    assert.equal('groundTruth' in task, false)
  }
  assert.equal(score(manifest, reference).passed, exported.tasks.length)
})
