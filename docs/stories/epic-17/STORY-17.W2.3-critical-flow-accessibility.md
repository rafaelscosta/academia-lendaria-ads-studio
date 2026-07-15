---
status: Draft
story_id: "17.W2.3"
title: "Acessibilidade dos fluxos críticos"
epic: 17
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@ux-design-expert"
quality_gate: "@qa"
depends_on: ["17.W1.2", "17.W2.1"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts"
  - "docs/stories/epic-17/**"
---

# STORY-17.W2.3 - Acessibilidade dos fluxos críticos

## Objetivo

Garantir que briefing, jornada, revisão e semanas sejam operáveis por teclado e tecnologias assistivas.

## Acceptance Criteria

1. Labels apontam para controles focáveis e nomes acessíveis são estáveis.
2. Ordem de foco acompanha a ordem visual e modais restauram foco.
3. Estados de loading, erro, bloqueio e sucesso são anunciados semanticamente.
4. Fluxos críticos passam checks automatizados e roteiro manual de teclado.
5. Desktop 1440x1000 e mobile 390x844 não perdem ação ou contexto.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts`
- `docs/stories/epic-17/**`

## Validação

- Testing Library por role/name.
- Automação axe ou equivalente aprovado pelo repo.
- Roteiro manual de teclado e screenshots.

## Stop Conditions

- Correção visual reduzir informação ou ação existente.
- Teste depender somente de screenshot.

