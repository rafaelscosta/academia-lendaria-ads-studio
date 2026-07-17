---
status: Draft
story_id: "22.W8.4"
title: "Despachar Epic 19 Wave W3 (cockpit e gate E2E)"
epic: 22
wave: "W8"
master_plan_ref: "MP-26"
master_phase: "P7"
effort: "2h"
deploy_type: none
task_mode: GERENCIAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W8.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-19/**"
  - "docs/stories/epic-22/**"
  - ".aiox/waves/**"
---

# STORY-22.W8.4 — Despachar Epic 19 Wave W3 (cockpit e gate E2E)

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W8.3
> **Master plan:** MP-26 (P7)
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
| **depends_on** | 22.W8.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-26 |

## Objetivo

Orquestrar 19.W3.1 e 19.W3.2 com dados sanitizados; gate @architect no fechamento.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Cockpit e loop E2E com dados sanitizados apenas.
2. [ ] Epic 19 verification_verdict PASS ou OUT_OF_SCOPE residual documentado.
3. [ ] Rastreio métrica→decisão→experimento→resultado sem PII.

## Tasks

- [ ] Despachar wave 3.
- [ ] Validar privacidade das evidências.
- [ ] Fechar gate P7 no epic-22.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Dados reais de produção sem sanitização.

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
  story_id: "22.W8.4"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-26; status Draft. |
