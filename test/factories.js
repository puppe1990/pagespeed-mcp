import { faker } from '@faker-js/faker'

faker.seed(20261214)

export const TARGET = 'https://exemplo.com/'

export function fakeLighthouse({ formFactor = 'mobile', performance = 0.95 } = {}) {
  return {
    lighthouseVersion: '13.7.0',
    fetchTime: '2026-12-14T16:35:47.199Z',
    finalUrl: TARGET,
    configSettings: { formFactor },
    categories: {
      performance: { score: performance },
      accessibility: { score: 0.95 },
      'best-practices': { score: 1 },
      seo: { score: 1 },
      'agentic-browsing': { score: 0.67 },
    },
    audits: {
      'first-contentful-paint': { displayValue: '1,1 s', numericValue: 1051 },
      'largest-contentful-paint': { displayValue: '1,1 s', numericValue: 1051 },
      'total-blocking-time': { displayValue: '40 ms', numericValue: 40 },
      'cumulative-layout-shift': { displayValue: '0', numericValue: 0 },
      'speed-index': { displayValue: '1,1 s', numericValue: 1100 },
      interactive: { displayValue: '4,1 s', numericValue: 4081 },
      diagnostics: {
        details: {
          items: [
            {
              numRequests: 18,
              totalByteWeight: 1082697,
              mainDocumentTransferSize: 27152,
            },
          ],
        },
      },
      'document-latency-insight': { details: { debugData: { serverResponseTime: 116 } } },
      'dom-size-insight': { details: { debugData: { totalElements: 619 } } },
      'render-blocking-insight': {
        id: 'render-blocking-insight',
        score: 0.5,
        scoreDisplayMode: 'numeric',
        title: 'Render-blocking requests',
        displayValue: 'Est savings of 120 ms',
        details: {
          type: 'opportunity',
          items: [{ url: '/_next/static/chunks/a.css', totalBytes: 2400, wastedMs: 150 }],
        },
      },
      'network-dependency-tree-insight': {
        id: 'network-dependency-tree-insight',
        score: 0,
        scoreDisplayMode: 'numeric',
        title: 'Network dependency tree',
        details: {
          type: 'table',
          items: [
            {
              type: 'list-section',
              value: { type: 'network-tree', longestChain: { duration: 713 } },
            },
          ],
        },
      },
      'button-name': {
        score: 0,
        scoreDisplayMode: 'binary',
        title: 'Buttons do not have an accessible name',
        details: {
          items: [
            {
              explanation: 'Fix any of the following: Element does not have inner text',
              node: {
                selector: 'div.relative > button.absolute',
                nodeLabel: 'div.relative > button.absolute',
                snippet: '<button class="absolute inset-0" type="button"></button>',
              },
            },
          ],
        },
      },
    },
  }
}

/** One batchexecute line: an array with a single wrb.fr row. */
export function rpcLine(rpcid, payload, { errorCode } = {}) {
  const row = ['wrb.fr', rpcid, payload === null ? null : JSON.stringify(payload)]
  if (errorCode) row.push(null, null, [errorCode], 'generic')
  else row.push(null, null, null, 'generic')
  return JSON.stringify([row])
}

export function responseText(line, { chunked = false } = {}) {
  const body = String(line)
  const blocks = [`)]}'`, '', String(body.length), body]
  if (chunked) blocks.push('56', '[["di",376],["af.httprm",376,"1",7]]', '29')
  blocks.push('26', '[["e",4,null,null,1]]', '')
  return blocks.join('\n')
}

export function bootstrapHtml({ sid = faker.string.numeric(19), bl = 'boq_test' } = {}) {
  return `<script>window.WIZ_global_data = {"FdrFJe":"${sid}","cfb2h":"${bl}"};</script>`
}

export function analysisRows({ analysisId = 'an1', runMobile = 'runM', runDesktop = 'runD' } = {}) {
  return [
    [TARGET, null, 1, 1, '', null, 1, null, runMobile, null, analysisId],
    [TARGET, null, 2, 1, '', null, 1, null, runDesktop, null, analysisId],
    [TARGET, null, 1, 2, null, null, 1, null, 'runM2', null, analysisId],
    [TARGET, null, 2, 2, null, null, 1, null, 'runD2', null, analysisId],
  ]
}

export function createdPayload({ analysisId = 'an1' } = {}) {
  return [
    [
      analysisId,
      TARGET,
      1,
      1,
      analysisRows({ analysisId }),
      [
        [1, TARGET],
        [2, TARGET],
      ],
      [1797266145, 481897000],
    ],
  ]
}

export function pollPayload({ analysisId = 'an1', done = false } = {}) {
  const rows = analysisRows({ analysisId })
    .slice(0, 2)
    .map((row) => {
      if (!done) return row
      const next = [...row]
      next[6] = 2
      next[9] = JSON.stringify(fakeLighthouse({ formFactor: row[2] === 2 ? 'desktop' : 'mobile' }))
      return next
    })
  return [rows]
}

export function scriptedFetch(steps) {
  const calls = []
  const queue = [...steps]
  return {
    calls,
    async fetchImpl(url, options = {}) {
      calls.push({ url: String(url), options })
      const next = queue.shift()
      if (next === undefined) throw new Error(`fetch inesperado: ${url}`)
      if (next instanceof Error) throw next
      const spec = typeof next === 'string' ? { body: next } : next
      return { ok: spec.ok ?? true, status: spec.status ?? 200, text: async () => spec.body }
    },
  }
}
