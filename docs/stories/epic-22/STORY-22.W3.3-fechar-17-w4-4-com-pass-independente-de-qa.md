---
status: Draft
story_id: "22.W3.3"
title: "Fechar 17.W4.4 com PASS independente de @qa"
epic: 22
wave: "W3"
master_plan_ref: "MP-08"
master_phase: "P2"
effort: "5h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W3.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/**"
  - "docs/stories/epic-17/STORY-17.W4.4-observable-execution-inline-briefing.md"
  - "docs/stories/epic-17/evidence/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W3.3 — Fechar 17.W4.4 com PASS independente de @qa

> **Status:** Draft
> **Estimated effort:** 5h
> **Depends on:** 22.W3.1
> **Master plan:** MP-08 (P2)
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
| **Effort** | 5h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 22.W3.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-08 |

## Objetivo

Resolver os achados do painel de execução / 17.W4.4 (InReview FAIL) e obter PASS de @qa independente, sem mascarar o bloqueio visual do piloto com suíte verde.

## Contexto e reconciliação

- 17.W4.4: implementação e testes verdes, mas fechamento FAIL por bloqueio visual/snapshot do piloto.
- Executor desta story implementa correções; QG é @qa (diferente).

## Acceptance Criteria

1. [ ] Todos os ACs de STORY-17.W4.4 passam com evidência (incluindo selects dark e estados de execução).
2. [ ] QG @qa emite PASS com score e findings vazios de severidade bloqueante.
3. [ ] Nenhum AC é marcado Done sem evidência reproduzível.
4. [ ] Regressões em testes focados da Jornada/briefing permanecem PASS.

## Tasks

- [ ] Reproduzir FAIL atual e listar findings abertos da 17.W4.4.
- [ ] Corrigir UI/estado de execução dentro do file_scope da story original quando possível.
- [ ] Rodar testes focados + typecheck/lint relevantes.
- [ ] Atualizar 17.W4.4 e evidência; handoff QG @qa.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Fechar Epic 17 inteira sem as stories humanas W3.2/W4.x.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/**`
- `docs/stories/epic-17/STORY-17.W4.4-observable-execution-inline-briefing.md`
- `docs/stories/epic-17/evidence/**`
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
  story_id: "22.W3.3"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-08; status Draft. |
