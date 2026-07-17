---
status: Draft
story_id: "22.W7.3"
title: "Liberar Epic 10/12 somente com evidência"
epic: 22
wave: "W7"
master_plan_ref: "MP-22"
master_phase: "P6"
effort: "3h"
deploy_type: none
task_mode: VALIDAR
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W7.2"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-10/**"
  - "docs/stories/epic-12/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W7.3 — Liberar Epic 10/12 somente com evidência

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 22.W7.2
> **Master plan:** MP-22 (P6)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 3h |
| **Executor** | @architect |
| **Quality Gate** | @po |
| **depends_on** | 22.W7.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-22 |

## Objetivo

Atualizar estados Epic 10/12 apenas após evidência e verificador PASS.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Verificador de publicação CF executado; resultado anexado.
2. [ ] Estados só mudam se PASS + decisão humana; caso contrário permanecem HOLD/Blocked.
3. [ ] Notices e manifest determinístico atualizados quando liberar.

## Tasks

- [ ] Rodar verificador e cruzar com inventário.
- [ ] Obter ack humano se PASS.
- [ ] Atualizar epic-10/12 state somente com prova.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Redistribuir assets ainda em HOLD.

## Human Gate (não automatizar)

Mudança de HOLD_RIGHTS / ImplementedLocalReleaseBlocked exige evidência documental + verificador PASS + ack humano.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-10/**`
- `docs/stories/epic-12/**`
- `docs/stories/epic-22/**`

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
  story_id: "22.W7.3"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@po"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-22; status Draft. |
