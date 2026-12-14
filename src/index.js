#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'

import { analyzeUrl, bootstrapSession, waitForRuns } from './client.js'
import { strategySlug } from './compact.js'
import { formatAnalysis } from './markdown.js'
import { loadAnalysis, saveAnalysis, saveReport } from './store.js'

const SERVER_VERSION = '0.1.0'

function parseRunIds(value) {
  if (!value) return null
  const ids = String(value)
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  return ids.length > 0 ? ids.map((runId) => ({ runId })) : null
}

function psiAnaliseTool(deps = {}) {
  return {
    name: 'psi_analise',
    description:
      'roda o PageSpeed Insights para uma URL (mobile + desktop) e devolve notas, Core Web Vitals, tamanho da página e falhas. Aceita host sem esquema. Leva ~10–20 s.',
    schema: {
      url: z.string().describe('página a analisar (ex.: https://exemplo.com/ ou exemplo.com)'),
      detalhes: z
        .boolean()
        .optional()
        .describe('lista os elementos que falharam (seletor + trecho) em cada auditoria'),
    },
    run: async ({ url, detalhes } = {}) => {
      const analyzed = await (deps.analyzeImpl ?? analyzeUrl)({ url, ...deps.io })
      await saveAnalysis(
        {
          analysisId: analyzed.analysisId,
          url: analyzed.url,
          runs: analyzed.runs,
          fetchTime: analyzed.results[0]?.lighthouse?.fetchTime ?? null,
        },
        deps.store,
      )
      return formatAnalysis({ ...analyzed, detalhes })
    },
  }
}

function psiResultadoTool(deps = {}) {
  return {
    name: 'psi_resultado',
    description:
      'refaz a leitura de uma análise existente pelo id (oxs8icv1g3vjuslorajdv9). Usa os run ids guardados por psi_analise; se a análise veio de fora, passe runs "id1,id2". salvar_json grava o Lighthouse cru em arquivo.',
    schema: {
      analysis_id: z.string().describe('id da análise (último segmento do link do PageSpeed)'),
      runs: z
        .string()
        .optional()
        .describe('run ids separados por vírgula quando não há cache local'),
      salvar_json: z.boolean().optional().describe('grava o JSON cru do Lighthouse em arquivo'),
      detalhes: z
        .boolean()
        .optional()
        .describe('lista os elementos que falharam (seletor + trecho) em cada auditoria'),
    },
    run: async ({ analysis_id, runs, salvar_json, detalhes } = {}) => {
      if (!analysis_id) throw new Error('analysis_id é obrigatório (ex.: oxs8icv1g3vjuslorajdv9)')

      const stored = await loadAnalysis(analysis_id, deps.store)
      const chosen = parseRunIds(runs) ?? stored?.runs
      if (!chosen?.length) {
        throw new Error(
          `análise ${analysis_id} sem run ids: informe runs "id1,id2" ou rode psi_analise com a URL`,
        )
      }

      const session = await bootstrapSession({ ...deps.io })
      const results = await (deps.waitImpl ?? waitForRuns)({
        analysisId: analysis_id,
        runs: chosen,
        ...session,
        ...deps.io,
      })

      const urls = []
      if (salvar_json) {
        for (const row of results) {
          const strategy = strategySlug(row.formFactor)
          urls.push(
            await saveReport(
              { analysisId: analysis_id, strategy, lighthouse: row.lighthouse },
              deps.store,
            ),
          )
        }
      }

      const markdown = formatAnalysis({
        url: stored?.url ?? results[0]?.lighthouse?.finalUrl ?? '',
        analysisId: analysis_id,
        results,
        detalhes,
      })
      return urls.length > 0 ? `${markdown}\n- **json**: ${urls.join(' · ')}` : markdown
    },
  }
}

export function buildTools(deps = {}) {
  return [psiAnaliseTool(deps), psiResultadoTool(deps)]
}

export const TOOLS = buildTools()

function asToolResult(text) {
  return { content: [{ type: 'text', text }] }
}

function asToolError(error) {
  return { content: [{ type: 'text', text: error.message }], isError: true }
}

function registerTool(server, tool) {
  server.tool(tool.name, tool.description, tool.schema, async (args) => {
    try {
      return asToolResult(await tool.run(args))
    } catch (error) {
      return asToolError(error)
    }
  })
}

/** Stdio MCP with psi_analise and psi_resultado.
 * @example createServer({ io: { fetchImpl }, store: { dir } })
 */
export function createServer(deps = {}) {
  const server = new McpServer({ name: 'pagespeed', version: SERVER_VERSION })
  for (const tool of buildTools(deps)) registerTool(server, tool)
  return server
}

async function main() {
  const server = createServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
  console.error('PageSpeed MCP Server running on stdio')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(console.error)
}
