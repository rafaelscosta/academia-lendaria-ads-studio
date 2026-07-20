---
status: Ready
story_id: "23.W3.3"
title: "Vínculo pasta↔projeto e re-scan sob demanda"
epic: 23
wave: "W3"
master_plan_ref: "AH-13"
master_phase: "AUDIT-HARDENING"
effort: "6h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W3.2"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/src/**"
  - "apps/academia-lendaria-ads-studio/supabase/**"
  - "docs/stories/epic-23/**"
audit_findings: ["1.5", "1.8"]
post_pilot: false
---

# STORY-23.W3.3 — Vínculo pasta↔projeto e re-scan sob demanda

> **Status:** Ready
> **Estimated effort:** 6h
> **Depends on:** 23.W3.2
> **Master plan:** AH-13 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.5, 1.8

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
| **depends_on** | 23.W3.2 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-13 |
| **Wave** | W3 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Persistir binding pasta↔projeto e expor re-scan ('Verificar novos materiais') sem reexecutar o fluxo completo de intake cego.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Binding pasta (path/slug) persiste com o projeto.
2. [ ] Ação de re-scan detecta arquivos novos/alterados na pasta bound.
3. [ ] Sem watcher obrigatório (polling/on-demand OK).
4. [ ] RLS/migrations se necessário com rollback.

## Tasks

- [ ] Schema/campo binding se preciso.
- [ ] Endpoint rescan.
- [ ] UI botão.

## Dev Notes

Watcher é bônus fora de escopo se estourar effort.

### Fora de escopo

- chokidar watcher contínuo obrigatório.

### Rollback

Remover endpoint e campo; intake manual volta.

## Testes requeridos

- Rescan integration/unit.
- Migration test se houver.

## Riscos

- Migrations em ambiente aluno — documentar.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/src/**`
- `apps/academia-lendaria-ads-studio/supabase/**`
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
  story_id: "23.W3.3"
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
  story_id: "23.W3.3"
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
| 2026-07-19 | @po (Grok) | PO validate GO (10/10); Draft → Ready para wave W3; dep W2 satisfeita; fan-in base `7319248`. |
