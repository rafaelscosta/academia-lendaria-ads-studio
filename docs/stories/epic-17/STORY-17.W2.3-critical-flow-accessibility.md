---
status: InProgress
story_id: "17.W2.3"
title: "Acessibilidade dos fluxos críticos"
epic: 17
wave: "W2"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
confidence_level: know-how
involves_ui: true
task_mode: EXECUTAR
cli: codex
executor: "@ux-design-expert"
quality_gate: "@qa"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W1.2", "17.W2.1"]
consumes_artifacts_of: ["17.W1.2", "17.W2.1"]
entity_input:
  entity_type: "CriticalStudentFlows"
  description: "Briefing, jornada, revisão e operação semanal funcionais, ainda sem gate integrado de acessibilidade."
  status_expected: "a11y-unverified"
entity_output:
  entity_type: "CriticalStudentFlows"
  description: "Fluxos críticos operáveis por teclado e tecnologia assistiva em desktop e mobile."
  status_expected: "a11y-verified"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts"
  - "docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.3.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts"
  - "docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md"
  - "docs/stories/epic-17/evidence/STORY-17.W2.3.md"
---

# STORY-17.W2.3 - Acessibilidade dos fluxos críticos

## Story

**Como** aluno que opera com teclado ou tecnologia assistiva
**Quero** executar briefing, jornada, revisão e semana sem barreiras
**Para** concluir as decisões críticas com contexto e feedback equivalentes.

## Acceptance Criteria

1. Labels apontam para controles focáveis e nomes acessíveis estáveis; nenhum controle crítico depende só de ícone, cor ou posição.
2. Ordem de foco acompanha a ordem visual, modais/overlays confinam e restauram foco e nenhuma ação fica inacessível por teclado.
3. Loading, erro, bloqueio, conflito, progresso e sucesso são anunciados semanticamente sem produzir anúncios duplicados em re-render/reconexão.
4. Fluxos críticos passam Testing Library por role/name, axe (ou equivalente aprovado) e roteiro manual de teclado documentado.
5. Desktop 1440x1000 e mobile 390x844 preservam ação, contexto, zoom/reflow e alvo mínimo sem scroll bidimensional no fluxo principal.
6. Correções preservam semântica e contratos da jornada/timeline de `17.W1.2` e `17.W2.1`; screenshot isolado não é evidência suficiente.

## Tasks

- [x] Confirmar `17.W2.1` como `Done`, baseline e ausência de PR aberto equivalente.
- [ ] Congelar testes RED por role/name, foco, live regions e viewport.
- [ ] Implementar correções dentro da File List aprovada sem reduzir informação ou ação.
- [ ] Rodar unitários, axe/equivalente, E2E e roteiro manual desktop/mobile.
- [ ] Registrar evidência sanitizada e File List real; manter epic state reservado ao fan-in.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/briefing/$sectionId.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/journey.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx`
- `apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts`
- `docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.3.md`

## Dev Notes

- O dispatch inicia somente depois de `17.W2.1` ficar `Done`; a timeline criada ali faz parte do fluxo crítico.
- Prefira semântica nativa e queries por role/name; atributos ARIA não substituem controles nativos.
- Screenshots complementam, mas não substituem, checks automatizados e roteiro manual de teclado.
- `deploy_type: none`; nenhum dado de operador real é necessário.

## Executor Assignment

```yaml
executor: "@ux-design-expert"
quality_gate: "@qa"
quality_gate_tools: ["testing-library", "axe", "keyboard-script", "viewport-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Testing Library por role/name e foco.
- Automação axe ou equivalente aprovado pelo repo.
- Roteiro manual de teclado e viewports 1440x1000/390x844.

## Stop Conditions

- Correção visual reduzir informação, ação ou rastreabilidade existente.
- Teste depender somente de screenshot ou seletor de classe.
- Dependência `17.W2.1` não estar `Done`.

## Dev Agent Record

### Preflight

- Baseline de integração privado: `1bd61dcb4cf67cc17e2e7163bc86b5900fd7c27b`.
- Dependências `17.W1.2` e `17.W2.1` confirmadas como `Done`.
- PR aberta #6 inspecionada; cobre CI/runtime privado e não contém os fluxos ou
  arquivos de acessibilidade desta story.
- Branch isolada: `wave/17-w2/story-17.W2.3`; nenhum fan-in, push, PR ou deploy.

## QA Results

Preencher pelo quality gate independente.

## Change Log

- 2026-07-15: contrato materializado para APP-17 W2; acessibilidade, viewports, gates e dependências tornados explícitos.
