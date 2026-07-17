---
status: Draft
story_id: "22.W3.5"
title: "Revalidar gate de campanhas (Epic 20) pós-jornada"
epic: 22
wave: "W3"
master_plan_ref: "MP-09A"
master_phase: "P2"
effort: "3h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W3.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/qa/**"
  - "docs/stories/epic-20/EPIC-20-EVIDENCE.md"
---

# STORY-22.W3.5 — Revalidar gate de campanhas (Epic 20) pós-jornada

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 22.W3.4
> **Master plan:** MP-09A (P2)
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
| **Effort** | 3h |
| **Executor** | @qa |
| **Quality Gate** | @architect |
| **depends_on** | 22.W3.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-09A |

## Objetivo

Confirmar que a área de campanhas permanece bloqueada enquanto briefing/skills não atendem requisitos e que cada bloqueio aponta correção inline — regressão do Epic 20 Done.

## Contexto e reconciliação

- Epic 20 está Done com release gate PASS; esta story é revalidação, não reabertura do epic salvo regressão.

## Acceptance Criteria

1. [ ] Cenário com requisitos incompletos: criação de campanha bloqueada com fonte e ação inline.
2. [ ] Cenário com requisitos completos (fixture autorizada): preflight permite seguir sem bypass da RPC de readiness.
3. [ ] Zero mutação Meta observada nos testes/piloto desta revalidação.
4. [ ] Se regressão for encontrada, abrir story de correção; não silenciar.

## Tasks

- [ ] Executar checklist de revalidação baseado em 20.W5.1 / release gate.
- [ ] Registrar evidência sanitizada.
- [ ] Atualizar apenas docs de epic-22 (e bug stories se necessário).

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Publicação automática na Meta.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/qa/**`
- `docs/stories/epic-20/EPIC-20-EVIDENCE.md`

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
  story_id: "22.W3.5"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-09A; status Draft. |
