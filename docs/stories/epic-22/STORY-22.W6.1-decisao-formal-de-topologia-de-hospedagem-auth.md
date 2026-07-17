---
status: Draft
story_id: "22.W6.1"
title: "Decisão formal de topologia de hospedagem/auth"
epic: 22
wave: "W6"
master_plan_ref: "MP-17"
master_phase: "P5"
effort: "3h"
deploy_type: none
task_mode: VALIDAR
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W5.3"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/decisions/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W6.1 — Decisão formal de topologia de hospedagem/auth

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 22.W5.3
> **Master plan:** MP-17 (P5)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@architect"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 3h |
| **Executor** | @architect |
| **Quality Gate** | @po |
| **depends_on** | 22.W5.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-17 |

## Objetivo

Registrar a topologia da primeira turma com prós/contras, riscos e implicações de tenancy/auth.

## Contexto e reconciliação

- Modo demo local NÃO é estratégia de autenticação para alunos (master plan).

## Acceptance Criteria

1. [ ] ADR ou decision record versionado com opção escolhida e opções rejeitadas.
2. [ ] Assinatura/ack do accountable Pedro Valério registrada.
3. [ ] Implicações para migrations, RLS, billing e suporte listadas.
4. [ ] Enquanto decisão não existir, stories 22.W6.2/3 permanecem bloqueadas por depends_on.

## Tasks

- [ ] Facilitar decisão com opções concretas e riscos.
- [ ] Escrever decision record.
- [ ] Obter ack humano.
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Implementar a topologia antes da decisão.

## Human Gate (não automatizar)

Decisão de topologia (local-first + Supabase do aluno vs hospedado multi-tenant) é humana. Não inventar topologia.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/decisions/**`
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
  story_id: "22.W6.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-17; status Draft. |
