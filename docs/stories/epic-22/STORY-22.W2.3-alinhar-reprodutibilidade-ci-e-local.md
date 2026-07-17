---
status: Draft
story_id: "22.W2.3"
title: "Alinhar reprodutibilidade CI e local"
epic: 22
wave: "W2"
master_plan_ref: "MP-05"
master_phase: "P1"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W2.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-22/**"
  - "docs/qa/**"
  - "apps/academia-lendaria-ads-studio/package.json"
  - ".github/workflows/quality.yml"
---

# STORY-22.W2.3 — Alinhar reprodutibilidade CI e local

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 22.W2.2
> **Master plan:** MP-05 (P1)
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
| **Effort** | 3h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 22.W2.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-05 |

## Objetivo

Documentar e provar os mesmos comandos do workflow quality em ambiente local com Node 22 e Python 3.12.

## Contexto e reconciliação

- Workflow main: Node 22 + npm ci no app; Python 3.12 + unittest Creative Factory.
- Pacote marketing-studio exige engines node >=22 <23.

## Acceptance Criteria

1. [ ] Documento docs/stories/epic-22/evidence/CI-LOCAL-PARITY.md lista comandos 1:1 com quality.yml e resultado local PASS/FAIL com versões de runtime.
2. [ ] Node reportado está em 22.x; Python em 3.12.x (ou desvio justificado e aprovado por @qa).
3. [ ] Qualquer drift de script entre package.json e workflow é corrigido ou registrado como bug com owner.
4. [ ] Nenhuma credencial é embutida nos comandos documentados.

## Tasks

- [ ] Extrair steps do quality.yml e executá-los localmente na ordem.
- [ ] Registrar versões (node -v, python --version, npm -v) e resultados.
- [ ] Corrigir drifts mínimos de script se necessário; senão só documentar.
- [ ] Atualizar evidência e story.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Publicar pacote ou alterar política de Node para fora de 22.x sem story própria.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-22/**`
- `docs/qa/**`
- `apps/academia-lendaria-ads-studio/package.json`
- `.github/workflows/quality.yml`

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
  story_id: "22.W2.3"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-05; status Draft. |
