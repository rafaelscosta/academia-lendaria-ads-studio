---
status: Draft
story_id: "22.W6.3"
title: "Onboarding e suporte do aluno"
epic: 22
wave: "W6"
master_plan_ref: "MP-19"
master_phase: "P5"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W6.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "packages/marketing-studio/README.md"
  - "docs/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W6.3 — Onboarding e suporte do aluno

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W6.2
> **Master plan:** MP-19 (P5)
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
| **Effort** | 4h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 22.W6.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-19 |

## Objetivo

Atualizar README/guia do aluno com pré-requisitos, doctor, troubleshooting, reset seguro e canal de suporte.

## Contexto e reconciliação

- Ver master plan e inventário da Wave 1.

## Acceptance Criteria

1. [ ] Guia permite a um aluno novo completar empty → dashboard sem dev ao lado (revisão por @qa).
2. [ ] doctor e recovery commands estão corretos para Node 22.
3. [ ] Reset seguro não apaga projetos/ sem confirmação.
4. [ ] Canal de suporte e limitações do canário documentados.

## Tasks

- [ ] Atualizar README do pacote e docs de onboarding.
- [ ] Revisar com walkthrough de @qa.
- [ ] Corrigir lacunas encontradas.
- [ ] Registrar evidência.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Suporte 24/7 operacional fora do doc.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `packages/marketing-studio/README.md`
- `docs/**`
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
  story_id: "22.W6.3"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-19; status Draft. |
