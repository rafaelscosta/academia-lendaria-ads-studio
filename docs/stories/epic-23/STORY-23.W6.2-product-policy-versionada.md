---
status: Done
story_id: "23.W6.2"
title: "Camada de product policy versionada"
epic: 23
wave: "W6"
master_plan_ref: "AH-27"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/data/**"
  - "apps/academia-lendaria-ads-studio/src/lib/campaign-plan.ts"
  - "apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx"
  - "apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["7.5", "4.13"]
post_pilot: false
---

# STORY-23.W6.2 — Camada de product policy versionada

> **Status:** Done
> **Estimated effort:** 6h
> **Depends on:** 23.W1.1
> **Master plan:** AH-27 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.5, 4.13

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | 23.W1.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-27 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Extrair verba mínima, público default, nº finalistas e literais de negócio para arquivo de política versionado consumido pela UI e injetável no contexto das skills.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Uma única fonte de product policy para R$20/dia e literais 4.13.
2. [x] UI e campaign-plan leem a mesma policy.
3. [x] Documentado como evoluir a policy sem editar 3 arquivos.

## Tasks

- [x] Criar policy yaml/json+schema.
- [x] Substituir literais.
- [x] Tests.

## Dev Notes

Padrão runtime-governance.yaml é referência.

### Fora de escopo

- Workflow steps data-driven (W6.3).

### Rollback

Restaurar literais.

## Testes requeridos

- Policy load unit.
- campaign-plan uses policy.

## Riscos

- Over-abstraction — manter policy mínima.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/data/**`
- `apps/academia-lendaria-ads-studio/src/lib/campaign-plan.ts`
- `apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx`
- `apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-wave-execute · Mode 8 · no subagents)

### Debug Log References

- Fan-in base: `c39d2baa9721158afebcaaf7dcfba8a28437e88d` (W6 PO validate tip; supersedes W5 `db01a5b` on branch)
- `npm test -- src/lib/product-policy.test.ts src/lib/campaign-plan.test.ts src/lib/traffic-workflow.test.ts` → 13 passed
- `npx tsc -p tsconfig.app.json --noEmit` → exit 0
- `git diff --check` → clean

### Completion Notes List

- Created versioned product policy YAML + JSON Schema under `apps/.../data/` (runtime-governance pattern).
- Loader `src/lib/product-policy.ts` fail-closed parse; `PRODUCT_POLICY` shared by UI + campaign-plan + traffic-workflow.
- Replaced hardcoded R$20/day, finalist 2–3 window, audience "Amplo/frio + Advantage+", and related messages.
- Evolution documented in YAML header (edit one file; do not re-hardcode in 3 consumers).
- HBs preserved OPEN / BLOCKED_UNTIL_W7_2_GO. AUTH-1: no remote mutations.

### File List

- `apps/academia-lendaria-ads-studio/data/product-policy.yaml` (ADD)
- `apps/academia-lendaria-ads-studio/data/product-policy.schema.json` (ADD)
- `apps/academia-lendaria-ads-studio/src/lib/product-policy.ts` (ADD)
- `apps/academia-lendaria-ads-studio/src/lib/product-policy.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/src/lib/campaign-plan.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/campaign-plan.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/traffic-workflow.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx` (MODIFY)
- `docs/stories/epic-23/STORY-23.W6.2-product-policy-versionada.md` (MODIFY)

## QA Results

```yaml
qa_results:
  story_id: "23.W6.2"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-20T04:46:00Z"
  gate_file: "docs/qa/gates/23.W6.2-product-policy-versionada.yml"
  tests:
    - "npm test -- product-policy + campaign-plan + traffic-workflow → 13 passed"
    - "tsc -p tsconfig.app.json --noEmit → exit 0"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W6.2"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-20T04:46:00Z"
  tools_executed:
    - "vitest product-policy/campaign-plan/traffic-workflow (13 passed)"
    - "tsc app (exit 0)"
    - "git diff --check (clean)"
    - "scope/hardcode/HB/AUTH-1 inspection"
  gate_file: "docs/qa/gates/23.W6.2-product-policy-versionada.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
| 2026-07-20 | @dev (Grok) | Product policy YAML+schema+loader; literals replaced; unit tests 13/13; status InProgress. |
| 2026-07-20 | @architect (Grok) | QG PASS (94): ACs 1–3 verified; gate file written; no scope/HB violations. |
| 2026-07-20 | @po (Grok) | Close: status→Done; epic-23-state node Done; deploy skipped; HBs intact; AUTH-1. |
