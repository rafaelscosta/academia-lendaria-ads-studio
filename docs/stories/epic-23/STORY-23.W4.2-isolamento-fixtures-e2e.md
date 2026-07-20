---
status: Ready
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

> **Status:** Ready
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
| **Status** | Ready |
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

1. [ ] Rodar e abortar mid-suite não deixa campanha fixture visível na UI de desenvolvimento padrão.
2. [ ] Todas as fixtures que usam service_role têm teardown idempotente (incl. interrupt).
3. [ ] Documentado como rodar e2e sem apontar ao DB do aluno.
4. [ ] Playwright não assume silenciosamente o mesmo DB sem flag.

## Tasks

- [ ] Inventariar fixtures service_role.
- [ ] Introduzir isolation strategy.
- [ ] Teardown hooks.
- [ ] Docs.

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
  story_id: "23.W4.2"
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
  story_id: "23.W4.2"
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
