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

## Remediação QG3 — rodada 1

### RED -> GREEN

- RED `160f39c`: 7 falhas direcionadas, 79 passes; reproduziu
  `needs_review -> done/cancelled`, `failed -> running`, replay cross-worker de
  cancelamento e ausência do discriminante CAS nos adapters.
- GREEN `37f1848`: o detalhe projeta proveniência RLS-aware do journal, a
  reconciliação aplica matriz explícita e preserva proposta/artefatos/job/attempt;
  o cancelamento devolve `{ record, transitioned }` em memória e Supabase.
- Focused final: 4 arquivos, 114/114 testes aprovados.

### Gates finais da remediação

| Gate | Resultado |
|---|---|
| Focused Vitest | PASS; 4 arquivos, 114/114 |
| Integração/benchmark adjacentes | PASS; 3 arquivos, 30/30 |
| Full suite | PASS; 89 arquivos aprovados, 2 ignorados; 795 testes aprovados, 5 ignorados |
| Typecheck | PASS |
| Lint | PASS; 1 warning preexistente, 0 erros |
| Client build | PASS |
| Server build | PASS |
| pgTAP local | PASS; 10 arquivos, 195 testes |
| Supabase DB lint | PASS; schemas `public,private`, 0 erros |
| Chromium real | PASS; 6 assertions, 0 erros de runtime |
| `git diff --check` | PASS; EOF corrigido |

- A primeira full suite expôs duas expectativas adjacentes ainda fixadas em
  duas queries de detalhe. A fixture, a integração e o benchmark foram
  atualizados para as três projeções reais (`project_artifacts`, `skill_runs`,
  `skill_run_jobs`) e então a suíte completa passou.
- A prova Chromium aceita `EPIC_17_RECOVERY_PORT` para não colidir com outras
  worktrees e foi executada em Chromium headless real com a porta `5219`.

### Provas dos blockers

| Blocker da rodada 1 | Prova GREEN |
|---|---|
| decisão humana autoritativa rejeitada | `needs_review -> done/cancelled` aceita somente com job `succeeded`, mesma tentativa e proposta preservada |
| retry autoritativo confundido com ressurreição | `failed -> running` exige tentativa N+1, prefixo auditável terminado em `failed` e nova tentativa `running` |
| replay cross-worker republica terminal | replay já `cancelled` devolve `transitioned=false`; worker publica zero terminais novos |
| adapter não distingue vencedor do CAS | stores in-memory e Supabase cobertos pelo mesmo contrato e testes direcionados |

### Segurança Supabase

- Nenhuma migration, policy ou grant foi alterado.
- A leitura adicional usa filtros `workspace_id` + `project_id` e a policy SELECT
  tenant-scoped já existente em `skill_run_jobs`; mutações permanecem no adapter
  backend e nenhum `service_role` foi introduzido no cliente.
- A projeção transporta somente `id`, `status`, `attempt`, `attempts` e
  `updated_at`; o reconciliador verifica o `jobId` contra o pointer do run antes
  de usá-la.

### Handoff para rodada 2

- Story: `Done`.
- QG3 rodada 2 independente: `PASS 97/100`, confiança alta, zero blockers.
- Reexecução do revisor: `87/87` testes do delta; matriz/proveniência, CAS
  in-memory/Supabase e ausência de republicação foram inspecionados.
- Liberada para fan-in local por `@devops`; sem push, deploy ou alteração de
  epic state nesta branch.
