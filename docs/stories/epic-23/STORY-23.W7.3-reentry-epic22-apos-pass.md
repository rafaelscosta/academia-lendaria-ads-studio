---
status: Draft
story_id: "23.W7.3"
title: "Re-entry Epic 22 W3/W4 somente após PASS do hardening"
epic: 23
wave: "W7"
master_plan_ref: "AH-33"
master_phase: "AUDIT-HARDENING"
effort: "3h"
deploy_type: none
task_mode: EXECUTAR
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W7.2"]
accountable: "Pedro Valério"
human_gate: true
file_scope: shared
touched_paths:
  - "docs/stories/epic-23/**"
  - "docs/stories/epic-22/**"
  - "docs/MASTER-PLAN-2026-STUDENT-RELEASE.md"
audit_findings: []
post_pilot: false
---

# STORY-23.W7.3 — Re-entry Epic 22 W3/W4 somente após PASS do hardening

> **Status:** Draft
> **Estimated effort:** 3h
> **Depends on:** 23.W7.2
> **Master plan:** AH-33 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:**

## Executor Assignment

```yaml
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Draft |
| **Effort** | 3h |
| **Executor** | @po |
| **Quality Gate** | @architect |
| **depends_on** | 23.W7.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-33 |
| **Wave** | W7 |
| **file_scope** | shared |
| **human_gate** | True |

## Objetivo

Com GO do piloto Windows e waves críticas PASS, atualizar master plan/estado Epic 22 para reabrir W3 (jornada humana) e W4 (npm) — sem apagar histórico Epic 22 e sem pular canário gates.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Critério PASS Epic 23 documentado (W1–W4 P0 + W2 Windows + W7.2 GO).
2. [ ] Se PASS: nota de re-entry em Epic 22 state/master plan liberando 22.W3/W4 conforme dependências.
3. [ ] Se NO_GO: lista de rework stories; re-entry permanece bloqueado.
4. [ ] Nenhum push/PR/merge automático.

## Tasks

- [ ] Avaliar evidence W7.2.
- [ ] Atualizar estados.
- [ ] Comunicar accountable.

## Dev Notes

Só documentação/estado. Escrita em epic-22/** permitida nesta story de re-entry (não nesta materialização).

### Fora de escopo

- Implementar features.
- Publicar npm.

### Rollback

Manter bloqueio re-entry.

## Testes requeridos

- N/A docs consistency.

## Riscos

- Pressão para canário sem Windows GO — recusar.

## Human Gate

Re-entry depende de GO humano em 23.W7.2 e QG @architect no pacote de evidências.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-23/**`
- `docs/stories/epic-22/**`
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md`


## Dispatch Gate (PO — 2026-07-20)

- **Status:** Draft (NÃO promovida para execução).
- **Human blocker:** `HB-REENTRY-EPIC22` = **BLOCKED_UNTIL_W7_2_GO**.
- **Pré-requisito:** 23.W7.2 com GO humano real de Pedro (evidência assinada).
- **Proibido:** reabrir 22.W3/W4, inventar PASS Epic 23, ou promover esta story nesta fase.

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
  story_id: "23.W7.3"
  verdict: PENDING
  score: null
  findings: []
  all_acs_verified: false
  reviewed_by: "@architect"
  reviewed_at: null
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W7.3"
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
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Confirmado BLOCKED_UNTIL_W7_2_GO; sem promoção Ready/execução; HB-REENTRY intacto. |
