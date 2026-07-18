---
status: Ready
story_id: "23.W2.2"
title: "Paths, spawn .cmd e normalização multi-OS"
epic: 23
wave: "W2"
master_plan_ref: "AH-07"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.1"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  - "apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["8.2", "8.3", "8.4", "8.8"]
post_pilot: false
---

# STORY-23.W2.2 — Paths, spawn .cmd e normalização multi-OS

> **Status:** Ready
> **Estimated effort:** 7h
> **Depends on:** 23.W2.1
> **Master plan:** AH-07 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 8.2, 8.3, 8.4, 8.8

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
| **depends_on** | 23.W2.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-07 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Normalizar comparação de raiz de skill por path.sep/realpath; resolver executáveis .cmd/.exe no Windows para Codex/npm/supabase; normalizar casing de paths no worker.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Skill path em Windows com \ passa o guard de raiz canônica.
2. [ ] spawn de codex/npm/supabase funciona com shims .cmd (shell ou resolve exe) sem mascarar 'CLI não instalado' quando for erro de spawn.
3. [ ] Comparações de path no worker são case-normalize onde a plataforma exige.
4. [ ] Testes unitários com path.win32 mocks.

## Tasks

- [ ] Fix startsWith root.
- [ ] Helper resolvePlatformCommand.
- [ ] Normalizar paths worker.
- [ ] runtime-load-gate spawn.

## Dev Notes

Não enfraquecer allowlist de env do subprocesso Codex.

### Fora de escopo

- Python (W2.3).
- Preflight UX (W2.4).

### Rollback

Reverter guards/spawn ao pré-story.

## Testes requeridos

- Unit path root matrix.
- Spawn resolution unit.

## Riscos

- shell:true amplo — preferir resolve de caminho absoluto do shim.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs`
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts`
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
  story_id: "23.W2.2"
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
  story_id: "23.W2.2"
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
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
