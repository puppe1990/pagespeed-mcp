import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MAX_ENTRIES = 100

/** Local cache of analysis id -> run ids; the PageSpeed deep link alone has no run ids. */
export function stateDir(env = process.env) {
  return env.PAGESPEED_STATE_DIR || join(homedir(), '.config', 'pagespeed')
}

export async function loadAnalyses({ dir = stateDir() } = {}) {
  try {
    const parsed = JSON.parse(await readFile(join(dir, 'analyses.json'), 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export async function loadAnalysis(analysisId, options = {}) {
  const analyses = await loadAnalyses(options)
  return analyses[analysisId] ?? null
}

function prune(analyses) {
  const entries = Object.entries(analyses).sort(
    (left, right) => Date.parse(right[1].savedAt ?? 0) - Date.parse(left[1].savedAt ?? 0),
  )
  return Object.fromEntries(entries.slice(0, MAX_ENTRIES))
}

export async function saveAnalysis(entry, { dir = stateDir() } = {}) {
  if (!entry?.analysisId) throw new Error('saveAnalysis sem analysisId')

  const analyses = await loadAnalyses({ dir })
  analyses[entry.analysisId] = { ...entry, savedAt: new Date().toISOString() }
  const pruned = prune(analyses)

  await mkdir(dir, { recursive: true })
  const file = join(dir, 'analyses.json')
  await writeFile(`${file}.tmp`, JSON.stringify(pruned, null, 2))
  await rename(`${file}.tmp`, file)
  return pruned[entry.analysisId]
}

/** Writes the raw Lighthouse JSON per strategy so a 2 MB answer never goes through stdio. */
export async function saveReport({ analysisId, strategy, lighthouse }, { dir = stateDir() } = {}) {
  const reportsDir = join(dir, 'reports')
  await mkdir(reportsDir, { recursive: true })
  const file = join(reportsDir, `${analysisId}-${strategy}.json`)
  await writeFile(file, JSON.stringify(lighthouse, null, 2))
  return file
}
