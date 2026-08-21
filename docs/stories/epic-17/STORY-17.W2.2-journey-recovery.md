---
status: Draft
story_id: "17.W2.2"
title: "Recovery da jornada operacional"
epic: 17
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["17.W1.2", "17.W2.1", "APP-18.W1.2"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "docs/stories/epic-17/**"
---

# STORY-17.W2.2 - Recovery da jornada operacional

## Objetivo

Recuperar a jornada após reload, retry, cancelamento, restart e conflito de versão sem estado visual enganoso.

## Acceptance Criteria

1. Reload reidrata estado autoritativo e não revive job terminal.
2. Retry cria tentativa rastreável e não sobrescreve artefato aprovado.
3. Cancelamento confirmado no journal aparece uma única vez.
4. Restart recupera somente jobs elegíveis e reconecta eventos sem duplicação.
5. Conflito de revisão oferece refresh ou nova versão, nunca overwrite silencioso.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx`
- `docs/stories/epic-17/**`

## Validação

- Fault injection nos cinco cenários.
- Integração store/event stream.
- Browser test com restart controlado.

## Stop Conditions

- Implementação reabrir transições terminais corrigidas pelo Plan 001.
- UI resolver conflito por last-write-wins.

