import { CATEGORY_LABELS, failedAudits, strategyLabel, summarizeReport } from './compact.js'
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

function formatInsightLabel(insight) {
  return insight.value ? `${insight.id} (${insight.value})` : insight.id
}

function formatInsightItem(item) {
  if (item.url) {
    const size = formatBytes(item.transferSize)
    const duration = item.duration !== null ? `${item.duration} ms` : null
    return `    - \`${item.url}\`${size ? ` · ${size}` : ''}${duration ? ` · ${duration}` : ''}`
  }
  return `    - ${item.summary}`
}

function formatInsights(summary, detalhes) {
  if (summary.insights.length === 0) return []

  const lines = [`- **insights**: ${summary.insights.map(formatInsightLabel).join(' · ')}`]
  if (!detalhes) return lines

  for (const insight of summary.insights) {
    if (insight.items.length === 0) continue
    lines.push(`  - ${insight.id}`)
    for (const item of insight.items) lines.push(formatInsightItem(item))
  }
  return lines
}

function formatNode(node) {
  const parts = []
  if (node.selector) parts.push(`\`${node.selector}\``)
  if (node.snippet) parts.push(`\`${node.snippet.slice(0, 110).replaceAll('`', "'")}…\``)
  if (node.reason) parts.push(node.reason)
  return `    - ${parts.join(' · ')}`
}

function formatDetails(row) {
  const audits = failedAudits(row.lighthouse)
  if (audits.length === 0) return []

  const lines = ['- **detalhes**:']
  for (const audit of audits) {
    lines.push(`  - ${audit.id}`)
    for (const node of audit.nodes) lines.push(formatNode(node))
  }
  return lines
}

function formatStrategy(row, analysisId, detalhes) {
  const summary = summarizeReport(row.lighthouse)
  const lines = [`## ${strategyLabel(row.formFactor)}`, '']

  const categories = formatCategories(summary.categories)
  if (categories) lines.push(`- **notas**: ${categories}`)

  const metrics = formatMetrics(summary.metrics)
  if (metrics) lines.push(`- **vitals**: ${metrics}`)

  const page = formatPage(summary.page)
  if (page) lines.push(`- **página**: ${page}`)

  lines.push(...formatInsights(summary, detalhes))

  if (summary.failures.length > 0) lines.push(`- **falhas**: ${summary.failures.join(' · ')}`)
  if (detalhes) lines.push(...formatDetails(row))

  const link = analysisLink({
    analysisId,
    url: summary.finalUrl ?? '',
    strategy: strategyId(row.formFactor),
  })
  lines.push(`- ${link}`)
  return lines.join('\n')
}

/** Markdown do painel: um bloco por estratégia, com o link do relatório original. */
export function formatAnalysis({
  url,
  analysisId,
  results,
  generatedAt = new Date(),
  detalhes = false,
}) {
  const header = [
    `# PageSpeed — ${url}`,
    '',
    `Análise \`${analysisId}\` · ${generatedAt.toISOString()}`,
  ]
  const sections = results.map((row) => formatStrategy(row, analysisId, detalhes))
  return [...header, '', sections.join('\n\n'), ''].join('\n')
}
