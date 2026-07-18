---
status: Done
story_id: "23.W1.5"
title: "Gate de build outputs×globs e fail-soft de contrato na jornada"
epic: 23
wave: "W1"
master_plan_ref: "AH-05"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.2", "23.W1.3", "23.W1.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-*.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["2.6", "3.6"]
post_pilot: false
hill_phase: done
---

# STORY-23.W1.5 — Gate de build outputs×globs e fail-soft de contrato na jornada

> **Status:** Done
> **Estimated effort:** 6h
> **Depends on:** 23.W1.2, 23.W1.3, 23.W1.4
> **Master plan:** AH-05 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.6, 3.6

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
| **depends_on** | 23.W1.2, 23.W1.3, 23.W1.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-05 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |
| **hill_phase** | done |

## Objetivo

Falhar o build em mismatch outputs×globs×SKILL e degradar a jornada para somente-leitura com diagnóstico quando o pin/contrato divergir, em vez de apagar a UI.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- Fan-in local: `git merge --ff-only 3b707b3` + `git merge --no-ff cab329d` → `f91008e`.

## Acceptance Criteria

1. [x] generate-skill-catalog (ou script irmão) falha se output declarado não tiver glob e vice-versa (amostra controlada).
2. [x] UI de jornada, ao receber divergência de pin, mostra relatório (arquivo, esperado×encontrado) e modo read-only — não some sem mensagem.
3. [x] Caminho pin OK permanece inalterado funcionalmente.
4. [x] Testes cobrem fail build e mensagem UI/API de mismatch.

## Tasks

- [x] Adicionar validação cruzada no gerador.
- [x] Trocar throw engolido nos callers por error tipado + UI.
- [x] Evidência de antes/depois com pin forçado divergente em teste.

## Dev Notes

Fecha W1. Depende de recognition e globs alinhados para não gerar ruído.

### Fora de escopo

- Windows portability.
- Confirmação em lote.

### Rollback

Remover validação do gerador; restaurar throw/unavailable anterior.

## Testes requeridos

- Build fail fixture.
- Component/API test fail-soft.

## Riscos

- Falso positivo na validação de SKILL se parser frágil — começar por outputs×globs estritos.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-*.tsx`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra full-cycle, story 23.W1.5)

### Debug Log References

- Fan-in HEAD: `f91008e0cb4addf10eae54795cfec8f713ff1728`
- Implement commit: `bfe44dd4e4a9071ad3be2b78f4502da5c9e2be77`
- Evidence: `docs/stories/epic-23/evidence/23.W1.5-gate-fail-soft.md`
- Gate: `docs/qa/gates/23.W1.5-gate-build-e-fail-soft-jornada.yml`
- npm ci lock sha256: `35004e1571f9e317c2ba1acc5a6622b0e50ddb5b7e9a6c366146095aae2df41f` (intact)

### Completion Notes List

- Gate type-level bi-direção em `scripts/lib/outputs-globs-gate.mjs` (private + public).
- `generate-skill-catalog` + `validate-skill-catalog` falham fechado em mismatch.
- Amostra controlada: missing primary glob + orphan glob.
- Fail-soft: `ProjectJourneyContractError` + report; server 409 + report; UI read-only com tabela.
- Pin OK path inalterado (validPayload / service happy-path verdes).
- Gates: node 5/5; vitest 55/55; typecheck; lint (0 errors); build vite OK.
- QG @qa PASS score 94; deploy skipped (`deploy_type: none`).
- AUTH-1: zero push/PR/remote.

### File List

| Path | Operação |
|---|---|
| `scripts/lib/outputs-globs-gate.mjs` | ADD |
| `scripts/generate-skill-catalog.outputs-globs.test.mjs` | ADD |
| `scripts/generate-skill-catalog.mjs` | MODIFY |
| `scripts/validate-skill-catalog.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/project-status.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-status/service.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts` | MODIFY |
| `docs/stories/epic-23/evidence/23.W1.5-gate-fail-soft.md` | ADD |
| `docs/stories/epic-23/STORY-23.W1.5-gate-build-e-fail-soft-jornada.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W1.5) |
| `docs/qa/gates/23.W1.5-gate-build-e-fail-soft-jornada.yml` | ADD |

## QA Results

```yaml
qa_results:
  story_id: "23.W1.5"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T08:55:00Z"
  gate_file: "docs/qa/gates/23.W1.5-gate-build-e-fail-soft-jornada.yml"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.5"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T08:55:00Z"
  tools_executed:
    - "npm ci (lock intact)"
    - "node --test outputs-globs + contract-lock (5/5)"
    - "vitest focused 55/55"
    - "npm run typecheck"
    - "npm run lint"
    - "npm run build"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
| 2026-07-18 | @dev (Grok) | Implementação gate outputs×globs + fail-soft jornada; fan-in W1.1–W1.4; testes e typecheck/lint/build verdes. |
| 2026-07-18 | @qa (Grok) | QG PASS 94 — AC1–AC4 verificados; gate file emitido. |
| 2026-07-18 | @po (Grok) | Close: status Done, hill_phase done, epic-state 23.W1.5 Done; deploy skipped. |
