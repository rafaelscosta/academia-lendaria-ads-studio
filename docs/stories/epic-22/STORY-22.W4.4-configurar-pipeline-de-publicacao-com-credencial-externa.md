---
status: Draft
story_id: "22.W4.4"
title: "Configurar pipeline de publicação com credencial externa"
epic: 22
wave: "W4"
master_plan_ref: "MP-13"
master_phase: "P3"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W4.3"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - ".github/workflows/**"
  - "packages/marketing-studio/**"
  - "docs/stories/epic-22/**"
---

# STORY-22.W4.4 — Configurar pipeline de publicação com credencial externa

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W4.3
> **Master plan:** MP-13 (P3)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 4h |
| **Executor** | @devops |
| **Quality Gate** | @qa |
| **depends_on** | 22.W4.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-13 |

## Objetivo

Deixar o pipeline de release (pack, scan, provenance, publish gated) pronto com environment e credencial configurados fora do git.

## Contexto e reconciliação

- 21.W4.1 marcou pipeline Done no branch; publicação real ainda não ocorreu.

## Acceptance Criteria

1. [ ] Workflow de release exige environment protection / aprovação humana para publish.
2. [ ] Nenhum token npm ou .npmrc com secret é commitado.
3. [ ] Dry-run do pipeline (pack+scan+install) PASS documentado.
4. [ ] Runbook de rollback da versão canária escrito.

## Tasks

- [ ] Revisar workflow de release existente e gaps vs ACs.
- [ ] Documentar secrets necessários e quem os configura (humano).
- [ ] Provar dry-run sem publish.
- [ ] Handoff para configuração de secrets no GitHub por humano.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- npm publish latest.

## Human Gate (não automatizar)

Environment de release, secrets npm e aprovações humanas. Nunca inserir segredo no repositório. Agente só prepara workflow/docs.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `.github/workflows/**`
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
  story_id: "22.W4.4"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-13; status Draft. |
