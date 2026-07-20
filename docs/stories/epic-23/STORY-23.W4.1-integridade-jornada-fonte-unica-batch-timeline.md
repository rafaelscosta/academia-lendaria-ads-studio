---
status: Ready
story_id: "23.W4.1"
title: "Integridade da Jornada: fonte única, pending/batch e timeline"
epic: 23
wave: "W4"
master_plan_ref: "AH-15"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5", "23.W3.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/project-overview.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-activity.tsx"
  - "apps/academia-lendaria-ads-studio/server/project-status/**"
  - "docs/stories/epic-23/**"
audit_findings: ["3.1", "3.2", "3.3", "3.4", "3.5", "3.7"]
post_pilot: false
---

# STORY-23.W4.1 — Integridade da Jornada: fonte única, pending/batch e timeline

> **Status:** Ready
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5, 23.W3.3
> **Master plan:** AH-15 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 3.1, 3.2, 3.3, 3.4, 3.5, 3.7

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
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5, 23.W3.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-15 |
| **Wave** | W4 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Uma fonte de verdade no Overview (snapshot servidor); distinguir pending vs confirmed; confirmação em lote/auto-hash; timeline com eventos de intake; fallback de lifecycle com run sucesso; AbortSignal na troca de projeto.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Overview não mostra contagens contraditórias store×servidor para o mesmo critério.
2. [ ] Artefato pending_confirmation aparece visualmente distinto de ausente; primaryDone policy documentada (auto-confirm por hash OU pending conta como 'no disco').
3. [ ] Confirmação em lote disponível.
4. [ ] Projetos importados não ficam com activity 'unavailable' sem explicação — há eventos ou empty state explicativo.
5. [ ] Run skill sucesso não mascara como idle se arquivo existe (pós W1 recognition).

## Tasks

- [ ] Unificar overview data source.
- [ ] Batch confirm API/UI.
- [ ] Timeline intake events.
- [ ] AbortSignal.
- [ ] Tests.

## Dev Notes

Depende fortemente de W1 recognition+globs.

### Fora de escopo

- Campanhas e2e (W4.2).

### Rollback

Reverter UI para confirmed-only e activity outbox-only.

## Testes requeridos

- Journey/overview component tests.
- Batch confirm unit.

## Riscos

- Mudar primaryDone pode 'completar' etapas cedo demais — product policy explícita.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/project-overview.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-artifacts.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/server/project-status/**`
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
  story_id: "23.W4.1"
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
  story_id: "23.W4.1"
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
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10) — Draft→Ready; wave W4 preflight; base `380000b`; HB-META-ADS-ADR OPEN. |
