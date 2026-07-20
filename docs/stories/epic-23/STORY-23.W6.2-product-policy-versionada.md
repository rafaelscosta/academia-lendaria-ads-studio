---
status: Ready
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

> **Status:** Ready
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
| **Status** | Ready |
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

1. [ ] Uma única fonte de product policy para R$20/dia e literais 4.13.
2. [ ] UI e campaign-plan leem a mesma policy.
3. [ ] Documentado como evoluir a policy sem editar 3 arquivos.

## Tasks

- [ ] Criar policy yaml/json+schema.
- [ ] Substituir literais.
- [ ] Tests.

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
  story_id: "23.W6.2"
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
  story_id: "23.W6.2"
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
