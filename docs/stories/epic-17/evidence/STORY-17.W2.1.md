# Evidência — STORY-17.W2.1

## Escopo e origem

- Branch isolada: `wave/17-w2/story-17.W2.1`
- Baseline privado: `298583f76519b346c9b3291936378b91bca3b276`
- Materialização de W2: `76d7896`
- Cobertura de PR: a única PR aberta encontrada foi a #6; embora toque
  `server/app.ts`, não implementa a timeline, seu contrato ou a UI desta story.
- Deploy: `none`; nenhum push, merge, deploy, fan-in ou alteração pós-execução do
  epic state foi realizado.

## Ciclo RED → GREEN

- RED commit: `39fb226`; três suites falharam pela ausência deliberada dos
  módulos de timeline.
- GREEN commit: `37d0881`.
- Prova browser commit: `5cf29ae`.
- Testes focados: 3 arquivos, 11 testes aprovados.
- Integrações adjacentes de jornada/aprovação: 56 testes aprovados.
- Suite completa: 84 arquivos aprovados, 2 ignorados; 754 testes aprovados, 5
  ignorados.

## Gates executados

| Gate | Resultado |
|---|---|
| `npm run lint` | PASS |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `npm run build:server` | PASS |
| `npm test` | PASS; 754 pass, 5 skipped |
| Browser Chromium desktop 1440x1000 | PASS |
| Browser Chromium mobile 390x844 | PASS |
| `supabase db lint --local --schema public --level warning --fail-on error` | PASS; sem erros de schema |
| Query real no Postgres local | PASS; RLS ativo, `anon`/`authenticated` sem `SELECT`, leitura `service_role` tenant-scoped |

## Browser smoke sanitizado

- Harness monta o componente real `ProjectActivity` e intercepta apenas o
  endpoint com IDs e timestamps sintéticos.
- Desktop e mobile provaram loading, vazio, estados mistos, falha HTTP sem
  fallback, quatro links autorizados e ausência de overflow horizontal.
- Erros de runtime/console: 0.
- Nenhum payload de projeto ou cliente foi usado ou capturado.

## Segurança e fronteiras

- Endpoint independente restrito a loopback+token, `Cache-Control: no-store` e
  `workspaceId` derivado no backend.
- Store Supabase pagina deterministicamente e aplica filtros obrigatórios por
  `workspace_id` e `project_id`; qualquer registro divergente falha fechado.
- `service_role` permanece backend-only; nenhuma migration, grant ou policy RLS
  foi alterada.
- A resposta não contém conteúdo, erro bruto, hash, audit event, idempotency key,
  token, path ou identidade pessoal.
- Apenas códigos de erro conhecidos orientam a projeção; erro desconhecido vira
  falha genérica, nunca texto público.
- Cada evento passa por `central-evidence-redaction.v1`; qualquer redaction
  necessária invalida a fonte.
- O parser cliente exige contrato exato, eventos únicos e ordenados, tipos
  coerentes e referência W1.2 pinada. HTTP/payload/release inválido permanece
  indisponível, sem segunda fonte local.

## Handoff

- Status entregue pelo executor: `InReview`.
- ACK `@dev`: implementação, testes, browser e evidências concluídos.
- ACK `@qa`: pendente de quality gate independente.
- Fan-in, fechamento como `Done` e atualização de `epic-17-state.json` após o
  QG permanecem reservados ao coordenador/`@devops`.
