---
status: Draft
story_id: "22.W7.2"
title: "Decisão de canal público vs privado para CF"
epic: 22
wave: "W7"
master_plan_ref: "MP-21"
master_phase: "P6"
effort: "2h"
deploy_type: none
task_mode: VALIDAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W7.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "packages/marketing-studio/**"
  - "docs/decisions/**"
---

# STORY-22.W7.2 — Decisão de canal público vs privado para CF

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W7.1
> **Master plan:** MP-21 (P6)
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
| **depends_on** | 22.W7.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-21 |

## Objetivo

Separar o pacote público de conteúdo privado; manter itens não liberados atrás de adapter/pack autorizado.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Decisão registrada: o que entra no npm público vs packs privados.
2. [ ] Lista de exclusões aplicada ao pack scan (teste: item HOLD ausente do tarball público).
3. [ ] Sem decisão humana, story Blocked.

## Tasks

- [ ] Apresentar inventário e opções de canal.
- [ ] Registrar decisão humana.
- [ ] Atualizar política de pack se autorizado.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Alterar veredito HOLD_RIGHTS sem evidência documental completa.

## Human Gate (não automatizar)

Decisão de canal e o que pode ir no pacote público é humana/jurídica.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `packages/marketing-studio/**`
- `docs/decisions/**`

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
  story_id: "22.W7.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-21; status Draft. |
