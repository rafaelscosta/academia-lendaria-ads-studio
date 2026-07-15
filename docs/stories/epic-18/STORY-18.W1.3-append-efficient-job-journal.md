---
status: Draft
story_id: "18.W1.3"
title: "Journal de jobs eficiente e recuperável"
epic: 18
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@data-engineer"
quality_gate: "@architect"
depends_on: ["GATE-0"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "supabase/migrations/**"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "docs/stories/epic-18/**"
---

# STORY-18.W1.3 - Journal de jobs eficiente e recuperável

## Objetivo

Reduzir read-modify-write de logs e steps preservando recuperação, ordenação e transições terminais linearizáveis.

## Acceptance Criteria

1. Baseline mede writes, bytes e contenção por job.
2. Logs/steps usam estratégia append ou chunks com sequência monotônica.
3. Snapshot de recuperação é derivável sem reescrever todo o journal.
4. CAS owner-aware e cancelamento durável dos planos anteriores permanecem intactos.
5. Migração é reversível e testada com jobs antigos e em voo.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `supabase/migrations/**`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `docs/stories/epic-18/**`

## Validação

- Load test de logs/steps.
- Concorrência e lease ownership.
- Migração forward/backward em banco local.

## Stop Conditions

- Alteração enfraquecer CAS ou atomicidade terminal.
- Migração exigir apagar journal existente.

