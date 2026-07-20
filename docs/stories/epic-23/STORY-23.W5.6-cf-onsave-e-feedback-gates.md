---
status: Ready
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

> **Status:** Ready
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
| **Status** | Ready |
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

1. [ ] onSave não é chamado de dentro de setState updater.
2. [ ] generate com <2 finalistas mostra mensagem (não silêncio).
3. [ ] Catálogo divergente desabilita gerar com razão.

## Tasks

- [ ] Refactor effect.
- [ ] UX messages.
- [ ] Tests.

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
  story_id: "23.W5.6"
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
  story_id: "23.W5.6"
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

| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
