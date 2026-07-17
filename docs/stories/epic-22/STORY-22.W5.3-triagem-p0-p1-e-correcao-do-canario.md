---
status: Draft
story_id: "22.W5.3"
title: "Triagem P0/P1 e correção do canário"
epic: 22
wave: "W5"
master_plan_ref: "MP-16"
master_phase: "P4"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W5.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "packages/marketing-studio/**"
  - "apps/academia-lendaria-ads-studio/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W5.3 — Triagem P0/P1 e correção do canário

> **Status:** Draft
> **Estimated effort:** 8h
> **Depends on:** 22.W5.2
> **Master plan:** MP-16 (P4)
> **Accountable:** Pedro Valério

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
| **Status** | Draft |
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 22.W5.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-16 |

## Objetivo

Classificar falhas do piloto, corrigir P0/P1 antes de ampliar o grupo e manter changelog da versão.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Todas as falhas do piloto têm severidade e owner.
2. [ ] P0/P1 corrigidos ou canário bloqueado para ampliação com racional.
3. [ ] Changelog atualizado; possível bump de canário documentado.
4. [ ] Testes de regressão do pacote PASS.

## Tasks

- [ ] Triagem da matriz 22.W5.2.
- [ ] Implementar correções P0/P1 no pacote/app conforme file_scope.
- [ ] Republicação canária se necessário via handoff @devops (não push automático de tags).
- [ ] QG @qa.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Feature nova fora das falhas do canário.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `packages/marketing-studio/**`
- `apps/academia-lendaria-ads-studio/**`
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
  story_id: "22.W5.3"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-16; status Draft. |
