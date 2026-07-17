---
status: Done
story_id: "17.W2.1"
title: "Timeline de revisão e decisões humanas"
epic: 17
wave: "W2"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
confidence_level: know-how
involves_ui: true
task_mode: EXECUTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W1.1", "17.W1.2"]
consumes_artifacts_of: ["17.W1.2"]
entity_input:
  entity_type: "ProjectJourney"
  description: "Snapshot determinístico da jornada, propostas e decisões duráveis existentes, ainda sem uma leitura humana unificada."
  status_expected: "parity-confirmed"
entity_output:
  entity_type: "HumanReviewTimeline"
  description: "Projeção mínima, ordenada, auditável e tenant-scoped das revisões e decisões humanas do projeto."
  status_expected: "review-history-visible"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.test.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/human-review-timeline.ts"
  - "apps/academia-lendaria-ads-studio/server/human-review-timeline.test.ts"
  - "apps/academia-lendaria-ads-studio/server/timeline-rfc3339.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/story-17-w2-human-review-timeline.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/vite.config.mjs"
  - "docs/architecture/human-review-timeline.md"
  - "docs/stories/epic-17/STORY-17.W2.1-human-review-timeline.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.1.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.test.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/human-review-timeline.ts"
  - "apps/academia-lendaria-ads-studio/server/human-review-timeline.test.ts"
  - "apps/academia-lendaria-ads-studio/server/timeline-rfc3339.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/story-17-w2-human-review-timeline.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/vite.config.mjs"
  - "docs/architecture/human-review-timeline.md"
  - "docs/stories/epic-17/STORY-17.W2.1-human-review-timeline.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.1.md"
---

# STORY-17.W2.1 - Timeline de revisão e decisões humanas

## Story

**Como** operador que revisa propostas e resultados do projeto
**Quero** uma timeline única das ações humanas e seus contextos
**Para** entender o que foi decidido, por quem e sobre qual revisão sem inferir eventos inexistentes.

## Acceptance Criteria

1. [x] Cada item possui `eventId`, tipo canônico, estado, ator opaco, timestamp RFC 3339 estrito e preservado sem normalização, revisão, `projectId`, `skillRunId` e referência navegável ao artefato/job quando a referência autorizada existir.
2. [x] A projeção ordena pelo instante exato de `timestamp`, incluindo frações submilissegundo, depois por `eventId`, preserva eventos rejeitados e falhos/superseded como estados neutros e colapsa apenas replays com a mesma identidade.
3. [x] O endpoint deriva `workspaceId` e projeto no backend, exige o mesmo gate loopback+token das decisões e filtra no store por ambos; projeto ausente, tenant divergente, store indisponível ou payload inválido falha fechado sem fallback local.
4. [x] A resposta usa somente projeções minimizadas e passa pela policy central de privacidade; nunca expõe conteúdo de proposta/artefato, erro bruto, token, PII, path absoluto, idempotency key ou journal bruto.
5. [x] Aprovar, rejeitar e falhar produzem tipos distintos e uma matriz fechada de decisão/estado/outcome; superseded/stale sem evento estruturado permanece falha neutra, nunca uma ação humana inferida de erro bruto. Combinação terminal incoerente invalida o snapshot inteiro.
6. [x] A UI consome o snapshot autoritativo de jornada de `17.W1.2`, inclusive quando concluído com `nextSkill: null`, apresenta loading/empty/error sem fabricar dados e permite navegar de uma referência autorizada à execução/revisão correspondente em desktop e mobile; o parâmetro `run` é validado e só seleciona uma revisão pertencente à timeline visível do projeto e workspace correntes.

## Tasks

- [x] Confirmar baseline, dependências e cobertura de PR aberta.
- [x] Congelar fixtures adversariais e testes RED de ordenação, idempotência, tenant isolation, redaction e fail-closed.
- [x] Implementar projeção/endpoint backend e cliente dentro da File List aprovada.
- [x] Integrar a timeline ao snapshot determinístico da jornada sem criar segunda fonte de readiness.
- [x] Rodar unitários, integração HTTP, full suite, lint, typecheck, builds e browser smoke desktop/mobile.
- [x] Registrar evidência sanitizada e File List real; manter epic state reservado ao fan-in.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/artifact-approval.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-approval.test.ts`
- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/events.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/human-review-timeline.ts`
- `apps/academia-lendaria-ads-studio/server/human-review-timeline.test.ts`
- `apps/academia-lendaria-ads-studio/server/timeline-rfc3339.ts`
- `apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.ts`
- `apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.test.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w2-human-review-timeline.mjs`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/main.tsx`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/vite.config.mjs`
- `docs/architecture/human-review-timeline.md`
- `docs/stories/epic-17/STORY-17.W2.1-human-review-timeline.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.1.md`

## Dev Notes

- `17.W1.2` é a fonte de verdade para jornada/readiness. Esta story adiciona somente a projeção de revisão humana e não recalcula a próxima skill.
- Reuse o outbox durável de aprovação e a policy central de `server/evidence-privacy.ts`; não crie um segundo journal nem persista payload para montar a timeline.
- A ordenação e os IDs devem permanecer estáveis sob reload, replays e ordem diferente da mesma fixture.
- Autoridade de tenant vem do projeto resolvido no backend. `workspaceId` enviado pelo cliente não é aceito como autorização.
- Supabase/service-role permanece backend-only. Nenhuma migration ou relaxamento de RLS/grants está autorizado nesta story; a leitura deve usar o adapter existente com filtro obrigatório de workspace+project.
- `deploy_type: none`: não há publicação externa; integração e browser smoke locais continuam obrigatórios.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
quality_gate_tools: ["tests", "http-contract", "privacy-probes", "browser-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Fixtures mixed-state com timestamps iguais e replays.
- Integração endpoint com token ausente/inválido, projeto ausente e tenant divergente.
- Probes de segredo, PII, path absoluto, erro bruto e conteúdo de proposta.
- Browser desktop 1440x1000 e mobile 390x844 com loading, empty, mixed-state e erro.

## Stop Conditions

- Timeline precisar armazenar proposal, artefato, log ou erro bruto duplicado.
- Evento permitir inferir decisão humana, ator ou referência inexistente.
- Cliente puder escolher `workspaceId`, contornar o token ou cair em cache local ao falhar o endpoint.
- Implementação exigir migration, service-role no frontend ou relaxamento de RLS/grants.

## Dev Agent Record

- Branch: `wave/17-w2/story-17.W2.1`
- Baseline: `298583f76519b346c9b3291936378b91bca3b276`
- RED: `39fb226`
- GREEN: `37d0881`
- Browser proof: `5cf29ae`
- QG1: FAIL 70/100; cinco bloqueios de identidade/coerência, ordenação, matriz terminal, jornada concluída e inferência por erro bruto.
- RED de remediação: `99bbbd1`; 6 falhas esperadas.
- GREEN de remediação: `fa2fa11`.
- QG2: FAIL 82/100; seleção `run` não vinculada ao contexto durável e timestamps RFC 3339 sem validação civil/precisão exata.
- RED da segunda remediação: `6fb504b`; 8 falhas esperadas.
- GREEN da segunda remediação: `8de8048`.
- Testes após segunda remediação: focused 41/41; full suite 763 pass, 5 skipped.
- QG3: PASS 98/100; confiança 0,99; zero bloqueios.
- Gates: lint, typecheck, client build, server build, DB lint e browser desktop/mobile em PASS; um warning de lint não bloqueante foi registrado.
- Evidência: `docs/stories/epic-17/evidence/STORY-17.W2.1.md`.

### File List real da story

- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/human-review-timeline.ts`
- `apps/academia-lendaria-ads-studio/server/human-review-timeline.test.ts`
- `apps/academia-lendaria-ads-studio/server/timeline-rfc3339.ts`
- `apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.ts`
- `apps/academia-lendaria-ads-studio/src/lib/human-review-timeline.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.test.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w2-human-review-timeline.mjs`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/main.tsx`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w2/vite.config.mjs`
- `docs/architecture/human-review-timeline.md`
- `docs/stories/epic-17/STORY-17.W2.1-human-review-timeline.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.1.md`

## QA Results

- QG1: **FAIL (70/100)**; cinco bloqueios devolvidos ao executor.
- Remediação RED→GREEN concluída em `99bbbd1` e `fa2fa11`.
- QG2: **FAIL (82/100)**; dois bloqueios devolvidos ao executor.
- Segunda remediação RED→GREEN concluída em `6fb504b` e `8de8048`.
- QG3 independente: **PASS (98/100, confiança 0,99)**; zero bloqueios.
- ACK final `@qa`: qualidade aprovada após os três rounds.
- ACK final `@dev`: ACs, tasks, File List e evidência reconciliados; story fechada como `Done`.
- Handoff `@devops`: fan-in pendente e reservado; nenhum merge, push ou deploy executado nesta branch.

## Change Log

- 2026-07-15: contrato materializado para APP-17 W2; dependências, projeção, privacidade, acesso e fail-closed tornados explícitos.
- 2026-07-15: preflight confirmou W1 concluída e PR #6 sem cobertura funcional equivalente; fixtures adversariais congeladas em RED.
- 2026-07-15: projeção backend, endpoint, parser cliente e UI concluídos em GREEN; browser desktop/mobile, gates de código e provas locais de RLS/grants aprovados; story entregue em `InReview`.
- 2026-07-15: QG1 FAIL 70/100 remediado com binding exato de projeto e identidades, ordenação por epoch, matriz terminal fechada, falha neutra sem inferência de erro e suporte à jornada concluída; reentregue para QG2.
- 2026-07-15: QG2 FAIL 82/100 remediado com seleção `run` vinculada à timeline autorizada e parser RFC 3339 civil estrito, precisão submilissegundo e preservação do léxico; reentregue para QG3.
- 2026-07-15: QG3 PASS 98/100 com confiança 0,99 e zero bloqueios; SDC fechado em `Done`, com fan-in reservado ao `@devops`.
