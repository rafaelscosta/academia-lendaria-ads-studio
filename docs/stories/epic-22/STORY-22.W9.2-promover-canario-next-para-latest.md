---
status: Draft
story_id: "22.W9.2"
title: "Promover canário next para latest"
epic: 22
wave: "W9"
master_plan_ref: "MP-28"
master_phase: "P8"
effort: "2h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W9.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "packages/marketing-studio/package.json"
---

# STORY-22.W9.2 — Promover canário next para latest

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W9.1
> **Master plan:** MP-28 (P8)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 2h |
| **Executor** | @devops |
| **Quality Gate** | @po |
| **depends_on** | 22.W9.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-28 |

## Objetivo

Promover next → latest somente após aceite e resolução dos gates P1–P7 aplicáveis.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Pré-condições P1–P7 aplicáveis verificadas checklist.
2. [ ] npm dist-tag latest aponta para versão aprovada; rollback documentado.
3. [ ] Sem promoção se 22.W9.1 tiver P0/P1 aberto.

## Tasks

- [ ] Checklist de promoção.
- [ ] Handoff humano publish/dist-tag.
- [ ] Verificar npm view e registrar.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Mudanças de feature no ato da promoção.

## Human Gate (não automatizar)

Promoção latest é publicação humana após aceite do piloto e gates aplicáveis.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `packages/marketing-studio/package.json`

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
  story_id: "22.W9.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-28; status Draft. |
