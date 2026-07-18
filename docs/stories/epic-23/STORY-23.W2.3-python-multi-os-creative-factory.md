---
status: Ready
story_id: "23.W2.3"
title: "Resolução Python multi-OS injetada no wiring da Creative Factory"
epic: 23
wave: "W2"
master_plan_ref: "AH-08"
master_phase: "AUDIT-HARDENING"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts"
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/**"
  - "docs/stories/epic-23/**"
audit_findings: ["5.1"]
post_pilot: false
---

# STORY-23.W2.3 — Resolução Python multi-OS injetada no wiring da Creative Factory

> **Status:** Ready
> **Estimated effort:** 4h
> **Depends on:** 23.W2.1
> **Master plan:** AH-08 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.1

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
| **depends_on** | 23.W2.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-08 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Resolver python/py/python3 (override PYTHON/PYTHON_PATH) e injetar pythonPath em catalog, brand-pack e runner no composition root.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Sem python3 no PATH mas com python/py, catalog/brand-pack/runner usam o binário resolvido.
2. [ ] Env PYTHON ou PYTHON_PATH sobrescreve a resolução.
3. [ ] Mensagem de erro amigável se nenhum interpretador for encontrado.
4. [ ] Teste unitário da resolução com mocks de which/PATH.

## Tasks

- [ ] Implementar resolvePythonBinary.
- [ ] Passar pythonPath no wiring.
- [ ] Testes.

## Dev Notes

Parâmetro pythonPath já existe nos serviços; o gap é wiring.

### Fora de escopo

- Doctor completo (W5.2).
- ImageMagick install.

### Rollback

Remover injeção; default python3.

## Testes requeridos

- resolvePythonBinary unit.
- Composition smoke opcional.

## Riscos

- py launcher Windows com args -3 — documentar.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/**`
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
  story_id: "23.W2.3"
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
  story_id: "23.W2.3"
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
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
