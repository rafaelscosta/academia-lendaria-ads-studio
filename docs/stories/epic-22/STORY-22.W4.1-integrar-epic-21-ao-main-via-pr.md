---
status: Draft
story_id: "22.W4.1"
title: "Integrar Epic 21 ao main via PR"
epic: 22
wave: "W4"
master_plan_ref: "MP-10"
master_phase: "P3"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W1.1","22.W2.3","22.W3.5"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "packages/marketing-studio/**"
  - "docs/stories/epic-21/**"
  - "docs/stories/epic-22/**"
  - ".github/workflows/**"
---

# STORY-22.W4.1 — Integrar Epic 21 ao main via PR

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W1.1, 22.W2.3, 22.W3.5
> **Master plan:** MP-10 (P3)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 4h |
| **Executor** | @devops |
| **Quality Gate** | @architect |
| **depends_on** | 22.W1.1, 22.W2.3, 22.W3.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-10 |

## Objetivo

Preparar e (com ação humana) abrir PR da branch npm contra main atual incluindo workflow, runtime empacotado, docs e stories.

## Contexto e reconciliação

- Conteúdo Epic 21 existe no branch; main não tem o pacote.
- Depende de CI recuperado (W2) e jornada revalidada o suficiente (W3) antes de ampliar superfície em main.

## Acceptance Criteria

1. [ ] Branch de integração atualizada; diff revisado limitado ao runtime npm + docs/stories/CI de release.
2. [ ] Checklist de PR preenchido; CI quality deve ser exigido (sem bypass).
3. [ ] Agente não executa git push / gh pr create / merge sem autorização humana explícita nesta sessão — handoff documentado se faltar.
4. [ ] Após merge humano, main contém packages/marketing-studio e stories epic-21 (verificado por SHA).

## Tasks

- [ ] Preparar branch limpa pós-22.W1.1 e resumir diff estatístico.
- [ ] Produzir corpo de PR e checklist CI.
- [ ] Handoff @devops humano para push/PR/merge.
- [ ] Após merge, registrar SHA de main e atualizar state.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- npm publish.

## Human Gate (não automatizar)

Abertura de PR e merge são autoridade @devops humana. Pipeline da wave NUNCA faz push/PR/merge.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `packages/marketing-studio/**`
- `docs/stories/epic-21/**`
- `docs/stories/epic-22/**`
- `.github/workflows/**`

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
  story_id: "22.W4.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-10; status Draft. |
