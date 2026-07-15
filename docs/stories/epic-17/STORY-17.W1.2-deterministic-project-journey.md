---
status: Draft
story_id: "17.W1.2"
title: "Jornada e próxima skill determinísticas"
epic: 17
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["17.W1.1", "PUB-16.W2.3"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx"
  - "docs/stories/epic-17/**"
---

# STORY-17.W1.2 - Jornada e próxima skill determinísticas

## Objetivo

Exibir no Studio o mesmo estado e próxima skill calculados pelos contratos públicos.

## Acceptance Criteria

1. Status do Studio usa catálogo, unlock rules, ProjectBrief e artefatos verificados.
2. A mesma fixture produz o mesmo estado no público, CLI e painel.
3. A UI explica requisitos atendidos, ausentes e não aplicáveis.
4. Skill concluída por CLI aparece concluída após refresh sem rerun.
5. Empate de prioridade é estável e coberto por teste.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `docs/stories/epic-17/**`

## Validação

- Contract tests contra fixtures públicas.
- Unitários de status e prioridade.
- Reload com artefato criado fora do painel.

## Stop Conditions

- Painel precisar manter regra de unlock própria.
- Resultado contradizer `status-funil` para a mesma fixture.

