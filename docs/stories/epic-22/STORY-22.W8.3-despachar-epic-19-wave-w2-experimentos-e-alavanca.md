---
status: Draft
story_id: "22.W8.3"
title: "Despachar Epic 19 Wave W2 (experimentos e alavanca)"
epic: 22
wave: "W8"
master_plan_ref: "MP-25"
master_phase: "P7"
effort: "2h"
deploy_type: none
task_mode: GERENCIAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W8.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-19/**"
  - "docs/stories/epic-22/**"
  - ".aiox/waves/**"
---

# STORY-22.W8.3 — Despachar Epic 19 Wave W2 (experimentos e alavanca)

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W8.2
> **Master plan:** MP-25 (P7)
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
| **depends_on** | 22.W8.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-25 |

## Objetivo

Orquestrar 19.W2.1 e 19.W2.2 (timeline + alavanca única com aprovação humana).

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Depende de W1 Done.
2. [ ] 19.W2.* Done com QG PASS ou Blocked real.
3. [ ] Aprovação humana da alavanca permanece gate humano — não automatizar decisão de negócio.

## Tasks

- [ ] Despachar wave 2 da Epic 19.
- [ ] Garantir que decisão de alavanca tem passo humano.
- [ ] Consolidar evidência.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- (nenhum além do master plan)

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
  story_id: "22.W8.3"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-25; status Draft. |
