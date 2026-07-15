---
status: Draft
story_id: "19.W3.1"
title: "Cockpit de dados do projeto"
epic: 19
wave: "W3"
task_mode: IMPLEMENTAR
cli: codex
executor: "@ux-design-expert"
quality_gate: "@qa"
depends_on: ["19.W1.2", "19.W2.1", "19.W2.2"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/data.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/data-cockpit.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/data-quality-series.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/decision-timeline.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/diagnosis-decision.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-overview.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId.tsx"
  - "docs/stories/epic-19/**"
---

# STORY-19.W3.1 - Cockpit de dados do projeto

## Objetivo

Entregar uma superfície única para qualidade de dados, evolução, experimentos e próxima decisão.

## Acceptance Criteria

1. Overview mostra saúde dos dados antes de performance.
2. Filtros de período/campanha preservam URL ou estado retomável.
3. Séries, timeline e decisão compartilham o mesmo ledger/revisão.
4. Ações críticas têm labels, foco e estados de loading/erro acessíveis.
5. Desktop e mobile preservam contexto e drill-down.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/data.tsx`
- `apps/academia-lendaria-ads-studio/src/components/data-cockpit.tsx`
- `apps/academia-lendaria-ads-studio/src/components/data-quality-series.tsx`
- `apps/academia-lendaria-ads-studio/src/components/decision-timeline.tsx`
- `apps/academia-lendaria-ads-studio/src/components/diagnosis-decision.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-overview.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId.tsx`
- `docs/stories/epic-19/**`

## Validação

- Component tests por role/name.
- Browser desktop/mobile.
- Deep-link, reload e empty/error states.

## Stop Conditions

- Dashboard mascarar ausência de fonte com score agregado.
- Nova superfície duplicar estado fora do repository.

