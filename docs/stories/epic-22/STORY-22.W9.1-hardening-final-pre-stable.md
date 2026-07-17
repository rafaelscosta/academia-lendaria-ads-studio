---
status: Draft
story_id: "22.W9.1"
title: "Hardening final pré-stable"
epic: 22
wave: "W9"
master_plan_ref: "MP-27"
master_phase: "P8"
effort: "8h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W5.3","22.W6.3","22.W7.3","22.W8.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/qa/**"
---

# STORY-22.W9.1 — Hardening final pré-stable

> **Status:** Draft
> **Estimated effort:** 8h
> **Depends on:** 22.W5.3, 22.W6.3, 22.W7.3, 22.W8.4
> **Master plan:** MP-27 (P8)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 8h |
| **Executor** | @qa |
| **Quality Gate** | @architect |
| **depends_on** | 22.W5.3, 22.W6.3, 22.W7.3, 22.W8.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-27 |

## Objetivo

Repetir testes completos: E2E, acessibilidade, performance razoável, privacidade, instalação limpa e recovery.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Matriz de hardening executada com resultados por suíte.
2. [ ] P0/P1 abertos = bloqueio de 22.W9.2.
3. [ ] Instalação limpa Node 22 ainda PASS no candidato a stable.
4. [ ] Evidências sanitizadas.

## Tasks

- [ ] Montar e executar matriz.
- [ ] Registrar gaps e owners.
- [ ] QG @architect.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Publicar latest nesta story.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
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
  story_id: "22.W9.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-27; status Draft. |
