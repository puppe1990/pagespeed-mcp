import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { loadAnalyses, loadAnalysis, saveAnalysis, saveReport } from '../src/store.js'
import { fakeLighthouse } from './factories.js'

async function tempDir() {
  return mkdtemp(join(tmpdir(), 'pagespeed-mcp-'))
}

test('saveAnalysis upserts the runs and loadAnalysis reads them back', async () => {
  const dir = await tempDir()
  await saveAnalysis(
    { analysisId: 'an1', url: 'https://exemplo.com/', runs: [{ runId: 'runM' }] },
    { dir },
  )

  const stored = await loadAnalysis('an1', { dir })
  assert.equal(stored.url, 'https://exemplo.com/')
  assert.deepEqual(stored.runs, [{ runId: 'runM' }])
  assert.ok(stored.savedAt)
})

test('loadAnalyses treats a corrupt file as empty', async () => {
  const dir = await tempDir()
  await writeFile(join(dir, 'analyses.json'), '{quebrado')

  assert.deepEqual(await loadAnalyses({ dir }), {})
})

test('saveReport writes the raw lighthouse json per strategy', async () => {
  const dir = await tempDir()
  const file = await saveReport(
    { analysisId: 'an1', strategy: 'mobile', lighthouse: fakeLighthouse() },
    { dir },
  )

  assert.match(file, /an1-mobile\.json$/)
  const parsed = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(parsed.lighthouseVersion, '13.7.0')
})
