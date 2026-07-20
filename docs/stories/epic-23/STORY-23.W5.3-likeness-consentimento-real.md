---
status: Ready
story_id: "23.W5.3"
title: "Likeness/person_authority: coletar e enviar consentimento real"
epic: 23
wave: "W5"
master_plan_ref: "AH-22"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W5.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["5.5"]
post_pilot: false
---

# STORY-23.W5.3 — Likeness/person_authority: coletar e enviar consentimento real

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W5.2
> **Master plan:** AH-22 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.5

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
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W5.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-22 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

UI coleta photoSha256/consentReference e envia personas/likeness_authorizations reais; servidor mantém fail-closed.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Selecionar persona pack com arquétipo person não falha por arrays vazios quando consentimento válido é fornecido.
2. [ ] Sem consentimento, fail-closed permanece com mensagem clara.
3. [ ] Campos do contrato runner.ts:38-42 preenchidos pela UI.
4. [ ] Testes UI+server.

## Tasks

- [ ] Form consentimento.
- [ ] Wire payload.
- [ ] Tests.

## Dev Notes

Não enfraquecer fail-closed do servidor.

### Fora de escopo

- Carousel (W5.5).

### Rollback

Restaurar personas:[].

## Testes requeridos

- Runner rejects empty likeness.
- UI submits fields.

## Riscos

- PII de foto — não versionar imagens de aluno.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx`
- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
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
  story_id: "23.W5.3"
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
  story_id: "23.W5.3"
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

| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
