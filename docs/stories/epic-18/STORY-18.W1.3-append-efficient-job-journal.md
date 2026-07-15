---
status: Done
story_id: "18.W1.3"
title: "Journal de jobs eficiente e recuperável"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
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
  - "apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*skill-run-job-journal*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/20260715043954_finalize_skill_run_job_atomic.sql"
  - "apps/academia-lendaria-ads-studio/supabase/benchmarks/skill_run_job_journal.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/skill_run_jobs.sql"
  - "docs/stories/epic-18/STORY-18.W1.3-append-efficient-job-journal.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.3.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*skill-run-job-journal*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/20260715043954_finalize_skill_run_job_atomic.sql"
  - "apps/academia-lendaria-ads-studio/supabase/benchmarks/skill_run_job_journal.sql"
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

- [x] Medir baseline e confirmar cobertura de PR.
- [x] Congelar configuração, fixtures e testes.
- [x] Implementar dentro da File List aprovada.
- [x] Comparar antes/depois e registrar evidência sanitizada.
- [x] Atualizar checkboxes e File List real; epic state reservado ao fan-in da wave.

## File List

- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715033743_skill_run_job_journal.sql`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715035551_skill_run_job_journal_hardening.sql`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715043954_finalize_skill_run_job_atomic.sql`
- `apps/academia-lendaria-ads-studio/supabase/benchmarks/skill_run_job_journal.sql`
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

## Dev Agent Record

- Base de dispatch: `9689271`.
- Cobertura de PR: o único PR aberto é o #6, de gate de qualidade geral, e não
  cobre esta story.
- Testes congelados antes da implementação: `d2a0447` (3 falhas esperadas).
- Implementação append-only, migration e pgTAP: `61b41c3`.
- Regressões do QG Round 1 congeladas: `5f1b15b` (10 falhas esperadas).
- Hardening de fencing, paginação, rollout, rollback e benchmark: `7363e49`.
- Reconciliação da janela entre backfill e trigger de captura: `0c9a6c8`.
- Prova pgTAP de revogação para `PUBLIC`, `anon` e `authenticated`: `b395146`.
- Regressões do QG Round 2 congeladas: `86c3915` (4 falhas esperadas no recorte).
- Fencing terminal por tentativa e lease vivo, com perda definitiva do execution
  right após append rejeitado: `f6d485d`.
- Avaliação do lease movida para depois da hidratação do journal, imediatamente
  antes do CAS terminal, com regressão dedicada: `4a517eb`.
- Regressões de clock skew/TOCTOU do QG Round 3 congeladas: `462ae8a` (2 falhas
  no adapter e RPC ausente no pgTAP, como esperado).
- Terminal CAS movido integralmente para um RPC PostgreSQL: `cbe5b86`.
- Postura `security invoker`, `search_path=''` e grants mínimos do RPC terminal
  comprovada no catálogo PostgreSQL: `31c836d`.
- Regressões do QG Round 4 congeladas: `60da9e4` (3 falhas esperadas no adapter
  e nova assinatura ausente no pgTAP).
- Validação pré-terminal e fence pelo watermark do journal: `b122ddd`.
- Journal: tabela backend-only, sequência monotônica alocada por RPC atômica,
  fenced por owner, tentativa, status e lease vivo. Step vigente é derivado pelo
  último evento da tentativa.
- Recovery: leitura paginada em blocos de 500 até o `journal_sequence` capturado;
  qualquer gap, duplicata ou truncamento falha fechado. Entradas são limitadas a
  256 KiB e retidas integralmente até a exclusão do job pai.
- CAS terminal autoritativo: `complete` e `fail` chamam um único RPC cujo UPDATE
  exige status `running`, owner, tentativa esperada e `lease_expires_at > now()`
  no relógio do PostgreSQL. Antes do RPC, o adapter hidrata e valida o snapshot
  exato; `journal_sequence` entra no WHERE como watermark. Gap falha antes de
  qualquer mutação e append concorrente faz o CAS perder. Após vitória, o retorno
  reutiliza o snapshot validado sem nova leitura pós-commit. O primeiro append
  `false` continua marcando perda do execution right.
- Migração: watermark de cutover, reconciliação da janela pré-trigger, captura de
  writers legados, backfill não destrutivo e downgrade que projeta todo o journal
  novo aos arrays antes do drop.
- Benchmark versionado com 1.000 logs: 448,919 ms, 3.104.104 bytes de WAL e
  80.086.893 bytes lógicos no array legado contra 106,235 ms, 785.800 bytes de WAL
  e 158.893 bytes lógicos no journal; 4,23x mais rápido, 3,95x menos WAL e 504x
  menos payload reescrito.
- Contenção: 8 writers paralelos x 125 appends produziram 1.000 sequências
  distintas e sem gaps (`1..1000`); writer mais lento concluiu em 0,703 s, com
  owner, tentativa e lease preservados.
- Gates finais do Round 2: 630 testes passaram e 5 foram ignorados; recorte
  adapter + worker 39/39; pgTAP da story 33/33 e conjunto DB 92/92; catálogo,
  typecheck, ESLint, build frontend, build servidor e lint de schema passaram.
- Gates finais do Round 3: 631 testes passaram e 5 foram ignorados; recorte
  adapter + worker 40/40; pgTAP da story 43/43 e conjunto DB 102/102 após reset;
  catálogo, typecheck, ESLint, builds frontend/servidor e lint DB passaram.
- Gates finais do Round 4: 634 testes passaram e 5 foram ignorados; recorte
  adapter + worker 43/43; pgTAP da story 46/46 e conjunto DB 105/105 após reset;
  catálogo, typecheck, ESLint, builds frontend/servidor e lint DB passaram.
- Advisor local: nenhum finding introduzido pela story; permanece um warning
  preexistente de índice duplicado em `marketing_projects`, fora da allow-list.
- Evidência sanitizada: `docs/stories/epic-18/evidence/STORY-18.W1.3.md`.
- Restrições preservadas: nenhum payload real, segredo, push, PR, merge ou deploy.

## QA Handoff

Status: Quality Gate independente Round 5 aprovado por `@architect`. A story foi
encerrada como `Done`; a consolidação do epic state permanece reservada ao fan-in.

## QA Results

- Veredito: PASS.
- Rodada final: 5.
- Score: 98/100.
- Findings bloqueantes: nenhum.
- Gap retido falha antes do RPC; append concorrente perde pelo watermark; não há
  leitura pós-commit capaz de ocultar transição terminal.
- Segurança: `security invoker`, `search_path=''`, RLS habilitado e `EXECUTE`
  apenas para `service_role`.
- Gates independentes: 59/59 focados, 46/46 pgTAP da story, 105/105 pgTAP total
  e 634 testes Vitest passados com 5 ignorados.
- AC1-AC5 e stop conditions: PASS.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
| 2026-07-15 | @data-engineer | Testes congelados, journal append-only e migration reversível implementados; gates locais aprovados e handoff para arquitetura. |
| 2026-07-15 | @data-engineer | QG Round 1 remediado com fencing completo, paginação fail-closed, rolling compatibility, rollback lossless, privilégios mínimos e benchmark versionado. |
| 2026-07-15 | @data-engineer | QG Round 2 remediado: complete/fail fenced por owner, tentativa e lease vivo; append rejeitado revoga o execution right, sem proposal ou evento terminal, e mantém o job recuperável. |
| 2026-07-15 | @data-engineer | QG Round 3 remediado: CAS terminal movido para RPC PostgreSQL com lease avaliado por `now()` do DB, sem clock da aplicação; privilégios mínimos e recovery comprovados no pgTAP. |
| 2026-07-15 | @data-engineer | QG Round 4 remediado: journal hidratado e validado antes do terminal RPC; watermark no CAS fecha append concorrente; retorno reutiliza snapshot validado sem erro pós-commit. |
| 2026-07-15 | @architect | QG Round 5 PASS 98/100 — todos os ACs e fences aprovados; story encerrada como Done. |
