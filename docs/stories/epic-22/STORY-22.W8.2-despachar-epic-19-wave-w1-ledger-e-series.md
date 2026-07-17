---
status: Draft
story_id: "22.W8.2"
title: "Despachar Epic 19 Wave W1 (ledger e séries)"
epic: 22
wave: "W8"
master_plan_ref: "MP-24"
master_phase: "P7"
effort: "2h"
deploy_type: none
task_mode: GERENCIAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W8.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-19/**"
  - "docs/stories/epic-22/**"
  - ".aiox/waves/**"
---

# STORY-22.W8.2 — Despachar Epic 19 Wave W1 (ledger e séries)

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W8.1
> **Master plan:** MP-24 (P7)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 2h |
| **Executor** | @po |
| **Quality Gate** | @architect |
| **depends_on** | 22.W8.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-24 |

## Objetivo

Orquestrar execução das stories existentes 19.W1.1 e 19.W1.2 via sinkra-wave-execute epic-19 wave 1 — sem reescrever o escopo delas.

## Contexto e reconciliação

- Implementação permanece nas stories 19.W1.*; esta story é de orquestração e gate de aceite da wave.

## Acceptance Criteria

1. [ ] Somente executa se 22.W8.1 = AUTHORIZE; senão Skipped.
2. [ ] 19.W1.1 e 19.W1.2 chegam a Done com QG PASS ou bloqueios reais registrados.
3. [ ] Nenhuma duplicata de AC com as stories 19.* é introduzida em código paralelo.
4. [ ] Evidência de wave consolidada em epic-22 evidence apontando para epic-19.

## Tasks

- [ ] Validar autorização e marcar Ready nas 19.W1.* se autorizado.
- [ ] Despachar /wave-execute epic-19 1 (ou equivalente local) e monitorar.
- [ ] Consolidar gate W1 no master plan epic-22.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Reimplementar ledger fora de 19.W1.*

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-19/**`
- `docs/stories/epic-22/**`
- `.aiox/waves/**`

## Dev Agent Record

### Agent Model Used

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "22.W8.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-24; status Draft. |
