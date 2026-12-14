# pagespeed-mcp — regras pra agentes

MCP stdio do PageSpeed Insights. Fala com `pagespeed.web.dev` pelos RPCs `nqfuif` e
`LsX2he` (sem API key). Spec `docs/superpowers/specs/2026-12-14-pagespeed-mcp-design.md`.

## Comandos

```bash
npm ci                 # se o npm estiver com omit=dev: npm ci --include=dev
npm test               # node --test + @faker-js/faker
npm run lint
npm run format:check
npm run ci             # prettier + lint + test
npm start              # stdio MCP
```

Pre-commit (husky): `npx lint-staged` (eslint --fix + prettier nos `*.js` staged) + `npm test`.
CI `.github/workflows/ci.yml`: Node 22, `format:check`, `lint`, `test`.

## Code style

- Functions: 4–20 lines. Files: alvo 200–300, teto 500.
- JS sem TypeScript. JSDoc nos exports públicos: intent + exemplo quando não é óbvio.
- Sem duplicação. Early returns. Max 2 níveis de indentação no fluxo.
- Erro inclui valor recebido e forma esperada.
- Nomes greppable. Evite `data`, `handler`, `Manager`, `util`.

## Tests

- Um comando: `npm test`. TDD com faker. Nunca chama o PageSpeed ao vivo.
- Factories em `test/factories.js` (`faker.seed(20261214)`).
- Espelho: `src/foo.js` ↔ `test/foo.test.js`.
- `fetchImpl`, `sleep` e `now` são injetáveis; o poll não dorme de verdade.
- Cada função nova ganha teste. Bugfix ganha regressão.

## Contrato com o PageSpeed

- `nqfuif` recebe `[url, 1]` e o header `x-rawurl`; devolve `analysisId` e rows com
  `runId` (um run por form factor, índice 1).
- `LsX2he` recebe `[analysisId, runIds]`; linha `status 2` + índice 9 com o JSON.
- `detalhes: true` nas tools usa `failedAudits` (auditorias binary com score 0) e
  mostra até 3 nós por auditoria: seletor, trecho e motivo.
- `insightsOf` lista auditorias `*-insight` ou `details.type=opportunity` com score < 1
  (render-blocking, network tree, legacy JS, unused…); itens usam `totalBytes`/
  `wastedMs` e `value.longestChain.duration`.
- O envelope `batchexecute` tem blocos prefixados por tamanho; parseie pela shape da
  row `wrb.fr`, nunca por posição de linha.

## Dependências

`@modelcontextprotocol/sdk`, `zod`; dev `@faker-js/faker`, eslint/prettier.
