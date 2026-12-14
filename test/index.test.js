import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { buildTools } from '../src/index.js'
import { loadAnalysis } from '../src/store.js'
import { fakeLighthouse } from './factories.js'

async function tempDir() {
  return mkdtemp(join(tmpdir(), 'pagespeed-mcp-'))
}

function fakeAnalyzed() {
  return {
    url: 'https://exemplo.com/',
    analysisId: 'an1',
    runs: [
      { formFactor: 1, runId: 'runM' },
      { formFactor: 2, runId: 'runD' },
    ],
    results: [
      { formFactor: 1, runId: 'runM', lighthouse: fakeLighthouse() },
      { formFactor: 2, runId: 'runD', lighthouse: fakeLighthouse({ formFactor: 'desktop' }) },
    ],
  }
}

test('buildTools exposes psi_analise and psi_resultado', () => {
  assert.deepEqual(
    buildTools().map((tool) => tool.name),
    ['psi_analise', 'psi_resultado'],
  )
})

test('psi_analise formats the panel and caches the run ids', async () => {
  const dir = await tempDir()
  const [analise] = buildTools({ analyzeImpl: async () => fakeAnalyzed(), store: { dir } })

  const markdown = await analise.run({ url: 'exemplo.com' })

  assert.match(markdown, /## Mobile/)
  assert.match(markdown, /## Desktop/)
  const stored = await loadAnalysis('an1', { dir })
  assert.deepEqual(
    stored.runs.map((run) => run.runId),
    ['runM', 'runD'],
  )
})

test('psi_analise passes detalhes through to the markdown', async () => {
  const dir = await tempDir()
  const [analise] = buildTools({ analyzeImpl: async () => fakeAnalyzed(), store: { dir } })

  const markdown = await analise.run({ url: 'exemplo.com', detalhes: true })

  assert.match(markdown, /\*\*detalhes\*\*/)
  assert.match(markdown, /div\.relative > button\.absolute/)
})

test('psi_resultado without cached runs tells how to pass them', async () => {
  const dir = await tempDir()
  const tools = buildTools({ store: { dir } })
  const resultado = tools.find((tool) => tool.name === 'psi_resultado')

  await assert.rejects(
    resultado.run({ analysis_id: 'oxs8icv1g3vjuslorajdv9' }),
    /sem run ids: informe runs "id1,id2" ou rode psi_analise com a URL/,
  )
})
