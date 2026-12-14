import { CATEGORY_LABELS, strategyLabel, summarizeReport } from './compact.js'
import { analysisLink } from './client.js'

const number = new Intl.NumberFormat('pt-BR')

function formatBytes(bytes) {
  if (typeof bytes !== 'number') return null
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(2).replace('.', ',')} MB`
  return `${number.format(Math.round(bytes / 1_000))} kB`
}

function formatCategories(categories) {
  return Object.entries(categories)
    .filter(([, score]) => score !== null)
    .map(([id, score]) => `${CATEGORY_LABELS[id] ?? id} ${score}`)
    .join(' · ')
}

function formatMetrics(metrics) {
  return Object.values(metrics)
    .filter(Boolean)
    .map((metric) => `${metric.label} ${metric.value ?? '—'}`)
    .join(' · ')
}

function formatPage(page) {
  const parts = []
  if (page.requests !== null) parts.push(`${number.format(page.requests)} requests`)
  const bytes = formatBytes(page.bytes)
  if (bytes) parts.push(bytes)
  if (page.serverResponseTime !== null) parts.push(`servidor ${page.serverResponseTime} ms`)
  if (page.elements !== null) parts.push(`${number.format(page.elements)} elementos`)
  return parts.join(' · ')
}

function strategyId(formFactor) {
  return formFactor === 2 ? 'desktop' : 'mobile'
}

function formatStrategy(row, analysisId) {
  const summary = summarizeReport(row.lighthouse)
  const lines = [`## ${strategyLabel(row.formFactor)}`, '']

  const categories = formatCategories(summary.categories)
  if (categories) lines.push(`- **notas**: ${categories}`)

  const metrics = formatMetrics(summary.metrics)
  if (metrics) lines.push(`- **vitals**: ${metrics}`)

  const page = formatPage(summary.page)
  if (page) lines.push(`- **página**: ${page}`)

  if (summary.failures.length > 0) lines.push(`- **falhas**: ${summary.failures.join(' · ')}`)

  const link = analysisLink({
    analysisId,
    url: summary.finalUrl ?? '',
    strategy: strategyId(row.formFactor),
  })
  lines.push(`- ${link}`)
  return lines.join('\n')
}

/** Markdown do painel: um bloco por estratégia, com o link do relatório original. */
export function formatAnalysis({ url, analysisId, results, generatedAt = new Date() }) {
  const header = [
    `# PageSpeed — ${url}`,
    '',
    `Análise \`${analysisId}\` · ${generatedAt.toISOString()}`,
  ]
  const sections = results.map((row) => formatStrategy(row, analysisId))
  return [...header, '', sections.join('\n\n'), ''].join('\n')
}
