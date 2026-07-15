---
status: Draft
story_id: "18.W2.3"
title: "Composition root modular e observável"
epic: 18
wave: "W2"
task_mode: REFATORAR
cli: codex
executor: "@architect"
quality_gate: "@qa"
depends_on: ["18.W1.1", "18.W1.2", "18.W2.1"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/start.ts"
  - "apps/academia-lendaria-ads-studio/server/composition/**"
  - "apps/academia-lendaria-ads-studio/server/observability/**"
  - "apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "docs/architecture/runtime-composition.md"
  - "docs/stories/epic-18/**"
---

# STORY-18.W2.3 - Composition root modular e observável

## Objetivo

Separar montagem de rotas, jobs, stores e lifecycle sem mudar contratos públicos e adicionar observabilidade correlacionada.

## Acceptance Criteria

1. `server/app.ts` delega módulos coesos com interfaces explícitas.
2. Rotas suportadas e guards permanecem cobertos por contract test.
3. Logs usam correlation IDs para request, job, project e artifact sem PII.
4. Métricas de query, stream, journal, erro e recovery têm nomes e origem documentados.
5. Módulos não importam implementação concreta de store fora do composition root.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/start.ts`
- `apps/academia-lendaria-ads-studio/server/composition/**`
- `apps/academia-lendaria-ads-studio/server/observability/**`
- `apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `docs/architecture/runtime-composition.md`
- `docs/stories/epic-18/**`

## Validação

- Contract tests de rotas/guards.
- Unitários do composition root.
- Smoke de startup/shutdown/recovery com logs correlacionados.

## Stop Conditions

- Refactor alterar API sem story de migração.
- Módulo criar dependência circular ou bypass de auth.

