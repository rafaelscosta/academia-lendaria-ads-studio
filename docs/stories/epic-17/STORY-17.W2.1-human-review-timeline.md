---
status: Draft
story_id: "17.W2.1"
title: "Timeline de revisão e decisões humanas"
epic: 17
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["17.W1.1"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/server/artifact-approval.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/artifact-approval.ts"
  - "apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/monitor-alerts.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "docs/stories/epic-17/**"
---

# STORY-17.W2.1 - Timeline de revisão e decisões humanas

## Objetivo

Unificar propostas, aprovações, recusas, correções, alertas e decisões em uma timeline auditável por projeto.

## Acceptance Criteria

1. Eventos têm identidade, tipo, ator, timestamp, revisão e referência ao artefato/job.
2. A timeline ordena por tempo sem apagar eventos rejeitados ou superseded.
3. Payload exibido é mínimo e passa pela política de privacidade.
4. Aprovar, rejeitar e devolver para correção geram eventos distintos e idempotentes.
5. Operador consegue navegar do evento ao artefato ou execução autorizada.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/artifact-approval.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-approval.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/events.ts`
- `apps/academia-lendaria-ads-studio/src/lib/artifact-approval.ts`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx`
- `apps/academia-lendaria-ads-studio/src/components/monitor-alerts.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `docs/stories/epic-17/**`

## Validação

- Unitários de ordenação, idempotência e redaction.
- Integração aprovação/evento.
- Browser desktop/mobile com eventos mixed-state.

## Stop Conditions

- Timeline precisar armazenar proposal ou log bruto duplicado.
- Evento permitir inferir decisão humana inexistente.

