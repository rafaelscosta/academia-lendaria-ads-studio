# Evidência — STORY-17.W2.2

## Escopo e preflight

- Branch isolada: `wave/17-w2/story-17.W2.2`.
- Baseline privado: `71d464912395f8e13637fd89b6d7eb39a6234a59`.
- Dependências `17.W2.1` e `18.W1.2`: `Done`.
- Busca de PR aberta por story/título/recovery: nenhuma cobertura equivalente.
- Deploy: `none`; sem merge, push, deploy ou alteração de epic state.

## RED → GREEN

- RED `9e048b2`: 5 falhas esperadas e 74 testes preexistentes aprovados.
- GREEN `86e49f8`: parser/binding do journal, reconciliação tenant-scoped,
  retry/cancel autoritativos, terminal único no worker e prova Chromium.
- Focused final: 4 arquivos, 100 testes aprovados.

## Fault injection coberto

| Cenário | Resultado esperado/provado |
|---|---|
| reload com snapshot anterior | rejeita regressão e não revive terminal |
| retry de terminal | mesmo `jobId`, tentativa estritamente maior e histórico preservado |
| cancelamento repetido/replay | um único terminal após confirmação do journal |
| restart/reconexão | lease/attempt cercados e cursor monotônico sem duplicar terminal |
| conflito/tenant divergente | refresh obrigatório ou erro; sem overwrite silencioso |
| backend indisponível | erro visível; cache não vira confirmação |

## Browser controlado

- Chromium headless executou o módulo real servido pelo Vite.
- Provas: job estrangeiro fail-closed, backend 503 visível, retry avançando
  tentativa, reload sem regressão terminal, cancelamento terminal único e
  proveniência completa de `succeeded`.
- Resultado: `PASS`; erros de runtime: 0.

## Gates

| Gate | Resultado |
|---|---|
| Focused Vitest | PASS; 100/100 |
| Typecheck | PASS |
| Lint | PASS; 1 warning preexistente não bloqueante |
| Client build | PASS |
| Server build | PASS |
| Browser recovery | PASS; 6 assertions |
| Full suite | PASS; 89 arquivos aprovados, 2 ignorados; 788 testes aprovados, 5 ignorados |

## Segurança e fronteiras

- Nenhuma migration, policy, grant ou relaxamento de RLS foi criado.
- `service_role` não foi introduzido no cliente e permanece backend-only.
- Toda entidade de detalhe é validada por `workspaceId`+`projectId` antes de
  substituir o cache; `jobId` duplicado ou estrangeiro falha fechado.
- Nenhum payload, token, path de cliente ou dado real foi incluído na prova.

## Handoff

- Status entregue pelo executor: `InReview`.
- QG3 independente rodada 1: `FAIL 58/100`, confiança alta.
- Blockers: reconciliação não distingue retry/decisão humana autoritativos de
  regressão terminal; cancelamento autônomo não sabe se o CAS foi realizado por
  este executor e pode republicar terminal em corrida cross-worker.
- Segundo ciclo RED -> GREEN obrigatório antes de novo QG independente.
- Fan-in, fechamento, push e deploy permanecem fora desta branch.
