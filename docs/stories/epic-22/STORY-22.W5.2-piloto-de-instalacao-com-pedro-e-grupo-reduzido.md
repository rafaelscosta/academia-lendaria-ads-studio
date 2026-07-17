---
status: Draft
story_id: "22.W5.2"
title: "Piloto de instalação com Pedro e grupo reduzido"
epic: 22
wave: "W5"
master_plan_ref: "MP-15"
master_phase: "P4"
effort: "6h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W5.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md"
  - "docs/qa/**"
---

# STORY-22.W5.2 — Piloto de instalação com Pedro e grupo reduzido

> **Status:** Draft
> **Estimated effort:** 6h
> **Depends on:** 22.W5.1
> **Master plan:** MP-15 (P4)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 6h |
| **Executor** | @qa |
| **Quality Gate** | @po |
| **depends_on** | 22.W5.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-15 |

## Objetivo

Instalar em projetos vazios e existentes; registrar OS, Node, tempo, diagnóstico e primeiro start.

## Contexto e reconciliação

- Fecha também o residual humano de 21.W5.1.

## Acceptance Criteria

1. [ ] Pelo menos 2 ambientes limpos + 1 projeto existente com relatos estruturados.
2. [ ] Pedro registra onboarding (evidência sanitizada).
3. [ ] Falhas classificadas preliminarmente (P0/P1/P2) sem omitir P0.
4. [ ] Nenhum segredo de aluno versionado.

## Tasks

- [ ] Publicar roteiro de piloto e template de relato.
- [ ] Coletar relatos de Pedro + grupo.
- [ ] Agregar matriz de resultados.
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Ampliar para turma inteira antes da triagem P0/P1.

## Human Gate (não automatizar)

Pedro e pilotos humanos instalam em máquinas reais. Agente fornece roteiro e agrega relatos.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md`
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
  story_id: "22.W5.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-15; status Draft. |
