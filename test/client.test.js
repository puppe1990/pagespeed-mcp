import assert from 'node:assert/strict'
import test from 'node:test'

import {
  analyzeUrl,
  extractBootstrap,
  normalizeTargetUrl,
  parseRpcPayload,
  waitForRuns,
} from '../src/client.js'
import {
  TARGET,
  analysisRows,
  bootstrapHtml,
  createdPayload,
  pollPayload,
  responseText,
  rpcLine,
  scriptedFetch,
} from './factories.js'

const BASE = 'https://pagespeed.test'

function decodeReq(call) {
  const form = new URLSearchParams(call.options.body)
  return JSON.parse(form.get('f.req'))
}

test('normalizeTargetUrl fills the scheme and keeps the trailing slash', () => {
  assert.equal(normalizeTargetUrl('exemplo.com'), 'https://exemplo.com/')
  assert.equal(normalizeTargetUrl(' https://exemplo.com/a?b=1 '), 'https://exemplo.com/a?b=1')
})

test('normalizeTargetUrl rejects empty and non-http urls with the received value', () => {
  assert.throws(() => normalizeTargetUrl(''), /url vazia/)
  assert.throws(() => normalizeTargetUrl('ftp://exemplo.com'), /url inválida: ftp:\/\/exemplo.com/)
  assert.throws(() => normalizeTargetUrl('::::'), /url inválida: ::::/)
})

test('extractBootstrap reads a negative f.sid and the bl build', () => {
  assert.deepEqual(extractBootstrap(bootstrapHtml({ sid: '-2808863230863494307' })), {
    sid: '-2808863230863494307',
    bl: 'boq_test',
  })
})

test('extractBootstrap explains what was received when the page lacks the keys', () => {
  assert.throws(
    () => extractBootstrap('<html></html>'),
    /sem f\.sid\/cfb2h \(recebeu 13 caracteres\)/,
  )
})

test('parseRpcPayload finds the payload line in short and chunked answers', () => {
  const payload = [[[{ id: 1 }]]]
  assert.deepEqual(parseRpcPayload(responseText(rpcLine('LsX2he', payload))), payload)
  assert.deepEqual(
    parseRpcPayload(responseText(rpcLine('LsX2he', payload), { chunked: true })),
    payload,
  )
})

test('parseRpcPayload returns null for an RPC error row and undefined for garbage', () => {
  assert.equal(parseRpcPayload(responseText(rpcLine('LsX2he', null, { errorCode: 3 }))), null)
  assert.equal(parseRpcPayload('sem linhas aqui'), undefined)
})

test('analyzeUrl bootstraps, creates the analysis and polls until both runs are done', async () => {
  const { fetchImpl, calls } = scriptedFetch([
    bootstrapHtml(),
    responseText(rpcLine('nqfuif', createdPayload())),
    responseText(rpcLine('LsX2he', pollPayload({ done: false }))),
    responseText(rpcLine('LsX2he', pollPayload({ done: true }))),
  ])

  const analyzed = await analyzeUrl({
    url: TARGET,
    baseUrl: BASE,
    fetchImpl,
    pollIntervalMs: 1,
    sleep: async () => {},
  })

  assert.equal(analyzed.analysisId, 'an1')
  assert.deepEqual(
    analyzed.runs.map((run) => run.runId),
    ['runM', 'runD'],
  )
  assert.deepEqual(
    analyzed.results.map((row) => row.formFactor),
    [1, 2],
  )
  assert.equal(analyzed.results[0].lighthouse.configSettings.formFactor, 'mobile')

  assert.equal(calls.length, 4)
  assert.equal(calls[0].url, `${BASE}/`)
  const create = calls[1]
  assert.match(create.url, /rpcids=nqfuif/)
  assert.equal(create.options.headers['x-rawurl'], TARGET)
  assert.deepEqual(decodeReq(create), [[['nqfuif', JSON.stringify([TARGET, 1]), null, 'generic']]])

  const poll = calls[2]
  assert.match(poll.url, /rpcids=LsX2he/)
  assert.deepEqual(decodeReq(poll), [
    [['LsX2he', JSON.stringify(['an1', ['runM', 'runD']]), null, 'generic']],
  ])
})

test('waitForRuns fails with the analysis id and run ids when the deadline passes', async () => {
  let clock = 0
  const { fetchImpl, calls } = scriptedFetch([
    responseText(rpcLine('LsX2he', pollPayload({ done: false }))),
    responseText(rpcLine('LsX2he', pollPayload({ done: false }))),
    responseText(rpcLine('LsX2he', pollPayload({ done: false }))),
  ])

  await assert.rejects(
    waitForRuns({
      analysisId: 'an1',
      runs: analysisRows()
        .slice(0, 2)
        .map((row) => ({ runId: row[8] })),
      baseUrl: BASE,
      fetchImpl,
      timeoutMs: 10,
      pollIntervalMs: 5,
      now: () => clock,
      sleep: async () => {
        clock += 5
      },
    }),
    /análise an1 não ficou pronta em 0s \(runs: runM, runD\)/,
  )
  assert.equal(calls.length, 3)
})
