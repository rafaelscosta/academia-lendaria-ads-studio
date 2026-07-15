---
status: Draft
story_id: "18.W2.1"
title: "Política de retenção de jobs e evidências"
epic: 18
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@data-engineer"
quality_gate: "@architect"
depends_on: ["18.W1.3"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "supabase/migrations/**"
  - "docs/architecture/evidence-retention.md"
  - "docs/stories/epic-18/**"
---

# STORY-18.W2.1 - Política de retenção de jobs e evidências

## Objetivo

Definir retenção, compactação e descarte por categoria sem comprometer auditoria ou recovery ativo.

## Acceptance Criteria

1. Categorias distinguem input, logs, proposal, falha, artefato, decisão e evidência aprovada.
2. Prazos e ações são configuração validada com defaults documentados.
3. Job ativo, retry elegível e evidência legalmente preservada não são removidos.
4. Dry-run lista impacto antes de qualquer mutação.
5. Purge é idempotente, auditável e não inclui payload sensível no log.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `supabase/migrations/**`
- `docs/architecture/evidence-retention.md`
- `docs/stories/epic-18/**`

## Validação

- Dry-run e apply em fixtures por categoria.
- Clock control e idempotência.
- Recovery de job protegido após purge.

## Stop Conditions

- Política não tiver owner/razão/override auditável.
- Purge tocar artefato aprovado sem regra explícita.

