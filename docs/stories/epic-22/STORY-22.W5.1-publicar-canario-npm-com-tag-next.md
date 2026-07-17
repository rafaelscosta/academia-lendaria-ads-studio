---
status: Draft
story_id: "22.W5.1"
title: "Publicar canário npm com tag next"
epic: 22
wave: "W5"
master_plan_ref: "MP-14"
master_phase: "P4"
effort: "2h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W4.4"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "packages/marketing-studio/package.json"
  - "packages/marketing-studio/CHANGELOG.md"
---

# STORY-22.W5.1 — Publicar canário npm com tag next

> **Status:** Draft
> **Estimated effort:** 2h
> **Depends on:** 22.W4.4
> **Master plan:** MP-14 (P4)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@devops"
quality_gate: "@po"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 2h |
| **Executor** | @devops |
| **Quality Gate** | @po |
| **depends_on** | 22.W4.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-14 |

## Objetivo

Publicar a versão canária com dist-tag next após gates P1–P3 aplicáveis.

## Contexto e reconciliação

- Critério master plan: não publicar latest enquanto P1–P3 não estiverem verdes.

## Acceptance Criteria

1. [ ] Versão publicada com tag next verificável via npm view.
2. [ ] Tag latest NÃO aponta para o canário nesta story.
3. [ ] Changelog da versão e commit/SHA de origem registrados.
4. [ ] Se publish for bloqueado por credencial/decisão, status Blocked com evidência — sem fingir sucesso.

## Tasks

- [ ] Verificar pré-condições P1–P3 e manifesto.
- [ ] Handoff humano para publish com tag next.
- [ ] Validar npm view e registrar evidência pública (sem tokens).
- [ ] QG @po.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Promover latest (W9).

## Human Gate (não automatizar)

Publicação npm é ação humana explícita com credencial. Proibido latest na primeira execução.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `packages/marketing-studio/package.json`
- `packages/marketing-studio/CHANGELOG.md`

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
  story_id: "22.W5.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-14; status Draft. |
