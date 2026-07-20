---
status: Ready
story_id: "23.W4.3"
title: "Escopo de campaignId no contexto do painel de tráfego"
epic: 23
wave: "W4"
master_plan_ref: "AH-17"
master_phase: "AUDIT-HARDENING"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/traffic-panel.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/monitor-alerts.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["4.3"]
post_pilot: false
---

# STORY-23.W4.3 — Escopo de campaignId no contexto do painel de tráfego

> **Status:** Ready
> **Estimated effort:** 4h
> **Depends on:** 23.W1.4
> **Master plan:** AH-17 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 4.3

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
| **Effort** | 4h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-17 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Filtrar buildTrafficPanelContext por campaignId (padrão monitor-alerts path.includes) para não misturar artefatos de campanhas no mesmo projeto.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] buildTrafficPanelContext aceita campaignId e filtra artefatos.
2. [ ] Diagnosticador e jornada de skill de tráfego passam campaignId.
3. [ ] Teste com 2 campanhas prova ausência de merge cruzado.

## Tasks

- [ ] API filter.
- [ ] Wire callers.
- [ ] Tests.

## Dev Notes

Padrão já existe em monitor-alerts.ts:60-69.

### Fora de escopo

- Week selector (W4.4).

### Rollback

Remover parâmetro; merge antigo.

## Testes requeridos

- traffic-panel unit two-campaign.

## Riscos

- Skills sem campaignId no path — alinhar com W1.4.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/lib/traffic-panel.ts`
- `apps/academia-lendaria-ads-studio/src/lib/monitor-alerts.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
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
  story_id: "23.W4.3"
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
  story_id: "23.W4.3"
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
