---
status: Draft
story_id: "19.W3.2"
title: "Gate ponta a ponta com dados reais sanitizados"
epic: 19
wave: "W3"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
depends_on: ["19.W3.1", "APP-18.W3.1", "PUB-17.W3.2"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-19-data-loop.spec.ts"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/data-loop/**"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-19/**"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "docs/stories/epic-19/EPIC-19-EVIDENCE.md"
  - "docs/stories/epic-19/epic-19-state.json"
---

# STORY-19.W3.2 - Gate ponta a ponta com dados reais sanitizados

## Objetivo

Provar o ciclo plano -> semanas -> leitura -> diagnóstico -> decisão -> resultado com dados reais sanitizados.

## Acceptance Criteria

1. Dataset possui ao menos três semanas, revisão, gap e fonte divergente.
2. Fluxo importa, persiste, consulta, exibe e decide sem intervenção técnica.
3. Reload/restart preservam ledger, filtros e timeline.
4. Scan confirma ausência de PII, secrets, paths e IDs privados não sanitizados.
5. Nenhuma chamada mutável à Meta ocorre.
6. PO, Architect e QA registram veredito e blockers.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/e2e/epic-19-data-loop.spec.ts`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/data-loop/**`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-19/**`
- `apps/academia-lendaria-ads-studio/package.json`
- `docs/stories/epic-19/EPIC-19-EVIDENCE.md`
- `docs/stories/epic-19/epic-19-state.json`

## Validação

- Playwright desktop/mobile em build.
- Restart controlado.
- Scan de privacidade e rede.
- Comparação com outputs públicos da Aula 4.

## Stop Conditions

- Dataset não tiver autorização ou sanitização comprovável.
- Gate depender de mutação real em plataforma.

