---
status: Draft
story_id: "18.W3.1"
title: "Gate de escala, recovery e segurança"
epic: 18
wave: "W3"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
depends_on: ["18.W1.1", "18.W1.2", "18.W1.3", "18.W2.1", "18.W2.2", "18.W2.3"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts"
  - "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/**"
  - ".github/workflows/quality.yml"
  - "docs/stories/epic-18/EPIC-18-EVIDENCE.md"
  - "docs/stories/epic-18/epic-18-state.json"
---

# STORY-18.W3.1 - Gate de escala, recovery e segurança

## Objetivo

Provar que o runtime suporta crescimento e falhas controladas sem regressão de corretude, privacidade ou UX.

## Acceptance Criteria

1. Cenários de volume usam thresholds aprovados após baseline, registrados em configuração.
2. Carga cobre projetos, campanhas, artefatos, jobs e eventos.
3. Fault injection cobre perda de stream, restart, lease race, conflito e banco degradado.
4. Scan confirma ausência de secrets, PII e paths em evidências exportadas.
5. Suites completas, build e quality gate passam localmente e em CI quando disponível.
6. Architect e QA registram PASS/FAIL com blockers residuais.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts`
- `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/**`
- `.github/workflows/quality.yml`
- `docs/stories/epic-18/EPIC-18-EVIDENCE.md`
- `docs/stories/epic-18/epic-18-state.json`

## Validação

- Load gate reproduzível.
- Fault injection.
- Suites unitárias/integração/E2E.
- Scan de privacidade e observabilidade.

## Stop Conditions

- Baseline ou thresholds não aprovados.
- CI externo bloqueado sem gate local equivalente documentado.

