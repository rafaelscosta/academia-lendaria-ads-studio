---
status: Draft
story_id: "17.W3.1"
title: "E2E integrado da jornada do aluno"
epic: 17
wave: "W3"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
depends_on: ["17.W2.2", "17.W2.3"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  - "apps/academia-lendaria-ads-studio/playwright.config.ts"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/**"
  - "docs/stories/epic-17/**"
---

# STORY-17.W3.1 - E2E integrado da jornada do aluno

## Objetivo

Provar em uma única suíte a jornada novo projeto até decisão semanal em desktop e mobile.

## Acceptance Criteria

1. Cobre criação/import, briefing, próxima skill, execução, artefato, revisão, campanha e semana.
2. Exercita reload, retry, cancelamento e restart em pontos definidos.
3. Roda contra build de produção e dependências locais documentadas.
4. Evidência registra versões e IDs sanitizados, sem segredo ou path absoluto.
5. A suíte entra no comando E2E padrão, não apenas em script isolado.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts`
- `apps/academia-lendaria-ads-studio/playwright.config.ts`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/**`
- `docs/stories/epic-17/**`

## Validação

- Playwright desktop/mobile.
- Build web e server.
- Evidência reproduzível em checkout limpo.

## Stop Conditions

- Fluxo precisar de assistência de desenvolvimento para passar.
- E2E usar bypass que não existe no produto suportado.

