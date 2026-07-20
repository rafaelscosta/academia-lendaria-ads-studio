---
status: Done
story_id: "23.W6.1"
title: "Capabilities no catálogo em vez de listas de IDs"
epic: 23
wave: "W6"
master_plan_ref: "AH-26"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@architect"
quality_gate: "@dev"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "data/skill-catalog.json"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/**"
  - "apps/academia-lendaria-ads-studio/server/routed-skill-runner.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["7.3"]
post_pilot: false
hill_phase: done
---

# STORY-23.W6.1 — Capabilities no catálogo em vez de listas de IDs

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W1.1
> **Master plan:** AH-26 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.3

## Executor Assignment

```yaml
executor: "@architect"
quality_gate: "@dev"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 7h |
| **Executor** | @architect |
| **Quality Gate** | @dev |
| **depends_on** | 23.W1.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-26 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Declarar capabilities no catálogo e resolver adapters por capability, removendo listas hardcoded de skill IDs no servidor.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Catálogo expõe capabilities tipadas para skills afetadas.
2. [x] Server resolve comportamento por capability, não por array de IDs.
3. [x] Skill nova com capability existente não exige edit de listas no servidor.
4. [x] Re-pin contratos.

## Tasks

- [x] Schema capabilities.
- [x] Migrar callers.
- [x] Tests.
- [x] Re-pin.

## Dev Notes

Seams execution.mode já existem.

### Fora de escopo

- Product policy (W6.2).

### Rollback

Restaurar listas IDs.

## Testes requeridos

- Runner capability resolution unit.

## Riscos

- Compat com skills antigas — default capabilities.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `data/skill-catalog.json`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/**`
- `apps/academia-lendaria-ads-studio/server/routed-skill-runner.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-wave-execute / sinkra-full-cycle Mode 8 · sem subagentes)

### Debug Log References

- Fan-in base promovida: `c39d2baa9721158afebcaaf7dcfba8a28437e88d` (ff-only from `db01a5b`).
- `node scripts/generate-skill-catalog.mjs` → skill-catalog.ts regenerated (31 skills com `capabilities`).
- `node scripts/validate-skill-catalog.mjs` → OK (31 skills, 41 edges).
- `npx vitest run` skill-capabilities + routed-skill-runner + adapter + media-orchestrator → 16/16 pass.
- `npx vitest run` local-skill-runner + runtime-composition → 52/52 pass.
- `node scripts/generate-skill-catalog.contract-lock.test.mjs` → 2/2 pass.
- `npx tsc --noEmit` → exit 0.
- HBs intactos (OPEN / BLOCKED_UNTIL_W7_2_GO). AUTH-1 (sem push/PR).

### Completion Notes List

- Introduzido schema tipado `capabilities` em `data/contracts/skill-catalog.schema.json` (enum: external_research, media_intake, brand_design, visual_production, creative_factory, traffic_panel, traffic_diagnostics).
- `data/skill-catalog.json`: skills afetadas declaram capabilities; demais `[]`.
- Novo módulo `server/external-research/skill-capabilities.ts` — resolução por capability (index, hasSkillCapability, resolveRunnerPort).
- Removida allowlist hardcoded `EXTERNAL_RESEARCH_SKILLS`; `isExternalResearchSkill` é fail-closed e catalog-driven.
- `local-skill-runner.ts` resolve external_research / brand_design / media_intake / traffic_panel / traffic_diagnostics via capabilities do catálogo.
- `routed-skill-runner.ts` roteia creative_factory / visual_production / default via índice de capabilities (sem IDs hardcoded).
- AC3: skill nova com capability existente só precisa de entrada no catálogo (coberto por testes unitários com `nova-cf-x` / `nova-pesquisa-funil`).
- Re-pin: regenerate contracts via `generate-skill-catalog.mjs` (public lock inalterado — só private catalog).

### File List

- `data/skill-catalog.json` (MODIFY)
- `data/contracts/skill-catalog.schema.json` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/external-research/skill-capabilities.ts` (ADD)
- `apps/academia-lendaria-ads-studio/server/external-research/skill-capabilities.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/server/external-research/contracts.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/external-research/media-orchestrator.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/routed-skill-runner.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/routed-skill-runner.test.ts` (ADD)
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts` (MODIFY — regenerate)
- `docs/stories/epic-23/STORY-23.W6.1-capabilities-no-catalogo.md` (MODIFY)
- `docs/stories/epic-23/epic-23-state.json` (MODIFY — nó 23.W6.1 only, no close)

## QA Results

```yaml
qa_results:
  story_id: "23.W6.1"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@dev"
  reviewed_at: "2026-07-20T04:48:30Z"
  gate_file: "docs/qa/gates/23.W6.1-capabilities-no-catalogo.yml"
  commit_sha: "5fad833ae104f53f9dc0df14a33d6a8e447c99a8"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W6.1"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@dev"
  reviewed_at: "2026-07-20T04:48:30Z"
  tools_executed:
    - "vitest skill-capabilities + routed-skill-runner (QG re-run 7/7)"
    - "vitest adapter + media-orchestrator + local-skill-runner + composition (68/68 prior)"
    - "validate-skill-catalog.mjs OK"
    - "generate-skill-catalog.contract-lock.test.mjs 2/2"
    - "tsc --noEmit exit 0"
    - "rg residual hardcoded lists in scope — none (only comment)"
  gate_file: "docs/qa/gates/23.W6.1-capabilities-no-catalogo.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
| 2026-07-20 | @architect (Grok) | Implement capabilities catalog + runner resolution (finding 7.3); tests green; Ready→InProgress. |
| 2026-07-20 | @dev (Grok QG) | Quality gate PASS (96); all ACs verified; gate `docs/qa/gates/23.W6.1-capabilities-no-catalogo.yml`. |
| 2026-07-20 | @po (Grok close) | Close — status Done, hill_phase done, QG PASS, local commits only; HBs OPEN; AUTH-1. |
