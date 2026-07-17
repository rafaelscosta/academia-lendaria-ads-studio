---
status: Draft
story_id: "22.W6.2"
title: "Provisionamento e tenancy no modelo escolhido"
epic: 22
wave: "W6"
master_plan_ref: "MP-18"
master_phase: "P5"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W6.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/**"
  - "supabase/**"
  - "packages/marketing-studio/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W6.2 — Provisionamento e tenancy no modelo escolhido

> **Status:** Draft
> **Estimated effort:** 8h
> **Depends on:** 22.W6.1
> **Master plan:** MP-18 (P5)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | 22.W6.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-18 |

## Objetivo

Implementar/validar migrations, workspace, membership, RLS, config pública e recuperação de acesso no ambiente escolhido em 22.W6.1.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Fluxo de provisionamento testado no modelo escolhido com evidência.
2. [ ] RLS/membership impedem acesso cross-tenant em testes negativos.
3. [ ] Recuperação de acesso documentada e testada no nível acordado.
4. [ ] Demo mode não é usado como prova de segurança.

## Tasks

- [ ] Ler decision record e delimitar file_scope.
- [ ] Implementar gaps vs estado atual.
- [ ] Testes de tenancy/RLS e evidência sanitizada.
- [ ] QG @architect.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Mudar de topologia sem nova decisão.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/**`
- `supabase/**`
- `packages/marketing-studio/**`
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
  story_id: "22.W6.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-18; status Draft. |
