# pagespeed-mcp

MCP stdio do PageSpeed Insights. Fala com a mesma UI web que gera o link
`pagespeed.web.dev/analysis/...` — sem API key e sem cookie — e devolve o painel
(notas, Core Web Vitals de laboratório, tamanho da página e falhas) em markdown.

## Por que não a API oficial

A API v5 (`pagespeedonline.googleapis.com`) exige chave e cobra quota. O MCP usa os dois
RPCs públicos do próprio site, os mesmos que a captura do Network Listener registrou:

| RPC      | Papel                                                                          |
| -------- | ------------------------------------------------------------------------------ |
| `nqfuif` | cria a análise para a URL (header `x-rawurl`) e devolve `analysisId` + run ids |
| `LsX2he` | poll/leitura: as linhas trazem o JSON do Lighthouse quando o run termina       |

O bootstrap (`f.sid` e `bl`) sai do HTML da home. O formato do `batchexecute` mistura
blocos prefixados por tamanho, então o parser procura a linha que contém a row `wrb.fr`
em vez de confiar na posição.

## Ferramentas

### `psi_analise`

Roda o PageSpeed para uma URL (mobile **e** desktop) e devolve o painel. Leva ~10–20 s.

```json
{ "url": "www.lucimeirexavieradvocacia.adv.br", "detalhes": true }
```

O `analysisId` e os run ids ficam guardados em `~/.config/pagespeed/analyses.json`
para o `psi_resultado` reaproveitar. O painel sempre traz a linha **insights**
(render-blocking, network tree, legacy JS, unused CSS/JS…) com o valor estimado; o
`network-dependency-tree-insight` mostra a corrente mais longa. Com `detalhes: true`
cada falha binária lista até 3 elementos (seletor, trecho e motivo) e cada insight
lista URLs/tamanhos — é o que se usa para corrigir uma página.

### `psi_resultado`

Relê uma análise existente pelo id (último segmento do link do PageSpeed). Usa os run
ids do cache; para análise de fora, passe `runs`:

```json
{
  "analysis_id": "oxs8icv1g3vjuslorajdv9",
  "runs": "nmxprzduwu,4lyv9wm6be",
  "detalhes": true
}
```

`salvar_json: true` grava o Lighthouse cru por estratégia em
`~/.config/pagespeed/reports/<id>-<mobile|desktop>.json` (o JSON tem ~2 MB; não passa
pelo stdio).

## Comandos

```bash
npm install        # usa --include=dev se o npm tiver omit=dev
npm test           # node --test + @faker-js/faker (sem rede)
npm run lint
npm run format:check
npm run ci         # prettier + lint + test
npm start          # stdio MCP
```

## Registro

Command Code (escopo `user`, vale em qualquer projeto):

```bash
cmd mcp add --scope user pagespeed -- \
  node /Users/matheuspuppe/Desktop/Projetos/ferramentas/pagespeed-mcp/src/index.js
cmd mcp list
```

Equivalente por JSON (`cmd mcp add-json pagespeed '{...}'`) ou em qualquer cliente MCP
stdio:

```json
{
  "mcpServers": {
    "pagespeed": {
      "type": "stdio",
      "command": "node",
      "args": ["/Users/matheuspuppe/Desktop/Projetos/ferramentas/pagespeed-mcp/src/index.js"]
    }
  }
}
```

Sem variáveis obrigatórias. `PAGESPEED_STATE_DIR` troca a pasta do cache
(padrão `~/.config/pagespeed`).

## Limites

- O PageSpeed roda Lighthouse **de verdade** a cada `psi_analise`; use com parcimônia.
- O deep link sozinho não carrega o resultado: o `LsX2he` exige os run ids, por isso o
  cache local (ou o argumento `runs`).
- Para guardar o JSON inteiro do PSI na captura do Network Listener, suba o limite de
  corpo no popup da extensão (agora até **2.500 kB**; o default de 128 kB corta).

Spec: `docs/superpowers/specs/2026-12-14-pagespeed-mcp-design.md`.
