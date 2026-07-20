---
status: Ready
story_id: "23.W5.2"
title: "Creative Factory doctor completo e deps declaradas"
epic: 23
wave: "W5"
master_plan_ref: "AH-21"
master_phase: "AUDIT-HARDENING"
effort: "5h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.3", "23.W2.4"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx"
  - ".claude/skills/ads-creative-factory/**"
  - "docs/**"
  - "docs/stories/epic-23/**"
audit_findings: ["5.2", "5.3"]
post_pilot: false
---

# STORY-23.W5.2 — Creative Factory doctor completo e deps declaradas

> **Status:** Ready
> **Estimated effort:** 5h
> **Depends on:** 23.W2.3, 23.W2.4
> **Master plan:** AH-21 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.2, 5.3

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
| **Effort** | 5h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W2.3, 23.W2.4 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-21 |
| **Wave** | W5 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Rodar doctor completo (não só --pack-only) antes de gerar lote; declarar ImageMagick/Codex/Python nas docs/requirements do aluno; blockers acionáveis na UI.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [ ] Preflight UI/API executa doctor sem --pack-only (ou equivalente full) e lista blockers.
2. [ ] Gerar lote desabilitado ou bloqueado com mensagem se doctor falhar.
3. [ ] Docs/requirements mencionam ImageMagick e Codex além de pip deps.

## Tasks

- [ ] Wire full doctor.
- [ ] UI blockers.
- [ ] Docs.

## Dev Notes

doctor.py já tem checks; app os pulava.

### Fora de escopo

- Carousel/likeness.

### Rollback

Voltar --pack-only.

## Testes requeridos

- Runner doctor flag test.
- UI disabled state.

## Riscos

- Doctor lento — cachear resultado por sessão.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
- `apps/academia-lendaria-ads-studio/src/components/real-creative-factory.tsx`
- `.claude/skills/ads-creative-factory/**`
- `docs/**`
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
  story_id: "23.W5.2"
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
  story_id: "23.W5.2"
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
