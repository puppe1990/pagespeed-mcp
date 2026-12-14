const CATEGORY_IDS = ['performance', 'accessibility', 'best-practices', 'seo', 'agentic-browsing']

export const CATEGORY_LABELS = {
  performance: 'performance',
  accessibility: 'acessibilidade',
  'best-practices': 'boas práticas',
  seo: 'SEO',
  'agentic-browsing': 'agentic',
}

const METRIC_AUDITS = [
  ['first-contentful-paint', 'fcp'],
  ['largest-contentful-paint', 'lcp'],
  ['total-blocking-time', 'tbt'],
  ['cumulative-layout-shift', 'cls'],
  ['speed-index', 'si'],
  ['interactive', 'tti'],
]

const METRIC_LABELS = {
  fcp: 'FCP',
  lcp: 'LCP',
  tbt: 'TBT',
  cls: 'CLS',
  si: 'SI',
  tti: 'TTI',
}

function scoreOf(lighthouse, categoryId) {
  const score = lighthouse?.categories?.[categoryId]?.score
  return typeof score === 'number' ? Math.round(score * 100) : null
}

function metricOf(lighthouse, auditId) {
  const audit = lighthouse?.audits?.[auditId]
  if (!audit) return null
  return {
    value: audit.displayValue ?? null,
    numeric: typeof audit.numericValue === 'number' ? audit.numericValue : null,
  }
}

function failuresOf(lighthouse) {
  return Object.values(lighthouse?.audits ?? {})
    .filter((audit) => audit?.score === 0 && audit?.scoreDisplayMode === 'binary')
    .map((audit) => audit.title)
    .slice(0, 6)
}

function nodeDetails(item) {
  const node = item?.node ?? {}
  const reason = String(item?.explanation ?? node.explanation ?? '').split('\n')[0]
  return {
    selector: node.selector ?? null,
    label: node.nodeLabel ?? null,
    snippet: node.snippet ?? null,
    reason: reason.length > 0 ? reason : null,
  }
}

/**
 * Failing elements of the binary audits (button-name, color-contrast, target-size...):
 * the selector and snippet are what a fix needs, and the raw report buried them.
 */
export function failedAudits(lighthouse, { maxAudits = 6, maxNodes = 3 } = {}) {
  return Object.entries(lighthouse?.audits ?? {})
    .filter(([, audit]) => audit?.score === 0 && audit?.scoreDisplayMode === 'binary')
    .slice(0, maxAudits)
    .map(([id, audit]) => ({
      id,
      title: audit.title,
      nodes: (audit.details?.items ?? [])
        .slice(0, maxNodes)
        .map(nodeDetails)
        .filter((node) => node.selector || node.label),
    }))
}

/**
 * Turns the Lighthouse JSON into the handful of numbers the painel shows: notas por
 * categoria, Core Web Vitals de laboratório, tamanho da página e falhas binárias.
 */
export function summarizeReport(lighthouse) {
  const categories = {}
  for (const id of CATEGORY_IDS) categories[id] = scoreOf(lighthouse, id)

  const metrics = {}
  for (const [auditId, key] of METRIC_AUDITS) {
    const metric = metricOf(lighthouse, auditId)
    metrics[key] = metric ? { label: METRIC_LABELS[key], ...metric } : null
  }

  const diagnostics = lighthouse?.audits?.diagnostics?.details?.items?.[0] ?? {}
  const documentLatency = lighthouse?.audits?.['document-latency-insight']?.details?.debugData
  const domSize = lighthouse?.audits?.['dom-size-insight']?.details?.debugData

  return {
    formFactor: lighthouse?.configSettings?.formFactor ?? null,
    lighthouseVersion: lighthouse?.lighthouseVersion ?? null,
    fetchTime: lighthouse?.fetchTime ?? null,
    finalUrl: lighthouse?.finalUrl ?? lighthouse?.requestedUrl ?? null,
    categories,
    metrics,
    page: {
      requests: diagnostics.numRequests ?? null,
      bytes: diagnostics.totalByteWeight ?? null,
      serverResponseTime: documentLatency?.serverResponseTime ?? null,
      elements: domSize?.totalElements ?? null,
    },
    failures: failuresOf(lighthouse),
  }
}

export function strategyLabel(formFactor) {
  if (formFactor === 1) return 'Mobile'
  if (formFactor === 2) return 'Desktop'
  return `Form factor ${formFactor}`
}
