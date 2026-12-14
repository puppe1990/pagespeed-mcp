const DEFAULT_BASE_URL = 'https://pagespeed.web.dev'
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'

/** Form factor ids used by the PageSpeed UI: 1 = mobile, 2 = desktop. */
export const STRATEGIES = { 1: 'mobile', 2: 'desktop' }
export const DEFAULT_POLL_INTERVAL_MS = 3_000
export const DEFAULT_TIMEOUT_MS = 150_000

let sharedReqid = 100_000

function nextReqid() {
  sharedReqid += 1_000
  return sharedReqid
}

/** Accepts what people paste: bare host, url without scheme or full url. */
export function normalizeTargetUrl(input) {
  const raw = String(input ?? '').trim()
  if (!raw) throw new Error('url vazia: informe a página a analisar (ex.: https://exemplo.com/)')

  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    throw new Error(`url inválida: ${input} (esperado http:// ou https://)`)
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`url inválida: ${input} (esperado http:// ou https://)`)
  }
  return parsed.href
}

/** `FdrFJe` (f.sid) and `cfb2h` (bl) come from the inline WIZ_global_data on the home. */
export function extractBootstrap(html) {
  const sid = /FdrFJe":"(-?\d+)/.exec(html)?.[1]
  const bl = /cfb2h":"([^"]+)/.exec(html)?.[1]
  if (!sid || !bl) {
    throw new Error(`bootstrap do PageSpeed sem f.sid/cfb2h (recebeu ${html.length} caracteres)`)
  }
  return { sid, bl }
}

/**
 * The batchexecute body mixes length-prefixed blocks, so the payload line is found by shape
 * instead of position. Large answers (Lighthouse JSON) are a single very long line.
 */
export function parseRpcPayload(text) {
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('[')) continue

    let parsed
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      continue
    }
    if (!Array.isArray(parsed)) continue

    const row = parsed.find((entry) => Array.isArray(entry) && entry[0] === 'wrb.fr')
    if (!row) continue
    if (typeof row[2] === 'string') return JSON.parse(row[2])
    return null
  }
  return undefined
}

async function callRpc({ rpcid, args, sourcePath, rawUrl, sid, bl, baseUrl, fetchImpl, reqid }) {
  const url = new URL('/_/PagespeedUi/data/batchexecute', baseUrl)
  url.searchParams.set('rpcids', rpcid)
  url.searchParams.set('source-path', sourcePath)
  url.searchParams.set('f.sid', sid)
  url.searchParams.set('bl', bl)
  url.searchParams.set('hl', 'en-US')
  url.searchParams.set('_reqid', String(reqid ?? nextReqid()))
  url.searchParams.set('rt', 'c')

  const headers = {
    'user-agent': USER_AGENT,
    'content-type': 'application/x-www-form-urlencoded;charset=utf-8',
    'x-same-domain': '1',
    origin: baseUrl,
    referer: `${baseUrl}/`,
  }
  if (rawUrl) headers['x-rawurl'] = rawUrl

  const request = [[[rpcid, JSON.stringify(args), null, 'generic']]]
  const body = `f.req=${encodeURIComponent(JSON.stringify(request))}&`
  const response = await fetchImpl(url.href, { method: 'POST', headers, body })
  if (!response.ok) throw new Error(`PageSpeed respondeu ${response.status} no rpc ${rpcid}`)

  const payload = parseRpcPayload(await response.text())
  if (payload === undefined) throw new Error(`resposta do rpc ${rpcid} sem payload`)
  return payload
}

/** Reads f.sid/bl from the home page; every other call reuses them. */
export async function bootstrapSession({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
} = {}) {
  const response = await fetchImpl(`${baseUrl}/`, {
    headers: { 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml' },
  })
  if (!response.ok) throw new Error(`PageSpeed respondeu ${response.status} na home`)
  return extractBootstrap(await response.text())
}

/** Keeps one run per form factor (the UI's run index 1). */
export function pickRuns(rows) {
  return rows
    .filter((row) => Array.isArray(row) && row[3] === 1 && typeof row[8] === 'string')
    .map((row) => ({ formFactor: row[2], runId: row[8] }))
    .filter((run) => STRATEGIES[run.formFactor])
}

/** Creates a fresh analysis and returns its id plus the runs to poll. */
export async function createAnalysis({
  url,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  sid,
  bl,
}) {
  const target = normalizeTargetUrl(url)
  const payload = await callRpc({
    rpcid: 'nqfuif',
    args: [target, 1],
    sourcePath: '/analysis',
    rawUrl: target,
    sid,
    bl,
    baseUrl,
    fetchImpl,
  })

  const analysis = Array.isArray(payload?.[0]) ? payload[0] : null
  if (!analysis || typeof analysis[0] !== 'string') {
    throw new Error(`nqfuif não devolveu analysis id para ${target}`)
  }

  const runs = pickRuns(analysis[4] ?? [])
  if (runs.length === 0) throw new Error(`nqfuif não devolveu runs para ${target}`)
  return { analysisId: analysis[0], url: target, runs }
}

/** One row per run: status while pending, Lighthouse JSON in row[9] once done. */
export function parseRows(rows) {
  return rows.map((row) => ({
    formFactor: row[2],
    runId: row[8],
    status: row[6],
    error: Array.isArray(row[7]) ? row[7] : null,
    lighthouse: typeof row[9] === 'string' ? JSON.parse(row[9]) : null,
  }))
}

/** One LsX2he call; the rows carry the Lighthouse JSON once a run is done. */
export async function fetchRuns({
  analysisId,
  runs,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  sid,
  bl,
}) {
  const payload = await callRpc({
    rpcid: 'LsX2he',
    args: [analysisId, runs.map((run) => run.runId)],
    sourcePath: `/analysis/x/${analysisId}`,
    sid,
    bl,
    baseUrl,
    fetchImpl,
  })
  if (payload === null) throw new Error(`LsX2he devolveu erro para a análise ${analysisId}`)
  return parseRows(payload?.[0] ?? [])
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Polls until every run has a Lighthouse report; the ids travel in the timeout error. */
export async function waitForRuns({
  analysisId,
  runs,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  sid,
  bl,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  sleep = defaultSleep,
  now = Date.now,
}) {
  const wanted = new Set(runs.map((run) => run.runId))
  const deadline = now() + timeoutMs

  while (now() <= deadline) {
    const rows = await fetchRuns({ analysisId, runs, baseUrl, fetchImpl, sid, bl })
    const done = rows.filter((row) => row.lighthouse)
    if (done.length === wanted.size) return done
    await sleep(pollIntervalMs)
  }

  throw new Error(
    `análise ${analysisId} não ficou pronta em ${Math.round(timeoutMs / 1000)}s ` +
      `(runs: ${[...wanted].join(', ')})`,
  )
}

/** Bootstrap + nqfuif + poll: the whole painel de uma URL. */
export async function analyzeUrl({
  url,
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  sleep,
  now,
} = {}) {
  const session = await bootstrapSession({ baseUrl, fetchImpl })
  const created = await createAnalysis({ url, baseUrl, fetchImpl, ...session })
  const results = await waitForRuns({
    analysisId: created.analysisId,
    runs: created.runs,
    baseUrl,
    fetchImpl,
    timeoutMs,
    pollIntervalMs,
    sleep,
    now,
    ...session,
  })
  return { url: created.url, analysisId: created.analysisId, runs: created.runs, results }
}

/** Deep link rendered by the same UI that produced the capture. */
export function analysisLink({ analysisId, url, strategy }) {
  const slug = url
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+$/, '')
  const query = strategy ? `?form_factor=${strategy}` : ''
  return `${DEFAULT_BASE_URL}/analysis/${slug}/${analysisId}${query}`
}
