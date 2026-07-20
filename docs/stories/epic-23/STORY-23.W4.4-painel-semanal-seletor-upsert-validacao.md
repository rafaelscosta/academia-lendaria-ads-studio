---
status: Ready
story_id: "23.W4.4"
title: "Painel semanal: seletor, upsert, validação, decisão, timezone e cache"
epic: 23
wave: "W4"
master_plan_ref: "AH-18"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W4.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-campaigns.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/dashboard.tsx"
  - "apps/academia-lendaria-ads-studio/src/stores/**"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["4.2", "4.4", "4.5", "4.6", "4.7", "4.10", "4.11", "4.12"]
post_pilot: false
---

# STORY-23.W4.4 — Painel semanal: seletor, upsert, validação, decisão, timezone e cache

> **Status:** Ready
> **Estimated effort:** 8h
> **Depends on:** 23.W4.3
> **Master plan:** AH-18 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 4.2, 4.4, 4.5, 4.6, 4.7, 4.10, 4.11, 4.12

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Ready |
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W4.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-18 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Seletor de semana + confirmação de overwrite; upsert estável de artefatos; validações Real/fonte/CPA; decisão imutável sem reopen; timezone correto; cache central de campanhas; import valida campaignId.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] UI permite escolher weekStart (ex. semana anterior) e pede confirmação antes de sobrescrever painel existente.
2. [ ] Reconfirmar leitura/diagnóstico não duplica artefato (upsert por campaignId+weekStart+tipo).
3. [ ] Confirmar leitura desabilitado sem métricas; Real exige Fonte; CPA segue salvaguarda análoga ao ROAS.
4. [ ] Após decisão de alavanca, botões desabilitados até reopen explícito; teste cobre 2ª decisão.
5. [ ] mondayOf não desloca o dia em UTC-3 à noite.
6. [ ] Campanhas vêm de cache/store compartilhado entre telas.
7. [ ] Import de painel rejeita ou religa campaignId órfão com erro claro.

## Tasks

- [ ] Week selector UX.
- [ ] upsertArtifact paths.
- [ ] Validation rules.
- [ ] Decision lock.
- [ ] Timezone fix.
- [ ] Campaign cache.
- [ ] Import validation.

## Dev Notes

Não implementar Meta API.

### Fora de escopo

- 4.8 copy Meta (W4.5).
- 4.13 product policy (W6.2).

### Rollback

Reverter weekly-panel e store changes.

## Testes requeridos

- weekly-panel unit matrix.
- store upsert.
- timezone fixture America/Sao_Paulo.

## Riscos

- Effort no limite — se estourar, fatiar timezone/cache em follow-up com @po.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/lib/weekly-panel.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-campaigns.tsx`
- `apps/academia-lendaria-ads-studio/src/components/dashboard.tsx`
- `apps/academia-lendaria-ads-studio/src/stores/**`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## QA Results

```yaml
qa_results:
  story_id: "23.W4.4"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@qa"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.4"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@qa"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
