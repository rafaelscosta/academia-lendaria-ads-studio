---
status: Draft
story_id: "22.W2.2"
title: "Corrigir gate de privacidade do diff de CI"
epic: 22
wave: "W2"
master_plan_ref: "MP-04"
master_phase: "P1"
effort: "5h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W2.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/**"
  - "docs/stories/epic-22/**"
  - "docs/qa/**"
---

# STORY-22.W2.2 — Corrigir gate de privacidade do diff de CI

> **Status:** Draft
> **Estimated effort:** 5h
> **Depends on:** 22.W2.1
> **Master plan:** MP-04 (P1)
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
| **Effort** | 5h |
| **Executor** | @dev |
| **Quality Gate** | @architect |
| **depends_on** | 22.W2.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-04 |

## Objetivo

Manter o gate de privacidade fail-closed para segredo/PII/path absoluto/payload privado reais, mas avaliar o delta correto sem bloquear fixtures de teste sintéticas seguras.

## Contexto e reconciliação

- origin/main já contém 82d1d85 (CI diff privacy gate source-aware, Story 18.W3.1). Esta story verifica se o bloqueio residual do master plan ainda existe e só implementa delta necessário.
- Não enfraquecer o scanner para passar CI às custas de vazamento real.

## Acceptance Criteria

1. [ ] gate:runtime:ci (ou equivalente no workflow) passa em um PR de prova quando o diff contém apenas fixtures sintéticas autorizadas.
2. [ ] Injeção controlada de segredo/PII/path absoluto em fixture de prova ainda falha o gate (teste negativo documentado).
3. [ ] Baseline do diff documentado: base ref, paths incluídos/excluídos e racional.
4. [ ] Nenhum .env, token real ou dado de aluno é versionado como “exceção”.

## Tasks

- [ ] Reproduzir localmente o comando do gate de privacidade contra main e contra um diff sintético.
- [ ] Se 82d1d85 já satisfaz os ACs, registrar evidência PASS sem mudança de código e fechar como verificação.
- [ ] Caso contrário, implementar correção mínima source-aware + testes; manter fail-closed.
- [ ] Anexar evidência e File List real.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Desligar o gate ou whitelistar paths de produção com dados reais.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/**`
- `docs/stories/epic-22/**`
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
  story_id: "22.W2.2"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-04; status Draft. |
