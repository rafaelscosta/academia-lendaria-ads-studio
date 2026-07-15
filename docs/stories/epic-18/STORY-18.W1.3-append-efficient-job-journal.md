---
status: Ready
story_id: "18.W1.3"
title: "Journal de jobs eficiente e recuperável"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
confidence_level: know-how
involves_ui: false
task_mode: EXECUTAR
cli: codex
executor: "@data-engineer"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["GATE-0"]
consumes_artifacts_of: []
entity_input:
  entity_type: "SkillRunJournal"
  description: "Logs e steps persistidos por read-modify-write dos arrays completos do job."
  status_expected: "json-array-read-modify-write"
entity_output:
  entity_type: "SkillRunJournal"
  description: "Journal append-efficient, ordenado e recuperável com CAS terminal preservado."
  status_expected: "append-efficient"
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*skill-run-job-journal*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/skill_run_jobs.sql"
  - "docs/stories/epic-18/STORY-18.W1.3-append-efficient-job-journal.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.3.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*skill-run-job-journal*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/skill_run_jobs.sql"
  - "docs/stories/epic-18/STORY-18.W1.3-append-efficient-job-journal.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.3.md"
---

# STORY-18.W1.3 - Journal de jobs eficiente e recuperável

## Story

**Como** operador de jobs duráveis
**Quero** um journal append-efficient com sequência monotônica
**Para** escalar logs e steps sem perder recuperação, ownership ou atomicidade terminal.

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
- `apps/academia-lendaria-ads-studio/supabase/migrations/*skill-run-job-journal*.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/skill_run_jobs.sql`
- `docs/stories/epic-18/STORY-18.W1.3-append-efficient-job-journal.md`
- `docs/stories/epic-18/evidence/STORY-18.W1.3.md`

## Dev Notes

- Baseline integrado: `dceb9cba14720b95fa0fe4d45ce144a90678aaa8`. `GATE-0` já está presente na branch de origem; `consumes_artifacts_of` permanece vazio para não inventar uma story provisionável.
- O adapter Supabase atual faz `readRow()` seguido de UPDATE do array inteiro em `recordStep()` e `recordLog()`. A mudança deve remover esse read-modify-write crescente sem enfraquecer os guards owner-aware de `claim`, `complete`, `fail`, `cancel` e `startRetry`.
- Prefira tabela append-only ou chunks com `(job_id, sequence)` monotônico e uma projeção/snapshot derivável. Declare o boundary transacional e o comportamento de retry antes de alterar o schema.
- A migration deve viver em `apps/academia-lendaria-ads-studio/supabase/migrations/`, possuir rollback documentado e cobrir jobs legados e jobs em voo no pgTAP existente.
- `deploy_type: none`: não há deploy nesta story. A validação obrigatória é local com Supabase CLI, pgTAP, testes do store/worker e benchmark de writes/bytes/contenção.
- A evidência deve usar jobs sintéticos e números agregados; nunca incluir input, proposal, logs reais ou credenciais.
- O escopo documental é exclusivo desta story e de sua evidência. O estado agregado do epic é finalizado após o fan-in da wave.

## Executor Assignment

```yaml
executor: "@data-engineer"
quality_gate: "@architect"
quality_gate_tools: ["pgTAP", "tests", "benchmark", "migration-review"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Load test de logs/steps.
- Concorrência e lease ownership.
- Migração forward/backward em banco local.

## Stop Conditions

- Alteração enfraquecer CAS ou atomicidade terminal.
- Migração exigir apagar journal existente.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
