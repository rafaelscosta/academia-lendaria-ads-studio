---
status: Draft
story_id: "22.W4.3"
title: "Fechar contrato de instalação em projeto vazio"
epic: 22
wave: "W4"
master_plan_ref: "MP-12"
master_phase: "P3"
effort: "4h"
deploy_type: none
task_mode: VALIDAR
executor: "@qa"
quality_gate: "@dev"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W4.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md"
  - "packages/marketing-studio/**"
---

# STORY-22.W4.3 — Fechar contrato de instalação em projeto vazio

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W4.2
> **Master plan:** MP-12 (P3)
> **Accountable:** Pedro Valério

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@dev"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 4h |
| **Executor** | @qa |
| **Quality Gate** | @dev |
| **depends_on** | 22.W4.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-12 |

## Objetivo

Provar em projeto vazio com Node 22: install (tarball ou registry se já houver), init, doctor, status, start, stop; idempotência e não-sobrescrita destrutiva.

## Contexto e reconciliação

- 21.W5.1 já tem smoke técnico PASS em tarball; falta fechar contrato pós-manifesto e eventual install de registry.

## Acceptance Criteria

1. [ ] Matriz de comandos PASS em Node 22 com outputs JSON/humanos esperados.
2. [ ] Segunda execução de init não destrói .env/projetos/config existente.
3. [ ] doctor distingue bloqueios obrigatórios vs opcionais com próximo comando.
4. [ ] start/status/stop: frontend e BFF healthy; stop encerra PIDs do projeto.

## Tasks

- [ ] Criar projeto temporário fora do monorepo e executar matriz.
- [ ] Testar idempotência e ausência de secrets no tree gerado.
- [ ] Registrar evidência e gaps vs 21.W5.1.
- [ ] QG @dev (revisão de contrato/comportamento).

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Piloto humano Pedro (coberto em W5).

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md`
- `packages/marketing-studio/**`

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
  story_id: "22.W4.3"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  dev_agent_record_complete: false
  reviewed_by: "@dev"
  reviewed_at: null
  tools_executed: []
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-12; status Draft. |
