---
status: Done
story_id: "23.W4.1"
title: "Integridade da Jornada: fonte única, pending/batch e timeline"
epic: 23
wave: "W4"
master_plan_ref: "AH-15"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5", "23.W3.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-overview.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/server/project-status/**"
  - "docs/stories/epic-23/**"
audit_findings: ["3.1", "3.2", "3.3", "3.4", "3.5", "3.7"]
post_pilot: false
---

# STORY-23.W4.1 — Integridade da Jornada: fonte única, pending/batch e timeline

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5, 23.W3.3
> **Master plan:** AH-15 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 3.1, 3.2, 3.3, 3.4, 3.5, 3.7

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
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5, 23.W3.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-15 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Uma fonte de verdade no Overview (snapshot servidor); distinguir pending vs confirmed; confirmação em lote/auto-hash; timeline com eventos de intake; fallback de lifecycle com run sucesso; AbortSignal na troca de projeto.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Overview não mostra contagens contraditórias store×servidor para o mesmo critério.
2. [x] Artefato pending_confirmation aparece visualmente distinto de ausente; primaryDone policy documentada (auto-confirm por hash OU pending conta como 'no disco').
3. [x] Confirmação em lote disponível.
4. [x] Projetos importados não ficam com activity 'unavailable' sem explicação — há eventos ou empty state explicativo.
5. [x] Run skill sucesso não mascara como idle se arquivo existe (pós W1 recognition).

## Tasks

- [x] Unificar overview data source.
- [x] Batch confirm API/UI.
- [x] Timeline intake events.
- [x] AbortSignal.
- [x] Tests.

## Dev Notes

Depende fortemente de W1 recognition+globs.

### Fora de escopo

- Campanhas e2e (W4.2).

### Rollback

Reverter UI para confirmed-only e activity outbox-only.

## Testes requeridos

- Journey/overview component tests.
- Batch confirm unit.

## Riscos

- Mudar primaryDone pode 'completar' etapas cedo demais — product policy explícita.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/project-overview.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/server/project-status/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra wave execute · story 23.W4.1 · AUTH-1)

### Debug Log References

- Fan-in: base `380000b` already ancestor; ff-only tip Done W4.3 `163576c83e891931d378c797848b4d77e148bed0` (WL-5 shared `project-journey.tsx`).
- HBs preserved OPEN / BLOCKED_UNTIL_W7_2_GO.
- Tests: vitest readiness + overview + activity + artifacts + journey + project-status (68 passed).

### Completion Notes List

- **3.2** Overview: contadores e next-step preferem snapshot servidor (`data-overview-source=server-journey`); store só fallback de carga.
- **3.3** PRIMARY_DONE_POLICY `on_disk_includes_pending` em `status.ts` + `readiness.ts`; pending visual distinto de missing.
- **3.4** Batch confirm + auto-hash em `project-artifacts` (`selectPendingArtifactIds` / `selectAutoHashConfirmIds`).
- **3.5** Activity: empty/unavailable explicativos + timeline de intake a partir de artefatos registrados.
- **3.1** Lifecycle: run `done` / projected `done` não caem em idle; pending on-disk alimenta primaryDone.
- **3.7** `loadJourneySnapshot` respeita `AbortSignal.aborted` e troca de projeto.
- W4.3 campaignId scope preservado (traffic-panel tests verdes).

### File List

- `apps/academia-lendaria-ads-studio/server/project-status/status.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/project-status/status.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/readiness.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/lib/readiness.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-overview.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-overview.test.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-artifacts.test.tsx` (ADD)
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-activity.test.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx` (MODIFY)
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx` (MODIFY)
- `docs/stories/epic-23/STORY-23.W4.1-integridade-jornada-fonte-unica-batch-timeline.md` (MODIFY)
- `docs/stories/epic-23/epic-23-state.json` (MODIFY — nó 23.W4.1 only)


## QA Results

```yaml
qa_results:
  story_id: "23.W4.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:01:00Z"
  gate_file: "docs/qa/gates/23.W4.1-integridade-jornada-fonte-unica-batch-timeline.yml"
  tests:
    - "vitest journey/overview/activity/artifacts/readiness/status: 68 passed"
    - "vitest traffic-panel (W4.3 preserve): 5 passed"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.1"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:01:00Z"
  tools_executed:
    - vitest W4.1 suites (68 pass)
    - vitest traffic-panel (5 pass)
    - git diff --check clean
    - on-disk evidence matrix for 3.1–3.5, 3.7
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @dev (Grok supervised) | Implement ACs 3.1–3.5, 3.7; fan-in W4.3 tip; tests 68 pass. |
| 2026-07-20 | @qa (Grok supervised) | QG PASS score 92; all ACs verified; gate file written. |
| 2026-07-20 | @po (Grok supervised) | Close: status→Done; HBs intact; sdc-complete local only (AUTH-1). |
