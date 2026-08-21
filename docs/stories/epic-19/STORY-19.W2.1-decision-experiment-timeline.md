---
status: Draft
story_id: "19.W2.1"
title: "Timeline de experimentos e decisões"
epic: 19
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["19.W1.1", "APP-17.W2.1", "PUB-17.W2.2"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/experiment-timeline.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/experiment-timeline.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/decision-timeline.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/decision-timeline.test.tsx"
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx"
  - "docs/stories/epic-19/**"
---

# STORY-19.W2.1 - Timeline de experimentos e decisões

## Objetivo

Conectar hipótese, decisão, ação humana e resultado observado em uma timeline por campanha e criativo.

## Acceptance Criteria

1. Cada ciclo referencia hipótese, alavanca, sucesso, reversão, decisão e janela.
2. Ação humana é registrada como evento, nunca inferida de recomendação.
3. Resultado usa os quatro vereditos públicos e mantém evidência inconclusiva.
4. Versões e correções não apagam decisões anteriores.
5. Operador navega da timeline para semana, artefato e campanha.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/experiment-timeline.ts`
- `apps/academia-lendaria-ads-studio/src/lib/experiment-timeline.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/decision-timeline.tsx`
- `apps/academia-lendaria-ads-studio/src/components/decision-timeline.test.tsx`
- `apps/academia-lendaria-ads-studio/server/artifact-approval.ts`
- `apps/academia-lendaria-ads-studio/src/routes/projects/$projectId/weeks.tsx`
- `docs/stories/epic-19/**`

## Validação

- Unitários de ciclo e versionamento.
- Integração eventos/ledger.
- Browser com ciclos mixed-state.

## Stop Conditions

- Timeline converter recomendação em ação executada.
- Correção sobrescrever decisão histórica.

