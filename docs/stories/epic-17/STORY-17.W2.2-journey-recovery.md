---
status: InReview
story_id: "17.W2.2"
title: "Recovery da jornada operacional"
epic: 17
wave: "W2"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: verifying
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

### File List real da story

- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-recovery.spec.ts`
- `docs/architecture/project-journey-recovery.md`
- `docs/stories/epic-17/STORY-17.W2.2-journey-recovery.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.2.md`

## QA Results

- Pendente de quality gate independente `@qa`; executor não autoriza `Done`.

## Change Log

- 2026-07-15: contrato materializado para APP-17 W2; recovery, fault injection e dependências tornados explícitos.
- 2026-07-15: preflight confirmou dependências e ausência de PR equivalente; RED congelou cinco falhas de recovery.
- 2026-07-15: recovery fail-closed implementado e validado em focused, typecheck, lint, builds e Chromium; entregue em `InReview` para QG independente.
