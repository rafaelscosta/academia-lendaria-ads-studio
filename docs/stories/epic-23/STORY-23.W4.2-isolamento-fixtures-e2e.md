---
status: Done
story_id: "23.W4.2"
title: "Isolamento de fixtures e2e do banco da UI"
epic: 23
wave: "W4"
master_plan_ref: "AH-16"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/**"
  - "apps/academia-lendaria-ads-studio/playwright.config.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["4.1"]
post_pilot: false
---

# STORY-23.W4.2 — Isolamento de fixtures e2e do banco da UI

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5
> **Master plan:** AH-16 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 4.1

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
| **depends_on** | 23.W1.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-16 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Impedir que fixtures e2e (Validação A3 etc.) poluam o Supabase usado pela UI real: schema/DB de teste dedicado e/ou teardown idempotente garantido + isolamento de webServer.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Rodar e abortar mid-suite não deixa campanha fixture visível na UI de desenvolvimento padrão.
2. [x] Todas as fixtures que usam service_role têm teardown idempotente (incl. interrupt).
3. [x] Documentado como rodar e2e sem apontar ao DB do aluno.
4. [x] Playwright não assume silenciosamente o mesmo DB sem flag.

## Tasks

- [x] Inventariar fixtures service_role.
- [x] Introduzir isolation strategy.
- [x] Teardown hooks.
- [x] Docs.

## Dev Notes

P0 UX: campanha fantasma.

### Fora de escopo

- Reescrever todos os e2e flaky.

### Rollback

Restaurar fixtures; documentar residual se partial.

## Testes requeridos

- e2e smoke isolation proof.
- Manual checklist abort mid-run.

## Riscos

- Complexidade de segundo Supabase — aceitar schema prefix se mais barato.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/e2e/**`
- `apps/academia-lendaria-ads-studio/playwright.config.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised sinkra-full-cycle / wave-execute W4 · AUTH-1)

### Debug Log References

- Fan-in base `380000b8ab18d9c94e16638869330a907b17eeea` ancestral de HEAD (OK).
- Dep `23.W1.5` Done no `epic-23-state.json`.
- Finding 4.1: traffic-pilot campanha `Validação A3 · fixture isolada` via service_role.
- Estratégia barata: opt-in `E2E_ISOLATED_DB` + loopback-only + teardown registry/SIGINT (sem 2º cluster).

### Completion Notes List

- Módulo `e2e/fixtures/isolation.mjs`: gate fail-closed, inventário service_role, registry de teardown + hooks SIGINT/SIGTERM/beforeExit.
- Fixtures service_role wired: traffic-pilot, campaign-readiness, document-pack, document-pack-v2; scripts inline 17.W4.3, 9.W2, 8.W3.2.
- Playwright: sem webServer global; globalSetup recusa Supabase remoto no env; fixtures exigem `E2E_ISOLATED_DB=1`.
- Docs: `e2e/README.md` (como rodar sem DB aluno + checklist abort).
- Prova real: `node --test e2e/fixtures/isolation.test.mjs` 9/9 PASS; `E2E_ISOLATED_DB=1 node e2e/isolation-smoke.mjs` PASS com seed + abort simulado + campanha removida.
- HB-META-ADS-ADR e demais HBs intocados; zero push/PR/merge/deploy/Meta write.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/e2e/fixtures/isolation.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/e2e/fixtures/isolation.test.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/e2e/isolation-smoke.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/e2e/isolation-global-setup.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/e2e/README.md` | ADD |
| `apps/academia-lendaria-ads-studio/e2e/fixtures/traffic-pilot/fixture.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/fixtures/campaign-readiness/fixture.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/fixtures/document-pack/fixture.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/fixtures/document-pack-v2/fixture.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/story-17-w4-3-project-archival.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/story-9-w2-real-project.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/e2e/story-8-w3-2.mjs` | MODIFY |
| `apps/academia-lendaria-ads-studio/playwright.config.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/package.json` | MODIFY (script `test:e2e:isolation`) |
| `docs/stories/epic-23/STORY-23.W4.2-isolamento-fixtures-e2e.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W4.2 only no close) |

## QA Results

```yaml
qa_results:
  story_id: "23.W4.2"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T02:52:00Z"
  gate_file: "docs/qa/gates/23.W4.2-isolamento-fixtures-e2e.yml"
  evidence:
    unit: "e2e/fixtures/isolation.test.mjs 9/9 PASS"
    smoke: "E2E_ISOLATED_DB=1 e2e/isolation-smoke.mjs PASS (dbProof=true)"
    commit: "f697dd0da9ca3b77ad6af7ae12c27d416b013e95"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W4.2"
  verdict: PASS
  score: 92
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T02:52:00Z"
  tools_executed:
    - "node --test e2e/fixtures/isolation.test.mjs"
    - "E2E_ISOLATED_DB=1 npm run test:e2e:isolation"
    - "git diff --check"
  acs:
    AC1: PASS
    AC2: PASS
    AC3: PASS
    AC4: PASS
  status_after_review: InProgress
  l2_status_diff_check: PASS
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
| 2026-07-20 | @dev (Grok) | Implementação isolamento e2e (gate E2E_ISOLATED_DB, teardowns interrupt, smoke proof, docs); status InProgress. |
| 2026-07-20 | @qa (Grok) | QG PASS 92/100 — ACs 1–4 verificados; gate file escrito; L2 status não mutado para Done. |
| 2026-07-20 | @po (Grok) | Close: status Done; epic-23-state nó 23.W4.2 Done; CHK-8 SKIP (deploy none); CHK-13 PASS; AUTH-1 local; sdc-complete. |
