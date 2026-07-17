---
status: Draft
story_id: "22.W8.1"
title: "Autorizar ou retirar Epic 19 com decisão do PO"
epic: 22
wave: "W8"
master_plan_ref: "MP-23"
master_phase: "P7"
effort: "2h"
deploy_type: none
task_mode: VALIDAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W2.3","22.W3.4"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-19/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W8.1 — Autorizar ou retirar Epic 19 com decisão do PO

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W2.3, 22.W3.4
> **Master plan:** MP-23 (P7)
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
| **depends_on** | 22.W2.3, 22.W3.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-23 |

## Objetivo

Decisão explícita: autorizar implementação da Epic 19 com escopo/dados sanitizados, ou retirar do escopo da release com registro.

## Contexto e reconciliação

- Epic 19 Draft; stories 19.W* já existem — não duplicar implementação aqui.
- Master plan: não iniciar Epic 19 com dados reais antes de P2 e decisão formal.

## Acceptance Criteria

1. [ ] Decisão PO versionada: AUTHORIZE ou OUT_OF_SCOPE com racional.
2. [ ] Se AUTHORIZE: epic-19-state.json implementation_authorized=true e dados permitidos definidos.
3. [ ] Se OUT_OF_SCOPE: stories 22.W8.2–4 → Skipped com backlog ids e epic-19 permanece Draft não autorizado.
4. [ ] Nenhum dado real de aluno autorizado implicitamente.

## Tasks

- [ ] Preparar briefing de escopo Epic 19 + riscos de privacidade.
- [ ] Obter decisão PO.
- [ ] Atualizar states e dependências das stories seguintes.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Implementar ledger/cockpit nesta story.

## Human Gate (não automatizar)

implementation_authorized da Epic 19 é falso; só o PO autoriza dados sanitizados e escopo.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-19/**`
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
  story_id: "22.W8.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-23; status Draft. |
