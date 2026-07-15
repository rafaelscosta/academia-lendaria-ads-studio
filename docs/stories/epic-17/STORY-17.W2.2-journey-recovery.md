---
status: Done
story_id: "17.W2.2"
title: "Recovery da jornada operacional"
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
depends_on: ["17.W1.2", "17.W2.1", "18.W1.2"]
consumes_artifacts_of: ["17.W1.2", "17.W2.1", "18.W1.2"]
entity_input:
  entity_type: "ProjectJourneyRuntime"
  description: "Jornada, timeline e stream duráveis concluídos, ainda sem uma política integrada de retomada de falhas."
  status_expected: "recovery-unverified"
entity_output:
  entity_type: "ProjectJourneyRuntime"
  description: "Jornada reidratável e recuperável após reload, retry, cancelamento, restart e conflito de revisão."
  status_expected: "recovery-verified"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts"
  - "apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-recovery.spec.ts"
  - "docs/architecture/project-journey-recovery.md"
  - "docs/stories/epic-17/STORY-17.W2.2-journey-recovery.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.2.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts"
  - "apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-recovery.spec.ts"
  - "docs/architecture/project-journey-recovery.md"
  - "docs/stories/epic-17/STORY-17.W2.2-journey-recovery.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.2.md"
---

# STORY-17.W2.2 - Recovery da jornada operacional

## Story

**Como** operador que retorna a uma jornada interrompida
**Quero** recuperar o estado autoritativo com ações seguras
**Para** continuar sem reviver jobs, duplicar eventos ou sobrescrever decisões.

## Acceptance Criteria

1. [x] Reload reidrata ProjectBrief, jornada, timeline e jobs do estado autoritativo e nunca revive job terminal ou snapshot mais antigo.
2. [x] Retry cria nova tentativa rastreável, preserva a proposta/artefato aprovado e mantém vínculo explícito com a tentativa anterior.
3. [x] Cancelamento confirmado no journal aparece uma única vez no stream e na timeline, inclusive após reconexão e polling fallback.
4. [x] Restart recupera somente jobs elegíveis segundo lease/retry autoritativos e reconecta do último cursor sem lacuna ou duplicação terminal.
5. [x] Conflito de revisão exige refresh ou nova revisão e nunca aplica overwrite/last-write-wins silencioso.
6. [x] Falhas parciais e indisponibilidade de backend são visíveis e fail-closed; a UI não apresenta cache visual como estado confirmado.

## Tasks

- [x] Confirmar as dependências `17.W2.1` e `18.W1.2` como `Done` e ausência de PR aberto equivalente.
- [x] Congelar fault-injection e testes RED dos cinco cenários antes da implementação.
- [x] Implementar recovery dentro da File List aprovada sem reabrir terminais do journal.
- [x] Rodar integração store/stream, testes de restart e browser controlado.
- [x] Registrar evidência sanitizada e File List real; manter epic state reservado ao fan-in.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts`
- `apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-recovery.spec.ts`
- `docs/architecture/project-journey-recovery.md`
- `docs/stories/epic-17/STORY-17.W2.2-journey-recovery.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.2.md`

## Dev Notes

- Esta story não pode ser despachada antes de `17.W2.1` ficar `Done`; o stream primário de `18.W1.2` também é dependência obrigatória.
- Preserve as garantias de cursor, terminal exatamente uma vez, lease e retry já entregues por APP-18 W1.
- Recovery sempre relê o backend antes de permitir ação; cache local é projeção, não autoridade.
- `deploy_type: none`; restart e falha parcial são simulados localmente com dados sintéticos.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
quality_gate_tools: ["fault-injection", "tests", "stream-contract", "browser-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Fault injection em reload, retry, cancelamento, restart e conflito.
- Integração store/event stream com cursor e terminal exatamente uma vez.
- Browser test com backend indisponível e restart controlado.

## Stop Conditions

- Implementação reabrir transição terminal ou sobrescrever artefato aprovado.
- UI resolver conflito por last-write-wins ou tratar cache como autoridade.
- Dependência `17.W2.1` ou `18.W1.2` não estar `Done`.

## Dev Agent Record

- Branch: `wave/17-w2/story-17.W2.2`.
- Baseline: `71d464912395f8e13637fd89b6d7eb39a6234a59`.
- RED: `9e048b2`; 5 falhas esperadas, 74 passes.
- GREEN: `86e49f8`.
- Focused final: 4 arquivos, 100 passes.
- Full suite: 89 arquivos aprovados, 2 ignorados; 788 testes aprovados, 5 ignorados.
- Browser Chromium: PASS; 6 assertions, 0 erros de runtime.
- Gates: typecheck, lint, client build e server build em PASS; lint mantém 1 warning preexistente.
- Evidência: `docs/stories/epic-17/evidence/STORY-17.W2.2.md`.

### Remediação QG3 — rodada 1

- RED de remediação: `160f39c`; 7 falhas direcionadas e 79 testes preexistentes aprovados.
- GREEN de remediação: `37f1848`; matriz explícita com proveniência de tentativa e cancelamento CAS com `transitioned`.
- Focused final da remediação: 4 arquivos, 114/114 testes aprovados.
- `npm run typecheck`: PASS após a expansão do contrato/modelo.
- Integração/benchmark adjacentes: 3 arquivos, 30/30 testes aprovados.
- Full suite: 89 arquivos aprovados, 2 ignorados; 795 testes aprovados, 5 ignorados.
- pgTAP local: 10 arquivos, 195 testes; DB lint: 0 erros.
- Lint: PASS com 1 warning preexistente; client/server builds: PASS.
- Chromium real: PASS; 6 assertions e 0 erros de runtime.

### File List real da story

- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts`
- `apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-recovery.spec.ts`
- `docs/architecture/project-journey-recovery.md`
- `docs/stories/epic-17/STORY-17.W2.2-journey-recovery.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.2.md`

## QA Results

- QG3 independente — rodada 1: **FAIL 58/100**, confiança alta.
- Gates executados: focused Vitest `100/100` em PASS e `git diff --check` com
  uma quebra de estilo não bloqueante em `docs/architecture/project-journey-recovery.md`.
- Blocker 1 — `reconcileProjectRecoveryDetail` classifica `needs_review` e
  `failed` como terminais imutáveis. Assim, um detalhe autoritativo mais novo
  rejeita tanto a decisão humana `needs_review -> done/cancelled` quanto o retry
  rastreável `failed -> running`, embora ambos sejam fluxos válidos da própria
  jornada. O modelo `SkillRun` tampouco carrega a tentativa do journal, então a
  função não consegue distinguir retry legítimo de ressurreição de snapshot.
  Evidência: `src/hooks/use-project-workspace.ts:129-180`,
  `src/components/project-journey.tsx:662-685` e
  `src/lib/project-domain.ts:87-109`.
- Blocker 2 — no abort autônomo, o worker publica `cancelled` sempre que
  `store.cancel()` devolve um registro já cancelado. Como o contrato do store
  devolve apenas o estado e não informa se este chamador realizou a transição,
  uma corrida entre executores pode republicar o terminal e violar o AC3.
  Evidência: `server/jobs/skill-run-worker.ts:261-266`,
  `server/jobs/store.ts:551-561` e
  `server/jobs/skill-run-worker.test.ts:745-769`.
- Remediação exigida: congelar REDs para as duas transições autoritativas e para
  cancelamento já concluído por outro executor; introduzir proveniência de
  tentativa/matriz explícita de transições na reconciliação e um resultado de
  CAS (`transitioned`) no cancelamento, publicando somente quando este executor
  efetivamente fechou o terminal.
- Status permanece `InReview`; nenhum fan-in, push ou deploy autorizado.

### Handoff da remediação para QG3 — rodada 2

- Os dois blockers da rodada 1 foram endereçados em RED -> GREEN.
- A projeção de detalhe liga `skill_runs.input_snapshot.jobId` ao journal
  RLS-aware e valida sequência, status e relógio das tentativas antes de aceitar
  a matriz pós-execução.
- O cancelamento in-memory e Supabase distingue vencedor do CAS de replay; os
  três caminhos do worker só publicam quando `transitioned=true`.
- O executor entregou a remediação em `InReview`, sem declarar o próprio gate
  nem autorizar fan-in, push, deploy ou mudança do epic.

### QG3 independente — rodada 2

- **PASS 97/100**, confiança alta, zero blockers.
- Revisor reexecutou `87/87` testes focados no delta e inspecionou a matriz de
  transições, a projeção RLS-aware e os adapters in-memory/Supabase.
- `needs_review -> done/cancelled` exige job `succeeded`, mesma tentativa e
  preservação de proposta/artefatos; `failed -> running` exige tentativa N+1
  ligada ao prefixo terminado em `failed`.
- Cancelamento só publica terminal quando `{ transitioned: true }`; replay já
  cancelado e CAS perdido publicam zero eventos novos.
- `git diff --check`, full suite `795/795` executada pelo implementador, pgTAP
  `195/195`, builds e Chromium permanecem em PASS.
- Story movida para `Done`; fan-in local permanece reservado a `@devops`.

## Change Log

- 2026-07-15: contrato materializado para APP-17 W2; recovery, fault injection e dependências tornados explícitos.
- 2026-07-15: preflight confirmou dependências e ausência de PR equivalente; RED congelou cinco falhas de recovery.
- 2026-07-15: recovery fail-closed implementado e validado em focused, typecheck, lint, builds e Chromium; entregue em `InReview` para QG independente.
- 2026-07-15: QG3 independente rodada 1 falhou por rejeitar transições autoritativas válidas e por não provar idempotência cross-worker do cancelamento; story devolvida para remediação.
- 2026-07-15: remediação QG3 rodada 1 introduziu proveniência/matriz explícita e CAS `transitioned`; story devolvida em `InReview` para rodada 2 independente.
- 2026-07-15: QG3 rodada 2 aprovado com 97/100 e zero blockers; story movida para `Done` e liberada para fan-in local.
