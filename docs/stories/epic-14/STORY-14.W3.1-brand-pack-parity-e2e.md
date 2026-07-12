---
status: Done
story_id: "14.W3.1"
title: "Paridade e evidencia ponta a ponta do Brand Pack"
epic: 14
wave: "W3"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@qa"
depends_on: ["14.W2.1", "14.W2.2"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-14-brand-pack-onboarding.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/epic-14-runner-probe.ts"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-14/**"
  - "docs/stories/epic-14/EPIC-14-EVIDENCE.md"
---

# STORY-14.W3.1 - Paridade e evidencia ponta a ponta do Brand Pack

## Acceptance Criteria

1. Fluxo Playwright cria, revisa, salva e seleciona pack em projeto real local.
2. O pack salvo passa no doctor e no builder CLI em execucao limpa.
3. Runner consome o pack sem identidade default e sem vazamento de path.
4. Screenshots desktop/mobile, logs e hashes ficam versionados e reproduziveis.
5. Build, typecheck, lint e suites afetadas passam; lacunas restantes sao registradas.

## Tasks

- [x] Criar fixture de DESIGN.md e projeto isolado.
- [x] Executar fluxo real no navegador com recuperacao.
- [x] Provar doctor, CLI e runner com o pack salvo.
- [x] Rodar gates de engenharia e privacy scan.
- [x] Consolidar evidencias e estado final do epic.

## File List

- `apps/academia-lendaria-ads-studio/e2e/epic-14-brand-pack-onboarding.mjs`
- `apps/academia-lendaria-ads-studio/e2e/epic-14-runner-probe.ts`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-14/brand-pack-desktop.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-14/brand-pack-mobile.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-14/run.json`
- `docs/stories/epic-14/EPIC-14-EVIDENCE.md`

## QA Record

- Playwright PASS em 1440x1000 e 390x844.
- Novo contexto retomou a configuracao persistida.
- Doctor, CLI e runner aprovaram o pack salvo.
- 96 testes Python e 550 testes JS/TS passaram; 5 testes preexistentes ficaram skipped.
