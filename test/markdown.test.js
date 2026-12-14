import assert from 'node:assert/strict'
import test from 'node:test'

import { formatAnalysis } from '../src/markdown.js'
import { fakeLighthouse } from './factories.js'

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
  assert.match(
    markdown,
    /\*\*insights\*\*: network-dependency-tree-insight · render-blocking-insight \(Est savings of 120 ms\)/,
  )
  assert.match(markdown, /\*\*falhas\*\*: Buttons do not have an accessible name/)
  assert.match(
    markdown,
    /https:\/\/pagespeed\.web\.dev\/analysis\/https-exemplo-com\/an1\?form_factor=mobile/,
  )
})

test('formatAnalysis lists failing selectors only when detalhes is true', () => {
  const input = {
    url: 'https://exemplo.com/',
    analysisId: 'an1',
    results: [{ formFactor: 1, lighthouse: fakeLighthouse() }],
  }

  assert.doesNotMatch(formatAnalysis(input), /button\.absolute/)
  assert.doesNotMatch(formatAnalysis(input), /a\.css/)

  const detailed = formatAnalysis({ ...input, detalhes: true })
  assert.match(detailed, /\*\*detalhes\*\*/)
  assert.match(detailed, /button-name/)
  assert.match(detailed, /div\.relative > button\.absolute/)
  assert.match(detailed, /_next\/static\/chunks\/a\.css/)
  assert.match(detailed, /corrente mais longa: 713 ms/)
})
