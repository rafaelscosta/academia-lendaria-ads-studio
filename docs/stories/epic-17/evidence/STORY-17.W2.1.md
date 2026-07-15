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

### Remediação após QG1

- QG1: **FAIL (70/100)**, com cinco bloqueios: binding/coerência do evento no
  cliente, ordenação por string, matriz terminal permissiva, jornada concluída
  tratada como indisponível e ação humana inferida de erro bruto.
- RED de remediação: `99bbbd1`; 6 falhas esperadas cobrindo os cinco bloqueios.
- GREEN de remediação: `fa2fa11`.
- O parser vincula cada evento ao projeto solicitado e valida a coerência exata
  entre tipo, estado, ator, `eventId`, proveniência e link.
- A ordenação usa epoch em milissegundos e `eventId`; offsets RFC 3339
  equivalentes não alteram a ordem.
- A matriz decisão/estado/outcome é fechada. Registro terminal incoerente invalida
  o snapshot inteiro.
- `error` e `created_at` saíram da consulta. Sem evento estruturado de
  `changes_requested`, falhas/supersessão permanecem `review.failed`, sem inferir
  ação ou ator pelo texto.
- A jornada W1.2 concluída com `nextSkill: null` exibe mapa e timeline reais.
- Focused GREEN: 4 arquivos, 35 testes aprovados.
- Suite completa após remediação: 84 arquivos aprovados, 2 ignorados; 757 testes
  aprovados, 5 ignorados.

### Remediação após QG2

- QG2: **FAIL (82/100)**, com dois bloqueios: a rota não vinculava `run` à
  revisão durável selecionada e a validação temporal aceitava datas civis
  impossíveis, normalizava o léxico e perdia precisão submilissegundo.
- RED da segunda remediação: `6fb504b`; 8 falhas esperadas cobrindo rota,
  isolamento da seleção, contexto visível e timestamps adversariais.
- GREEN da segunda remediação: `8de8048`.
- A rota valida `run`, o endpoint verifica que a execução pertence à projeção
  visível do projeto/workspace e execução desconhecida ou estrangeira falha
  fechado com indisponibilidade explícita.
- O clique autorizado altera a URL e expõe estado, revisão e execução da revisão
  selecionada; ele não seleciona uma skill local nem cria segunda fonte.
- O parser RFC 3339 compartilhado valida calendário gregoriano, ano bissexto,
  hora e offset, preserva o léxico original e ordena pelo instante exato em
  nanossegundos, sem normalização por `Date`.
- Focused GREEN: 4 arquivos, 41 testes aprovados.
- Suite completa após segunda remediação: 84 arquivos aprovados, 2 ignorados;
  763 testes aprovados, 5 ignorados.

## Gates executados

| Gate | Resultado |
|---|---|
| `npm run lint` | PASS; 1 warning não bloqueante |
| `npm run typecheck` | PASS |
| `npm run build` | PASS |
| `npm run build:server` | PASS |
| `npm test` | PASS; 763 pass, 5 skipped |
| Browser Chromium desktop 1440x1000 | PASS |
| Browser Chromium mobile 390x844 | PASS |
| `supabase db lint --local --schema public --level warning --fail-on error` | PASS; sem erros de schema |
| Query real no Postgres local | PASS; RLS ativo, `anon`/`authenticated` sem `SELECT`, leitura `service_role` tenant-scoped |

## Quality Gate independente

| Round | Resultado | Disposição |
|---|---|---|
| QG1 | FAIL 70/100 | Cinco bloqueios remediados em `99bbbd1` e `fa2fa11` |
| QG2 | FAIL 82/100 | Dois bloqueios remediados em `6fb504b` e `8de8048` |
| QG3 | PASS 98/100; confiança 0,99 | Zero bloqueios; SDC autorizado para fechamento |

O warning único de lint foi classificado pelo QG3 como não bloqueante. Todos os
demais gates permaneceram verdes no handoff final.

## Browser smoke sanitizado

- Harness monta o `ProjectJourney` real pela rota da aplicação, autentica a demo
  local e fornece um snapshot W1.2 válido e concluído (`nextSkill: null`) com IDs
  e timestamps sintéticos.
- Desktop e mobile provaram mapa concluído mais timeline, loading, vazio, estados
  mistos, falha HTTP sem fallback, clique real em link autorizado, URL com
  `?run=run-1`, contexto selecionado coerente, execução estrangeira indisponível
  e ausência de overflow horizontal.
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
- O adapter não consulta `error` nem `created_at`; falha é uma projeção neutra do
  estado estruturado e nunca uma ação inferida de texto.
- Cada evento passa por `central-evidence-redaction.v1`; qualquer redaction
  necessária invalida a fonte.
- O parser cliente exige contrato exato, eventos únicos e ordenados, tipos
  coerentes, projeto esperado, identidades/proveniência relacionadas e referência
  W1.2 pinada. HTTP/payload/release inválido permanece indisponível, sem segunda
  fonte local.
- O parâmetro `run` passa por validação na rota e no endpoint; o backend só o
  aceita quando a execução está na timeline tenant-scoped retornada pelo store.
- Backend e cliente compartilham a mesma validação RFC 3339 estrita e a mesma
  ordenação por instante exato; datas civis impossíveis não são normalizadas.

## Handoff

- Status final da story: `Done`; hill phase: `done`.
- ACK final `@dev`: implementação, ACs, tasks, testes, browser, File List e
  evidências concluídos e reconciliados.
- ACK final `@qa`: QG3 PASS 98/100, confiança 0,99 e zero bloqueios após os
  rounds QG1 e QG2 de remediação.
- Handoff `@devops`: fan-in e eventual atualização de `epic-17-state.json`
  permanecem reservados. Nenhum merge, push ou deploy foi realizado nesta
  branch.
