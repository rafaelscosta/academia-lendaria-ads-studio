---
status: Draft
story_id: "22.W2.1"
title: "Habilitar execução remota do workflow quality"
epic: 22
wave: "W2"
master_plan_ref: "MP-03"
master_phase: "P1"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@devops"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["22.W1.2"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - ".github/workflows/quality.yml"
  - "docs/stories/epic-22/**"
  - "docs/qa/**"
---

# STORY-22.W2.1 — Habilitar execução remota do workflow quality

> **Status:** Draft
> **Estimated effort:** 4h
> **Depends on:** 22.W1.2
> **Master plan:** MP-03 (P1)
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
| **depends_on** | 22.W1.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | MP-03 |

## Objetivo

Obter uma execução completa e observável de .github/workflows/quality.yml (jobs app-quality e creative-factory-python) com steps executados, não falha pré-runner.

## Contexto e reconciliação

- Evidência 2026-07-17: runs em main concluem failure em ~4–8s com steps: [] (ex.: run 29610120499) — sintoma de falha antes do runner executar o job.
- YAML em main já usa runs-on: ubuntu-latest e Node 22 / Python 3.12.
- Não contornar CI vermelho com merge administrativo (critério master plan §5).

## Acceptance Criteria

1. [ ] Pelo menos uma run de quality em branch/PR de prova lista steps com timestamps e logs baixáveis para app-quality e creative-factory-python.
2. [ ] Se a causa for billing/permissões de org, a story fica Blocked com evidência objetiva e handoff ao accountable humano — sem contornar o gate.
3. [ ] Nenhuma alteração remove checks obrigatórios nem troca fail-closed por continue-on-error nos gates de qualidade.
4. [ ] Comando/URL da run bem-sucedida (ou do bloqueio) registrados na evidência sanitizada.

## Tasks

- [ ] Reproduzir falha atual e capturar diagnóstico (annotations, permissions, billing, runner labels).
- [ ] Aplicar correção de infraestrutura autorizada OU registrar Blocked com handoff humano se a correção exigir console GitHub/billing.
- [ ] Disparar workflow_dispatch ou PR de prova e arquivar URL + resumo de steps.
- [ ] Atualizar story/evidence; sem push se AUTH-1 exigir handoff @devops humano.

## Dev Notes

- Fonte canônica do plano: `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`.
- Autoridade: implementação @dev; arquitetura @architect; UX @ux-design-expert; QA @qa; push/PR/merge/deploy somente @devops.
- Pipeline sinkra-wave-execute **nunca** faz `git push`, tag, PR ou merge (AUTH-1).
- Não inventar autorização jurídica, credencial npm, billing/runner, topologia ou resultado de piloto humano.
- Skills canônicas em `.claude/skills/`; espelho `.agents/skills/` não deve divergir se tocado.
- Publicação em plataformas de anúncios permanece ação humana explícita.

### Fora de escopo

- Desabilitar o gate ou aprovar merge com CI vermelho.

## Human Gate (não automatizar)

Billing/runner/org settings no GitHub Actions podem exigir ação humana de Pedro/owner. Agente documenta evidência e handoff; não inventa disponibilidade de runner.

Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `.github/workflows/quality.yml`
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
  story_id: "22.W2.1"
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
| 2026-07-17 | @po (Grok PM bootstrap) | Story materializada a partir do master plan MP-03; status Draft. |
