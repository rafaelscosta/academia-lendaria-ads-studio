---
status: Draft
story_id: "19.W2.2"
title: "Alavanca única com aprovação humana"
epic: 19
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@po"
depends_on: ["19.W1.2", "19.W2.1", "PUB-17.W2.2"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/diagnosis-decision.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/data/data-cockpit.yaml"
  - "docs/stories/epic-19/**"
---

# STORY-19.W2.2 - Alavanca única com aprovação humana

## Objetivo

Apresentar uma recomendação explicável de próxima alavanca e registrar aprovação, rejeição ou correção humana.

## Acceptance Criteria

1. Recomendação contém hipótese, evidência, critério de sucesso, reversão e incertezas.
2. Exatamente uma alavanca é proposta por ciclo.
3. Dados insuficientes produzem `pending` ou `not_measurable`.
4. Aprovação não publica nem altera campanha; apenas registra decisão.
5. Rejeição e correção permanecem na timeline.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.ts`
- `apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/diagnosis-decision.tsx`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/server/artifact-approval.ts`
- `apps/academia-lendaria-ads-studio/data/data-cockpit.yaml`
- `docs/stories/epic-19/**`

## Validação

- Golden recommendations e dados insuficientes.
- Teste de alavanca única.
- Integração approval/timeline sem chamada Meta.

## Stop Conditions

- Fluxo chamar API mutável da Meta.
- Modelo emitir decisão sem ação humana explícita.

