---
status: Done
story_id: "18.W2.1"
title: "Política de retenção de jobs e evidências"
epic: 18
wave: "W2"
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
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["18.W1.3"]
consumes_artifacts_of: ["18.W1.3"]
entity_input:
  entity_type: "RuntimeEvidenceRetention"
  description: "Jobs, journals e evidências persistidos sem uma política central validada de retenção."
  status_expected: "unbounded-retention"
entity_output:
  entity_type: "RuntimeEvidenceRetention"
  description: "Retenção configurável, protegida por estado, auditável e executável em dry-run idempotente."
  status_expected: "policy-governed"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*evidence-retention*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg2.sql"
  - "apps/academia-lendaria-ads-studio/supabase/benchmarks/evidence_retention*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/rollbacks/*evidence_retention*.sql"
  - "docs/architecture/evidence-retention.md"
  - "docs/stories/epic-18/STORY-18.W2.1-evidence-retention-policy.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.1.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/*evidence-retention*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg2.sql"
  - "apps/academia-lendaria-ads-studio/supabase/benchmarks/evidence_retention*.sql"
  - "apps/academia-lendaria-ads-studio/supabase/rollbacks/*evidence_retention*.sql"
  - "docs/architecture/evidence-retention.md"
  - "docs/stories/epic-18/STORY-18.W2.1-evidence-retention-policy.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.1.md"
---

# STORY-18.W2.1 - Política de retenção de jobs e evidências

## Story

**Como** operador responsável por um runtime durável
**Quero** aplicar retenção, compactação e descarte por categoria
**Para** limitar crescimento sem comprometer auditoria, privacidade ou recovery ativo.

## Acceptance Criteria

1. A política distingue `input`, `log`, `proposal`, `failure`, `artifact`, `decision` e `approved_evidence`, com prazo, ação, owner, razão e override auditável por categoria.
2. Configuração e defaults vivem em `runtime-governance.yaml`, passam pelo schema versionado e falham fechado quando inválidos.
3. Job ativo, lease vigente, retry elegível, decisão pendente e evidência sob preservação explícita nunca são removidos ou compactados de forma destrutiva.
4. Toda execução inicia em `dry-run` e retorna contagens agregadas por categoria, motivo e ação antes de aceitar mutação.
5. Aplicar a mesma janela mais de uma vez é idempotente; o audit trail registra IDs opacos, categoria, regra e resultado, sem payload, segredo, PII ou path absoluto.
6. A migration e o adapter preservam RLS/grants backend-only, possuem rollback documentado e passam em pgTAP, `db lint` e recovery de jobs protegidos no Supabase local.

## Tasks

- [x] Medir volume/idade por categoria e confirmar que nenhum PR aberto cobre a story.
- [x] Congelar schema, fixtures de clock e testes de proteção antes da implementação.
- [x] Criar a migration com Supabase CLI e implementar dry-run/apply dentro da File List aprovada.
- [x] Executar pgTAP, `db lint`, testes unitários, idempotência e recovery de job protegido.
- [x] Registrar comparação sanitizada, File List real e handoff ao quality gate.

## File List proposta

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/supabase/migrations/*evidence-retention*.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention.sql`
- `docs/architecture/evidence-retention.md`
- `docs/stories/epic-18/STORY-18.W2.1-evidence-retention-policy.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.1.md`

## Dev Notes

- A story consome o journal append-efficient concluído em `18.W1.3`; não reabre o desenho de CAS terminal, lease ownership ou retry durável.
- Use `apps/academia-lendaria-ads-studio/supabase/` como raiz Supabase. A migration deve ser criada pelo CLI, não por filename inventado durante o desenvolvimento.
- RLS permanece ativa e roles de cliente não recebem autoridade de purge. Views novas devem ser `security_invoker`; funções privilegiadas ficam fora de schema exposto e com grants mínimos.
- `deploy_type: none`: esta story valida migration, rollback, advisors/lint e pgTAP no Supabase local. Aplicação em ambiente remoto exige autorização e handoff separados.
- `runtime-governance.yaml` é arquivo compartilhado na W2; o DAG sequencial impede escrita concorrente com `18.W2.2` e `18.W2.3`.
- A evidência usa dados sintéticos e somente medidas agregadas; nenhum payload real pode entrar no repositório.

## Executor Assignment

```yaml
executor: "@data-engineer"
quality_gate: "@architect"
quality_gate_tools: ["supabase-local", "pgTAP", "db-lint", "tests", "migration-review"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Dry-run e apply em fixtures por categoria.
- Clock control e idempotência.
- Recovery de job protegido após purge.
- Supabase local: migration forward/rollback, pgTAP, RLS/grants e `db lint`.

## Stop Conditions

- Política não tiver owner/razão/override auditável.
- Purge tocar artefato aprovado sem regra explícita.
- Implementação exigir `service_role` no frontend ou liberar purge para `anon`/`authenticated`.

## Dev Agent Record

### Implementação

- Contrato test-first congelado no commit `027c2c8`.
- Loader fail-closed do YAML versionado e adapter backend-only implementados.
- Migration criada pelo Supabase CLI com dry-run/apply, holds, audit opaco e
  proteções de lifecycle/recovery.
- Benchmark sintético de 10.000 jobs: dry-run em 451,042 ms, com rollback.
- Remediação do QG Round 1 separa preview, aprovação e consumo; persiste a
  identidade do preview, rechecagens atômicas e resultado real idempotente.
- `retry_eligible_until` tornou a janela de retry autoritativa no banco e no
  adapter; vínculo de review usa `skill_runs.input_snapshot.jobId`.
- Remediação do QG Round 2 removeu a serialização advisory global: lifecycle e
  apply agora compartilham row locks por entidade em ordem determinística.
- Retry terminal virou RPC atômico no relógio do banco; todos os cutoffs são
  revalidados no DML final e existe down migration executável com assertions.

### File List real

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715053147_evidence_retention_policy.sql`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715060237_evidence_retention_qg_hardening.sql`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715064215_evidence_retention_qg2_hardening.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/evidence_retention_qg2.sql`
- `apps/academia-lendaria-ads-studio/supabase/benchmarks/evidence_retention.sql`
- `apps/academia-lendaria-ads-studio/supabase/benchmarks/evidence_retention_concurrency.sql`
- `apps/academia-lendaria-ads-studio/supabase/benchmarks/evidence_retention_lifecycle_concurrency.sql`
- `apps/academia-lendaria-ads-studio/supabase/rollbacks/20260715053147_evidence_retention.down.sql`
- `docs/architecture/evidence-retention.md`
- `docs/stories/epic-18/STORY-18.W2.1-evidence-retention-policy.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.1.md`

### Handoff

- Executor: `@data-engineer`.
- Quality Gate independente: Round 3 aprovado por `@architect` com 98/100 e
  alta confiança.
- Próxima fase autorizada: fan-in da wave por `@devops`.
- Deploy: skipped (`deploy_type: none`).

## QA Results

- Round 1 independente: `FAIL`, com remediação requerida em autoridade de
  `service_role`, vínculo job/run, proteção de evidência aprovada, protocolo
  dry-run-first, granularidade do journal, atomicidade e harnesses operacionais.
- Remediação implementada e validada pelo executor antes do Round 2.
- Round 2 independente: `FAIL`, com blockers em grants efetivos, lock global,
  clock do retry, revalidação temporal e rollback não executável.
- Blockers do Round 2 remediados e validados pelo executor.
- Round 3 independente: `PASS`, score 98/100, alta confiança e nenhum finding
  bloqueante. AC1-AC6 e stop conditions foram aprovados; story encerrada como
  `Done`.
- Duas tentativas intermediárias de `supabase db reset --local` reaplicaram as
  migrations, mas receberam 502 transitório no restart dos containers. Após
  `supabase stop/start`, o reset completo, 195 pgTAP e `db lint` passaram; o
  evento foi classificado como não bloqueante e sem impacto no schema.

## Change Log

- 2026-07-15: contrato materializado para APP-18 W2; escopo Supabase corrigido e dispatch sequencial autorizado.
- 2026-07-15: política, migration, adapter, testes e evidência implementados; story movida para `InReview`.
- 2026-07-15: findings do QG Round 1 remediados; adversarial, concorrência,
  benchmark e rollback materializados; QG Round 2 solicitado.
- 2026-07-15: blockers do QG Round 2 remediados com row locks por entidade,
  retry DB-clock, cutoffs finais e down executável; QG Round 3 solicitado.
- 2026-07-15: QG Round 3 PASS 98/100 com alta confiança; 502 transitório do
  restart local isolado por reset subsequente verde; story encerrada como Done e
  entregue ao fan-in `@devops`.
