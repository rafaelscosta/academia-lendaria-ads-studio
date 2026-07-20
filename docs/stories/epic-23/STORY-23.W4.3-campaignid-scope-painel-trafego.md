---
status: Done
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
hill_phase: done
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

> **Status:** Done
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
| **Status** | Done |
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

1. [x] buildTrafficPanelContext aceita campaignId e filtra artefatos.
2. [x] Diagnosticador e jornada de skill de tráfego passam campaignId.
3. [x] Teste com 2 campanhas prova ausência de merge cruzado.

## Tasks

- [x] API filter.
- [x] Wire callers.
- [x] Tests.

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

Grok 4.5 (supervised sinkra-full-cycle / wave-execute W4 · AUTH-1 local)

### Debug Log References

- `npx vitest run src/lib/traffic-panel.test.ts src/lib/monitor-alerts.test.ts src/lib/traffic-workflow.test.ts` → 12/12 PASS
- `npx tsc -b` → exit 0
- `git merge-base --is-ancestor 380000b8ab18d9c94e16638869330a907b17eeea HEAD` → BASE_OK
- Fan-in dep: `23.W1.4` Done no `epic-23-state.json`

### Completion Notes List

- `buildTrafficPanelContext(artifacts, campaignId?)` filtra com o padrão `path.includes(\`/${campaignId}/\`)` (espelho de monitor-alerts).
- Helper compartilhado `artifactPathBelongsToCampaign` usado por traffic-panel e monitor-alerts.
- `project-weeks` (Diagnosticador) passa `selected.campaignId`.
- `project-journey` resolve campaignId via path `generated/squad-trafego/{id}/…` ou plan do projeto e passa para panel + workflow scope.
- Teste two-campaign prova ausência de merge cruzado (AC3).
- HB-META-ADS-ADR / demais HBs intactos; sem push/PR/deploy.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/src/lib/traffic-panel.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/traffic-panel.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/monitor-alerts.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx` | MODIFY |
| `docs/stories/epic-23/STORY-23.W4.3-campaignid-scope-painel-trafego.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W4.3 only, no close) |
| `docs/qa/gates/23.W4.3-campaignid-scope-painel-trafego.yml` | ADD (no review) |

## QA Results

```yaml
qa_results:
  story_id: "23.W4.3"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T02:50:00Z"
  gate_file: "docs/qa/gates/23.W4.3-campaignid-scope-painel-trafego.yml"
  commit_sha: "2982a1f46dc3eba6dfffd15d7cef2e004901631f"
  notes: >
    AC1–AC3 verified on disk. Two-campaign unit isolation PASS.
    OBS-1 low: traffic-workflow remains unscoped API (out of file_scope);
    journey pre-filters. L2 status InProgress (not Done). HBs intact.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.3"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T02:50:00Z"
  tools_executed:
    - "npm ci"
    - "vitest traffic-panel + monitor-alerts + traffic-workflow"
    - "tsc -b"
    - "git diff --check"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @dev (Grok) | Implement campaignId scope on traffic panel + wire weeks/journey; two-campaign unit test; status InProgress. |
| 2026-07-20 | @qa (Grok) | QG PASS (95) — AC1–AC3 verified; gate file written; L2 status remains InProgress. |
| 2026-07-20 | @po (Grok) | Close: status→Done, hill_phase→done; CHK-8 SKIP (deploy none); CHK-13 PASS; HBs preserved OPEN. |
