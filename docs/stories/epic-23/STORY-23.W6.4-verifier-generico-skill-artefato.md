---
status: Ready
story_id: "23.W6.4"
title: "Verifier genérico skill×artefato por catálogo"
epic: 23
wave: "W6"
master_plan_ref: "AH-29"
master_phase: "AUDIT-HARDENING"
effort: "4h"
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
  - "scripts/verify-skill-contracts.mjs"
  - "docs/stories/epic-23/**"
audit_findings: ["7.6"]
post_pilot: false
---

# STORY-23.W6.4 — Verifier genérico skill×artefato por catálogo

> **Status:** Ready
> **Estimated effort:** 4h
> **Depends on:** 23.W1.5
> **Master plan:** AH-29 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.6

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
| **Effort** | 4h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-29 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Tornar verify-skill-contracts.mjs genérico: contratos do catálogo e projeto por argumento, não academia-fit/6 skills fixas.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] CLI aceita --project e deriva skills do catálogo.
2. [ ] Não hardcoded academia-fit.
3. [ ] Exit code ≠0 em mismatch.

## Tasks

- [ ] Refatorar script.
- [ ] Docs usage.
- [ ] Sample run.

## Dev Notes

Ferramenta de higiene.

### Fora de escopo

- CI remoto Epic22.

### Rollback

Restaurar script antigo.

## Testes requeridos

- Script dry-run on fixture project.

## Riscos

- Projetos sem artefatos — exit codes documentados.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/verify-skill-contracts.mjs`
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
  story_id: "23.W6.4"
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
  story_id: "23.W6.4"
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
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
