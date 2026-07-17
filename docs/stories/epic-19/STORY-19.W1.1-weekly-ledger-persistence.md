---
status: Draft
story_id: "19.W1.1"
title: "Persistência e consulta do ledger semanal"
epic: 19
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@data-engineer"
quality_gate: "@architect"
depends_on: ["PUB-17.W1.2", "APP-18.W2.1"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/weekly-panel.test.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/weekly-ledger-repo.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/weekly-ledger-repo.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "supabase/migrations/**"
  - "apps/academia-lendaria-ads-studio/data/data-cockpit.yaml"
  - "docs/stories/epic-19/**"
---

# STORY-19.W1.1 - Persistência e consulta do ledger semanal

## Objetivo

Persistir o weekly ledger público com revisão, idempotência e consultas por projeto, campanha e período.

## Acceptance Criteria

1. Adapter valida schema e hash público antes de persistir.
2. Revisão nova preserva histórico e conflito falha fechado.
3. Queries suportam paginação e projeção sem carregar payloads pesados.
4. Tenant/workspace boundary é aplicado em toda leitura e escrita.
5. Migração e rollback funcionam com WeeklyPanels existentes.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts`
- `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.test.ts`
- `apps/academia-lendaria-ads-studio/server/lib/weekly-ledger-repo.ts`
- `apps/academia-lendaria-ads-studio/server/lib/weekly-ledger-repo.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `supabase/migrations/**`
- `apps/academia-lendaria-ads-studio/data/data-cockpit.yaml`
- `docs/stories/epic-19/**`

## Validação

- Contract tests com fixtures públicas.
- Integração Supabase local e RLS.
- Migração/rollback e paginação.

## Stop Conditions

- Persistência exigir fork do schema público.
- Query cruzar workspace ou depender de service-role no cliente.

