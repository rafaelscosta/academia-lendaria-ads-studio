---
status: Done
story_id: "23.W5.6"
title: "CF onSave puro e feedback de gates na UI"
epic: 23
wave: "W5"
master_plan_ref: "AH-25"
master_phase: "AUDIT-HARDENING"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["5.10", "5.11"]
post_pilot: false
---

# STORY-23.W5.6 — CF onSave puro e feedback de gates na UI

> **Status:** Done
> **Estimated effort:** 3h
> **Depends on:** 23.W5.2
> **Master plan:** AH-25 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.10, 5.11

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
| **Effort** | 3h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W5.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-25 |
| **Wave** | W5 |
| **file_scope** | exclusive |
| **human_gate** | False |

## Objetivo

Mover onSave para fora do updater setState; feedback em no-ops e desabilitar gerar quando catálogo divergente.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] onSave não é chamado de dentro de setState updater.
2. [x] generate com <2 finalistas mostra mensagem (não silêncio).
3. [x] Catálogo divergente desabilita gerar com razão.

## Tasks

- [x] Refactor effect.
- [x] UX messages.
- [x] Tests.

## Dev Notes

Pequeno e localizado.

### Fora de escopo

- Likeness.

### Rollback

Restaurar componente.

## Testes requeridos

- Component tests no-op and disabled.

## Riscos

- StrictMode double invoke — effect deps corretas.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (Mode 8 · sinkra-full-cycle · no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only 4fdfe5f82c39735316c5d5dbbce6dcacf2a06a9d` → HEAD `4fdfe5f` (W5.2 + W5.3 Done tip)
- Base W4 ancestral: `55ba597522a0880e8d48eb9f373a155f9e770e9a`
- `npm ci` em `apps/academia-lendaria-ads-studio` (legacy-peer-deps via .npmrc)
- `npm test -- src/components/creative-factory/real-creative-factory.test.tsx` → **11/11 pass**
- `npx tsc -b` → exit 0
- `git diff --check` → clean
- HBs: OPEN / BLOCKED_UNTIL_W7_2_GO intactos

### Completion Notes List

1. **AC1 onSave puro:** `toggleArchetype` calcula `next` fora do updater; `setArchetypes(next)` + `props.onSave(...)` após o setState (sem side-effect no updater).
2. **AC2 no-op finalistas:** `generateBlockReason` centraliza gates; com `<2 finalistas` o botão fica disabled, `title` e `data-testid="creative-factory-generate-reason"` mostram a mensagem; `generate()` chama `setError` em vez de return silencioso.
3. **AC3 catálogo divergente:** estado `catalogDiverged` quando `persistedSelection.catalogHash !== live catalogHash`; desabilita gerar com razão; revisão de arquétipo re-persiste hash e limpa divergência.
4. **Testes:** 4 novos casos W5.6 (onSave, finalistas, catalog diverge, empty finalists) + regressões W5.2/W5.3 verdes (11/11).
5. **HBs intactos.** AUTH-1 (sem push/PR).

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx` | MODIFY |
| `docs/stories/epic-23/STORY-23.W5.6-cf-onsave-e-feedback-gates.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.6 only — close) |
| `docs/stories/epic-23/evidence/status-23.W5.6.json` | ADD (close) |
| `docs/qa/gates/23.W5.6-cf-onsave-e-feedback-gates.yml` | ADD (pós-QG) |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.6"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:01:00Z"
  gate_file: "docs/qa/gates/23.W5.6-cf-onsave-e-feedback-gates.yml"
  summary: >
    AC1–AC3 verificados: onSave fora do setState updater; feedback de no-ops
    (<2 finalistas); catálogo divergente desabilita gerar com razão;
    11/11 testes; typecheck limpo. HBs intactos. AUTH-1.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.6"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:01:00Z"
  tools_executed:
    - "vitest real-creative-factory.test.tsx (11/11 PASS)"
    - "tsc -b (exit 0)"
    - "git diff --check (clean)"
    - "on-disk AC evidence review (toggleArchetype + generateBlockReason + catalogDiverged)"
  gate_file: "docs/qa/gates/23.W5.6-cf-onsave-e-feedback-gates.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok 4.5) | Fan-in W5.2+W5.3 tip `4fdfe5f`; onSave puro + generateBlockReason + catalogDiverged; testes 11/11; Ready → InProgress. |
| 2026-07-20 | @qa (Grok 4.5) | QG PASS (96). Gate file escrito. status permanece InProgress até close. |
| 2026-07-20 | @po (Grok 4.5) | Close: status → Done; epic-23-state nó 23.W5.6 Done; CHK-8 skip (deploy none); HBs intactos; AUTH-1. |
