---
status: Draft
story_id: "22.W3.2"
title: "Validar W4.1/W4.2/W4.3/W4.5 com checklist visual humano"
epic: 22
wave: "W3"
master_plan_ref: "MP-07"
master_phase: "P2"
effort: "6h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W3.1"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-17/**"
  - "docs/qa/**"
---

# STORY-22.W3.2 — Validar W4.1/W4.2/W4.3/W4.5 com checklist visual humano

> **Status:** Draft
> **Estimated effort:** 6h
> **Depends on:** 22.W3.1
> **Master plan:** MP-07 (P2)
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
| **depends_on** | 22.W3.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-07 |

## Objetivo

Validar provisionamento, requisitos inline, arquivamento, loader/estado de execução e replay headed (W4.5) em desktop/mobile com a checklist dos problemas já observados.

## Contexto e reconciliação

- W4.1/2/3/5: ReadyForHumanPilot + quality_gate_verdict PASS no state de main; human_session NOT_STARTED / pilot NOT_RUN.
- Checklist visual: selects tema escuro expandidos, texto sem overflow, requisitos na própria Jornada, progresso/erro/terminal inequívocos, arquivar projetos antigos.

## Acceptance Criteria

1. [ ] Checklist cobre W4.1, W4.2, W4.3 e W4.5 com PASS/FAIL por item e viewport (desktop + 390px).
2. [ ] Problemas já observados no master plan são re-testados explicitamente (selects dark, overflow, requisitos inline, estados de execução, arquivar).
3. [ ] W4.5 headed/replay: evidência de campanha draft e zero mutação Meta, ou bloqueio reproduzível.
4. [ ] Resultados humanos não são fabricados; se a sessão não ocorrer, status permanece ReadyForHumanPilot/Blocked.

## Tasks

- [ ] Montar checklist unificada a partir das stories 17.W4.1–3 e 17.W4.5.
- [ ] Conduzir ou facilitar sessão humana; registrar evidência sanitizada.
- [ ] Atualizar estados das stories 17.W4.* apenas com resultado real.
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Publicação em Meta Ads.

## Human Gate (não automatizar)

Sessão humana obrigatória para aceite visual/operacional. Implementação técnica já ReadyForHumanPilot em main.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-17/**`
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
  story_id: "22.W3.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-07; status Draft. |
