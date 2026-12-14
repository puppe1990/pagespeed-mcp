import assert from 'node:assert/strict'
import test from 'node:test'

import { summarizeReport, failedAudits, strategySlug } from '../src/compact.js'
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
  assert.deepEqual(
    summary.insights.map((insight) => insight.id),
    ['network-dependency-tree-insight', 'render-blocking-insight'],
  )
  assert.equal(summary.insights[1].value, 'Est savings of 120 ms')
  assert.deepEqual(summary.insights[1].items, [
    {
      url: '/_next/static/chunks/a.css',
      transferSize: 2400,
      duration: 150,
      wastedBytes: null,
    },
  ])
})

test('summarizeReport tolerates a report without categories or audits', () => {
  const summary = summarizeReport({})

  assert.equal(summary.categories.performance, null)
  assert.equal(summary.metrics.lcp, null)
  assert.equal(summary.page.requests, null)
  assert.deepEqual(summary.failures, [])
  assert.deepEqual(summary.insights, [])
})

test('failedAudits returns the selector and snippet that a fix needs', () => {
  const audits = failedAudits(fakeLighthouse())

  assert.equal(audits.length, 1)
  assert.equal(audits[0].id, 'button-name')
  assert.deepEqual(audits[0].nodes, [
    {
      selector: 'div.relative > button.absolute',
      label: 'div.relative > button.absolute',
      snippet: '<button class="absolute inset-0" type="button"></button>',
      reason: 'Fix any of the following: Element does not have inner text',
    },
  ])
})

test('strategySlug maps form factors to deep-link slugs', () => {
  assert.equal(strategySlug(1), 'mobile')
  assert.equal(strategySlug(2), 'desktop')
})
