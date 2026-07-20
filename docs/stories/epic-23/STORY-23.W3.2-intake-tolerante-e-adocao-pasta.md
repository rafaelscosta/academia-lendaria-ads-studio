---
status: Ready
story_id: "23.W3.2"
title: "Intake tolerante e adoção de pasta existente"
epic: 23
wave: "W3"
master_plan_ref: "AH-12"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W3.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/project-provisioning.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/src/components/projects-home.tsx"
  - "docs/stories/epic-23/**"
audit_findings: ["1.6", "1.7"]
post_pilot: false
---

# STORY-23.W3.2 — Intake tolerante e adoção de pasta existente

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W3.1
> **Master plan:** AH-12 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.6, 1.7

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
| **depends_on** | 23.W3.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-12 |
| **Wave** | W3 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Oferecer adoção quando slug=pasta existente; filtrar allowlist item a item com preview dos rejeitados (não abortar pasta inteira).

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Criar projeto com nome de pasta existente oferece adoção em vez de root-ownership-conflict genérico (conflito real de ownership permanece bloqueado).
2. [ ] Arquivo .docx/symlink/secret no meio da pasta não aborta o preview dos válidos; UI lista skipped com motivo.
3. [ ] Mensagem identifica o arquivo problemático.
4. [ ] Testes cobrem mixed folder e adopt path.

## Tasks

- [ ] Mudar collectFiles para soft-skip.
- [ ] Fluxo adopt no provisioning.
- [ ] UI copy.

## Dev Notes

docx de offerbook é caso de prova do relatório.

### Fora de escopo

- Binding persistente completo (W3.3).

### Rollback

Restaurar throw no primeiro inválido e conflict rígido.

## Testes requeridos

- Intake unit mixed allowlist.
- Provisioning adopt.

## Riscos

- Adotar pasta errada — exigir confirmação explícita.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/project-provisioning.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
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
  story_id: "23.W3.2"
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
  story_id: "23.W3.2"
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
