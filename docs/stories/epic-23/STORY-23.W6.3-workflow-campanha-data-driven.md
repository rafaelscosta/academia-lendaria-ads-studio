---
status: Ready
story_id: "23.W6.3"
title: "Workflow de campanha data-driven"
epic: 23
wave: "W6"
master_plan_ref: "AH-28"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W6.1", "23.W6.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx"
  - "apps/academia-lendaria-ads-studio/src/routes/campaigns/**"
  - "data/**"
  - "docs/stories/epic-23/**"
audit_findings: ["7.4"]
post_pilot: false
---

# STORY-23.W6.3 — Workflow de campanha data-driven

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W6.1, 23.W6.2
> **Master plan:** AH-28 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.4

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
| **Status** | Ready |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | 23.W6.1, 23.W6.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-28 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Derivar etapas do fluxo de campanha de definição em dados (edges/feeds do catálogo ou workflow yaml), eliminando arrays paralelos e unions espalhadas.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Etapas do workspace não estão hardcoded em arrays paralelos duplicados.
2. [ ] Inserir etapa na definição de dados reflete na UI sem editar unions em 3 arquivos (prova com etapa fake em teste).
3. [ ] Rotas step continuam type-safe ou validadas em runtime.

## Tasks

- [ ] Definir workflow schema.
- [ ] Refatorar workspace/routes.
- [ ] Tests.

## Dev Notes

Não reabrir gate Epic20 readiness além do wiring.

### Fora de escopo

- Meta publish.

### Rollback

Restaurar arrays fixos.

## Testes requeridos

- Workflow render unit.

## Riscos

- Regressão UX steps — snapshot tests.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx`
- `apps/academia-lendaria-ads-studio/src/routes/campaigns/**`
- `data/**`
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
  story_id: "23.W6.3"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@architect"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W6.3"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@architect"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
