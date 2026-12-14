import assert from 'node:assert/strict'
import test from 'node:test'

import { summarizeReport } from '../src/compact.js'
import { formatAnalysis } from '../src/markdown.js'
import { fakeLighthouse } from './factories.js'

test('summarizeReport rounds categories and keeps the lab vitals', () => {
  const summary = summarizeReport(fakeLighthouse({ performance: 0.95 }))

  assert.deepEqual(summary.categories, {
    performance: 95,
    accessibility: 95,
    'best-practices': 100,
    seo: 100,
    'agentic-browsing': 67,
  })
  assert.equal(summary.metrics.lcp.value, '1,1 s')
  assert.equal(summary.metrics.tbt.value, '40 ms')
  assert.equal(summary.metrics.cls.value, '0')
  assert.equal(summary.page.requests, 18)
  assert.equal(summary.page.bytes, 1082697)
  assert.equal(summary.page.serverResponseTime, 116)
  assert.equal(summary.page.elements, 619)
  assert.deepEqual(summary.failures, ['Buttons do not have an accessible name'])
})

test('summarizeReport tolerates a report without categories or audits', () => {
  const summary = summarizeReport({})

  assert.equal(summary.categories.performance, null)
  assert.equal(summary.metrics.lcp, null)
  assert.equal(summary.page.requests, null)
  assert.deepEqual(summary.failures, [])
})

test('formatAnalysis renders one block per strategy with the deep link', () => {
  const markdown = formatAnalysis({
    url: 'https://exemplo.com/',
    analysisId: 'an1',
    generatedAt: new Date('2026-12-14T16:35:57Z'),
    results: [
      { formFactor: 1, lighthouse: fakeLighthouse({ formFactor: 'mobile' }) },
      { formFactor: 2, lighthouse: fakeLighthouse({ formFactor: 'desktop', performance: 1 }) },
    ],
  })

  assert.match(markdown, /# PageSpeed — https:\/\/exemplo\.com\//)
  assert.match(markdown, /Análise `an1`/)
  assert.match(markdown, /## Mobile/)
  assert.match(markdown, /## Desktop/)
  assert.match(markdown, /performance 95 · acessibilidade 95/)
  assert.match(markdown, /LCP 1,1 s · TBT 40 ms · CLS 0/)
  assert.match(markdown, /18 requests · 1,08 MB/)
  assert.match(markdown, /\*\*falhas\*\*: Buttons do not have an accessible name/)
  assert.match(
    markdown,
    /https:\/\/pagespeed\.web\.dev\/analysis\/https-exemplo-com\/an1\?form_factor=mobile/,
  )
})
