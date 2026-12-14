# pagespeed-mcp — design

Data: 14/12/2026. Evidência: captura do Network Listener da sessão
`pagespeed.web.dev/analysis/https-www-lucimeirexavieradvocacia-adv-br/oxs8icv1g3vjuslorajdv9`
(requests `5012531`, `5012575`, `5012589`; aba `1357412585`).

## Objetivo

Ter um MCP stdio que roda o PageSpeed Insights e lê análises existentes sem API key,
devolvendo um resumo legível. A UI web é a fonte: os dois RPCs observados na captura
reproduzem o fluxo do formulário e do deep link.

## Superfície observada

| Método | Rota                                               | Papel                                                       |
| ------ | -------------------------------------------------- | ----------------------------------------------------------- |
| GET    | `/`                                                | HTML com `WIZ_global_data` (`FdrFJe` = f.sid, `cfb2h` = bl) |
| POST   | `/_/PagespeedUi/data/batchexecute` `rpcids=nqfuif` | cria análise                                                |
| POST   | `/_/PagespeedUi/data/batchexecute` `rpcids=LsX2he` | poll/leitura do resultado                                   |

Headers usados pelo site: `x-same-domain: 1`, `origin`/`referer`
`https://pagespeed.web.dev`, `content-type: application/x-www-form-urlencoded`.
O `nqfuif` manda também `x-rawurl: <url alvo>`.

### Corpo do `f.req`

```
[[["nqfuif","[\"https://alvo/\",1]",null,"generic"]]]
[[["LsX2he","[\"<analysisId>\",[\"<run1>\",\"<run2>\"]]",null,"generic"]]]
```

### Respostas

- `nqfuif` → `[[analysisId, url, 1, 1, runs, [formFactors], [timestamp]]]`, com cada row
  de run `[url, null, formFactor, runIndex, "", null, status, null, runId, null, analysisId]`.
- `LsX2he` → `[[rows]]`; row terminada tem `status 6` = 2 e `row[9]` com o JSON do
  Lighthouse (string). Antes disso, `status 1` e `row[9]` nulo.
- O envelope tem blocos prefixados por tamanho (`)]}'`, tamanho, JSON, …, `di`,
  `af.httprm`, `e`). Respostas grandes têm ~2 MB numa única linha.

## Decisões

- **Sem API key/cookie**: só `f.sid`/`bl`, lidos da home a cada execução.
- **Dois runs por análise**: o site cria 6 slots (2 form factors × 3), mas só o run 1 de
  cada form factor é preenchido; o MCP pede só esses.
- **Cache local** `~/.config/pagespeed/analyses.json`: o deep link não carrega o
  resultado sem os run ids; `psi_resultado` usa o cache ou o argumento `runs`.
- **JSON cru em arquivo**: `salvar_json` grava por estratégia em `reports/`; 2 MB no
  stdio não é útil.
- **Parser por shape**: procura linha que parseia como array com row `wrb.fr`; evita o
  bug do índice fixo quando a resposta ganha o bloco `di`/`af.httprm`.

## Ferramentas

- `psi_analise({ url })` → bootstrap + `nqfuif` + poll + markdown; salva o cache.
- `psi_resultado({ analysis_id, runs?, salvar_json? })` → `LsX2he` + markdown.

## Testes

`node --test` + `@faker-js/faker`; `fetchImpl`, `sleep` e `now` injetados. Cobrem
bootstrap (f.sid negativo), parser (curto, chunked, erro, lixo), criação, poll com
timeout, resumo, markdown, store e as tools.

## Mudança no Network Listener

Para depurar o fluxo pela captura, o corpo da resposta precisa caber inteiro (≈2 MB). O
teto subiu de 150.000 para 2.500.000 caracteres (`packages/shared/src/schemas.ts`,
`apps/extension/src/lib/body-text.ts`) e o lote de envio para 4,5 MB
(`apps/extension/src/lib/buffer.ts`), ainda abaixo do `bodyLimit` de 5 MB do servidor.
O default segue 128 kB; a opção de 2.500 kB aparece no popup.
