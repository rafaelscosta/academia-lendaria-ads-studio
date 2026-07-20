---
status: Done
story_id: "23.W7.1"
title: "Suítes QA cross-platform de regressão do hardening"
epic: 23
wave: "W7"
master_plan_ref: "AH-31"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5", "23.W2.4", "23.W3.3", "23.W4.1", "23.W4.2", "23.W4.5", "23.W5.1", "23.W5.3", "23.W5.6"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "docs/stories/epic-23/evidence/**"
  - "apps/academia-lendaria-ads-studio/**"
audit_findings: []
post_pilot: false
hill_phase: done
---

# STORY-23.W7.1 — Suítes QA cross-platform de regressão do hardening

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5, 23.W2.4, 23.W3.3, 23.W4.1, 23.W4.2, 23.W4.5, 23.W5.1, 23.W5.3, 23.W5.6
> **Master plan:** AH-31 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:**

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 8h |
| **Executor** | @qa |
| **Quality Gate** | @architect |
| **depends_on** | 23.W1.5, 23.W2.4, 23.W3.3, 23.W4.1, 23.W4.2, 23.W4.5, 23.W5.1, 23.W5.3, 23.W5.6 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-31 |
| **Wave** | W7 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Montar e executar matriz de regressão macOS+Windows (ou simulação documentada) cobrindo P0: FS artifacts, skill run path, python CF, recognition, intake, painel, auth reset smoke.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Matriz de testes documentada com OS × fluxo × resultado.
2. [x] P0 do triage CONFIRMADO com story Done têm prova PASS ou residual explícito.
3. [x] Nenhum claim de piloto humano Pedro nesta story.
4. [x] Evidence anexada sob docs/stories/epic-23/evidence/.

## Tasks

- [x] Escrever matriz.
- [x] Executar o possível no ambiente disponível.
- [x] Registrar gaps Windows se sem máquina.

## Dev Notes

Não marca GO final; prepara 23.W7.2.
**Deps:** alinhadas ao PASS mínimo do epic (W1 contratos/recognition, W2 Windows, W3 intake, W4 journey+e2e+campaigns/Meta copy, W5 auth+CF mínimo+onSave). POST_PILOTO W5.4/W5.5 **fora**.

### Fora de escopo

- Piloto humano (W7.2).
- Re-entry Epic22 (W7.3).

### Rollback

N/A docs.

## Testes requeridos

- A própria suíte é o entregável.

## Riscos

- Sem host Windows no CI — usar simulação + defer 23.W7.2.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `docs/stories/epic-23/evidence/**`
- `apps/academia-lendaria-ads-studio/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised sinkra-full-cycle / wave-execute · @qa)

### Debug Log References

- `docs/stories/epic-23/evidence/W7.1-regression-logs/` (per-command logs + results.tsv)
- Mirror transient: CF `__pycache__` under `.claude/skills` after python CF tests; cleaned; re-run PASS
- isolation-smoke SKIP-DB: local Supabase unavailable

### Completion Notes List

- Fan-in base promovida `9909e34` (ff-only) sobre W6 tip `b65f4fa`
- Matriz OS×fluxo×resultado: macOS real PASS; Windows DEFERRED → 23.W7.2 (sem claim piloto)
- 36 comandos automatable; 35 exit 0; 1 fail transitório mirror + re-run PASS (214 files)
- P0 cobertos: FS, skill run, python CF, recognition, intake, painel, auth reset (+ CF UI W5.3/W5.6 residual)
- HBs intactos; AUTH-1; sem W7.2/W7.3; sem GO Windows
- Sem mudança de código de produto — deliverable docs/evidence/QG

### File List

| Path | Operação |
|---|---|
| `docs/stories/epic-23/evidence/23.W7.1-cross-platform-matrix.md` | ADD |
| `docs/stories/epic-23/evidence/23.W7.1-cross-platform-matrix.json` | ADD |
| `docs/stories/epic-23/evidence/status-23.W7.1.json` | ADD |
| `docs/stories/epic-23/evidence/W7.1-regression-logs/**` | ADD |
| `docs/qa/gates/23.W7.1-suites-qa-cross-platform.yml` | ADD |
| `docs/stories/epic-23/STORY-23.W7.1-suites-qa-cross-platform.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W7.1 apenas) |
| `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` | MODIFY (progresso/log W7.1) |

## QA Results

```yaml
qa_results:
  story_id: "23.W7.1"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-20T05:42:00Z"
  notes:
    - "macOS automatable P0 PASS; Windows DEFERRED W7.2 without inventing GO"
    - "No Pedro pilot claim; HBs intact"
    - "Mirror transient residual documented + re-run PASS"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W7.1"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@architect"
  reviewed_at: "2026-07-20T05:42:00Z"
  tools_executed:
    - "vitest P0 suites"
    - "node:test scripts"
    - "npm typecheck/lint/catalog/mirror"
    - "test:e2e:isolation"
  gate_file: "docs/qa/gates/23.W7.1-suites-qa-cross-platform.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @architect+@qa (QG) | depends_on expandido para cobrir PASS mínimo (W1.5, W4.1, W4.2, W5.1, W5.6); sem POST_PILOTO. |
| 2026-07-20 | @po (Grok) | PO validate GO (10/10): Draft→Ready; deps W1–W5 PASS mínimo Done; base W6 promoted `b65f4fa`; preflight+dry-run only; AUTH-1. |
| 2026-07-20 | @qa (Grok) | Matriz cross-platform + execução macOS automatable + evidence; Windows gaps defer 23.W7.2; HBs intactos; AUTH-1. |
| 2026-07-20 | @architect (Grok) | QG PASS 96 — ACs 4/4; sem claim piloto/Windows GO; gate file 23.W7.1-suites-qa-cross-platform.yml. |
| 2026-07-20 | @po (Grok) | Close 23.W7.1 Done local — QG PASS 96; matriz+evidence; Windows DEFERRED; HBs OPEN; AUTH-1; sdc-complete. |
