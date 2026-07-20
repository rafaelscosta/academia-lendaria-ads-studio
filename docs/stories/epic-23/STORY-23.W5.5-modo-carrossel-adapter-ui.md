---
status: Done
story_id: "23.W5.5"
title: "Expor modo carrossel no adapter e UI"
epic: 23
wave: "W5"
master_plan_ref: "AH-24"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/creative-factory/**"
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["5.4"]
post_pilot: true
---

# STORY-23.W5.5 — Expor modo carrossel no adapter e UI

> **POST_PILOTO:** extensão não bloqueante do GO Windows / re-entry Epic 22. Pode esperar após 23.W7.2 se capacidade limitada.

> **Status:** Done
> **Estimated effort:** 6h
> **Depends on:** 23.W5.4
> **Master plan:** AH-24 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.4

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
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W5.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-24 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Permitir mode:carousel/slides[] no adapter e controle na UI — POST_PILOTO.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in cumulativo W5.2+W5.3+W5.6+W5.4 Done: `fd3b120fa41b01e26c2543a75cd616ded11dd962` (ff-only).

## Acceptance Criteria

1. [x] UI pode solicitar carrossel 3–10 slides.
2. [x] Adapter emite campaign.yaml modo carousel consumível pelo motor.
3. [x] Single-image permanece default.

## Tasks

- [x] UI toggle.
- [x] Adapter slides.
- [x] Test.

## Dev Notes

POST_PILOTO.

### Fora de escopo

- Autoria de arquétipo na UI (5.12).

### Rollback

Remover mode carousel do adapter UI.

## Testes requeridos

- Adapter carousel fixture. ✅
- Single-image default regression. ✅

## Riscos

- Assets multi-slide storage. ✅ mitigado (adapter emite schema motor; storage multi-slide permanece no factory.py).

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/creative-factory/**`
- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx` (path real: `src/components/creative-factory/real-creative-factory.tsx`)
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (sinkra-full-cycle · Mode 8 · sem subagentes)

### Debug Log References

- Fan-in: `git merge --ff-only fd3b120fa41b01e26c2543a75cd616ded11dd962` (W5.2+W5.3+W5.6+W5.4)
- Tests: `npm test -- server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx` → **50/50 PASS**
- Typecheck: `tsc -b` clean
- `git diff --check` clean

### Completion Notes List

1. **Context** estendido: `mode: single|carousel` (default single) + `slide_count` 3–10 opcional.
2. **Adapter**: `buildCarouselSlides`, `clampCarouselSlideCount`, `resolveCampaignFormats`; `adaptFinalistToCampaignHook` / `buildCampaignHooks` emitem `mode:carousel` + `slides[]` (primeiro hook, último cta) só quando solicitado.
3. **Runner** grava campaign.yaml com hooks carousel + `params.mode: carousel`; filtra story → feed/square no carrossel.
4. **UI**: toggle imagem única / carrossel + input 3–10 slides; payload `mode` + `slide_count`; single permanece default.
5. **Testes**: 7 adapter carousel + 2 UI + regressões W5.2–W5.4/W5.6 = 50 PASS.
6. HBs intactos; AUTH-1; post_pilot=true (não inventa GO Windows / não fecha HB-WINDOWS-PILOT-PEDRO).

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx` | MODIFY |
| `docs/stories/epic-23/STORY-23.W5.5-modo-carrossel-adapter-ui.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.5 only) |
| `docs/stories/epic-23/evidence/status-23.W5.5.json` | ADD |
| `docs/qa/gates/23.W5.5-modo-carrossel-adapter-ui.yml` | ADD |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.5"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:22:00Z"
  gate_file: "docs/qa/gates/23.W5.5-modo-carrossel-adapter-ui.yml"
  tests: "50/50 PASS"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.5"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:22:00Z"
  tools_executed:
    - "npm test -- server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx (50/50)"
    - "tsc -b (clean)"
    - "git diff --check (clean)"
  gate_file: "docs/qa/gates/23.W5.5-modo-carrossel-adapter-ui.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok 4.5) | Implement: carousel mode adapter + UI toggle 3–10 slides; tests 50/50. |
| 2026-07-20 | @qa (Grok 4.5) | QG PASS score 95; all ACs verified; gate file written. |
| 2026-07-20 | @po (Grok 4.5) | Close: status → Done; epic-23-state nó 23.W5.5 Done; CHK-8 skip (deploy none); HBs intactos; AUTH-1. |
