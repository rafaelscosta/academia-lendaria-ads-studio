---
status: Draft
story_id: "22.W3.1"
title: "Reexecutar piloto humano W3.2 sem assistência"
epic: 22
wave: "W3"
master_plan_ref: "MP-06"
master_phase: "P2"
effort: "4h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W1.2"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md"
  - "docs/stories/epic-17/evidence/**"
  - "docs/qa/**"
---

# STORY-22.W3.1 — Reexecutar piloto humano W3.2 sem assistência

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W1.2
> **Master plan:** MP-06 (P2)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 4h |
| **Executor** | @qa |
| **Quality Gate** | @po |
| **depends_on** | 22.W1.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-06 |

## Objetivo

Repetir o piloto da 17.W3.2 com operador real, UI real, e registrar cada bloqueio ou conclusão — sem inventar GO/NO_GO.

## Contexto e reconciliação

- 17.W3.2 encerrou NO_GO / NOT_COMPLETED / quality_gate FAIL.
- Remediações W4.* existem em main; o piloto precisa revalidar o produto pós-remediação.

## Acceptance Criteria

1. [ ] Checklist de piloto versionado e preenchido com data, ambiente (OS, browser, Node), e passos executados por humano.
2. [ ] Cada bloqueio tem severidade, screenshot/evidência sanitizada e story/owner sugerido.
3. [ ] Resultado é GO, NO_GO ou BLOCKED_AMBIENTE — nunca implícito; decisão @po registrada.
4. [ ] Nenhum dado real de aluno ou segredo entra na evidência versionada.

## Tasks

- [ ] Preparar ambiente e checklist a partir de 17.W3.2 + W4 remediações.
- [ ] Handoff a Pedro para sessão sem assistência; agente não co-pilota a UI.
- [ ] Registrar evidência sanitizada e atualizar referências em epic-17 e epic-22.
- [ ] Submeter a @po para decisão formal.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Implementar novas features fora do bloqueio observado no piloto.

## Human Gate (não automatizar)

Somente Pedro Valério (ou operador designado por ele) opera a UI sem assistência. Agente prepara checklist/ambiente e registra; não simula o piloto.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md`
- `docs/stories/epic-17/evidence/**`
- `docs/qa/**`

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
  story_id: "22.W3.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-06; status Draft. |
