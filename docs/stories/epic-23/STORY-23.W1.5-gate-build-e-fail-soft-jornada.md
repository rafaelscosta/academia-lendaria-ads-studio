---
status: Ready
story_id: "23.W1.5"
title: "Gate de build outputs×globs e fail-soft de contrato na jornada"
epic: 23
wave: "W1"
master_plan_ref: "AH-05"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.2", "23.W1.3", "23.W1.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-*.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["2.6", "3.6"]
post_pilot: false
---

# STORY-23.W1.5 — Gate de build outputs×globs e fail-soft de contrato na jornada

> **Status:** Ready
> **Estimated effort:** 6h
> **Depends on:** 23.W1.2, 23.W1.3, 23.W1.4
> **Master plan:** AH-05 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 2.6, 3.6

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
| **Status** | Ready |
| **Effort** | 6h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.2, 23.W1.3, 23.W1.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-05 |
| **Wave** | W1 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Falhar o build em mismatch outputs×globs×SKILL e degradar a jornada para somente-leitura com diagnóstico quando o pin/contrato divergir, em vez de apagar a UI.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] generate-skill-catalog (ou script irmão) falha se output declarado não tiver glob e vice-versa (amostra controlada).
2. [ ] UI de jornada, ao receber divergência de pin, mostra relatório (arquivo, esperado×encontrado) e modo read-only — não some sem mensagem.
3. [ ] Caminho pin OK permanece inalterado funcionalmente.
4. [ ] Testes cobrem fail build e mensagem UI/API de mismatch.

## Tasks

- [ ] Adicionar validação cruzada no gerador.
- [ ] Trocar throw engolido nos callers por error tipado + UI.
- [ ] Evidência de antes/depois com pin forçado divergente em teste.

## Dev Notes

Fecha W1. Depende de recognition e globs alinhados para não gerar ruído.

### Fora de escopo

- Windows portability.
- Confirmação em lote.

### Rollback

Remover validação do gerador; restaurar throw/unavailable anterior.

## Testes requeridos

- Build fail fixture.
- Component/API test fail-soft.

## Riscos

- Falso positivo na validação de SKILL se parser frágil — começar por outputs×globs estritos.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-*.tsx`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

_Pendente — preencher na execução._

### Debug Log References

_Pendente._

### Completion Notes List

_Pendente._

### File List

_Pendente — listar arquivos realmente tocados._

## QA Results

```yaml
qa_results:
  story_id: "23.W1.5"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@qa"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W1.5"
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
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Ready. |
