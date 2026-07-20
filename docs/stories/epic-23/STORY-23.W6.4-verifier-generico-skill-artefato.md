---
status: Done
story_id: "23.W6.4"
title: "Verifier genérico skill×artefato por catálogo"
epic: 23
wave: "W6"
master_plan_ref: "AH-29"
master_phase: "AUDIT-HARDENING"
effort: "4h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/verify-skill-contracts.mjs"
  - "docs/stories/epic-23/**"
audit_findings: ["7.6"]
post_pilot: false
hill_phase: done
---

# STORY-23.W6.4 — Verifier genérico skill×artefato por catálogo

> **Status:** Done
> **Estimated effort:** 4h
> **Depends on:** 23.W1.5
> **Master plan:** AH-29 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 7.6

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
| **Status** | Done |
| **Effort** | 4h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-29 |
| **Wave** | W6 |
| **file_scope** | shared |
| **human_gate** | False |
| **hill_phase** | done |

## Objetivo

Tornar verify-skill-contracts.mjs genérico: contratos do catálogo e projeto por argumento, não academia-fit/6 skills fixas.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] CLI aceita --project e deriva skills do catálogo.
2. [x] Não hardcoded academia-fit.
3. [x] Exit code ≠0 em mismatch.

## Tasks

- [x] Refatorar script.
- [x] Docs usage.
- [x] Sample run.

## Dev Notes

Ferramenta de higiene.

### Fora de escopo

- CI remoto Epic22.

### Rollback

Restaurar script antigo.

## Testes requeridos

- Script dry-run on fixture project.

## Riscos

- Projetos sem artefatos — exit codes documentados.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/verify-skill-contracts.mjs`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra full-cycle, story 23.W6.4, engine Mode 8, no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only c39d2ba…` (W6 Ready tip; ancestral `db01a5b` W5)
- Tests: `node --test scripts/verify-skill-contracts.test.mjs` → 11/11 pass
- Sample PASS: `--project …/23.W6.4-fixture-project --skills avatar-funil,espiao-do-concorrente,offerbook` exit 0
- Sample FAIL: same fixture `--skills avatar-funil,copy-funil` exit 1 (copy missing)
- Evidence: `docs/stories/epic-23/evidence/23.W6.4-verifier-generico.md`

### Completion Notes List

- Refatorado `verify-skill-contracts.mjs`: skills do catálogo + globs de unlock-rules; CLI `--project` obrigatório (sem default academia-fit).
- Fixture mínima + testes node:test cobrem PASS/FAIL/catalog-only/usage e ausência de hardcode.
- Exit codes documentados: 0 ok · 1 mismatch · 2 usage/config; `--allow-missing` para projetos parciais.
- HBs preservados (OPEN / BLOCKED_UNTIL_W7_2_GO). AUTH-1: sem push/PR/remoto.

### File List

| Path | Operação |
|---|---|
| `scripts/verify-skill-contracts.mjs` | MODIFY |
| `scripts/verify-skill-contracts.test.mjs` | ADD |
| `docs/stories/epic-23/evidence/23.W6.4-fixture-project/**` | ADD |
| `docs/stories/epic-23/evidence/23.W6.4-verifier-generico.md` | ADD |
| `docs/stories/epic-23/STORY-23.W6.4-verifier-generico-skill-artefato.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W6.4) |
| `docs/qa/gates/23.W6.4-verifier-generico-skill-artefato.yml` | ADD |
| `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` | MODIFY (row 23.W6.4 + Dev Log) |

## QA Results

```yaml
qa_results:
  story_id: "23.W6.4"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:47:00Z"
  gate_file: "docs/qa/gates/23.W6.4-verifier-generico-skill-artefato.yml"
  notes: |
    AC1: --project + catalog-driven skills verified (loadSkillContracts + CLI).
    AC2: no academia-fit default / no fixed CONTRACTS (source + behavioral tests).
    AC3: exit 1 on missing primary artifact (copy-funil fixture); exit 0 on present.
    Tests: node --test scripts/verify-skill-contracts.test.mjs → 11/11.
    L2: status remains InProgress (not mutated to Done by review).
    HBs intact. AUTH-1 local only.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W6.4"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T04:47:00Z"
  tools_executed:
    - "node --test scripts/verify-skill-contracts.test.mjs  # 11/11 exit 0"
    - "node scripts/verify-skill-contracts.mjs --project …/23.W6.4-fixture-project --skills avatar-funil,espiao-do-concorrente,offerbook  # exit 0"
    - "node scripts/verify-skill-contracts.mjs --project …/23.W6.4-fixture-project --skills avatar-funil,copy-funil  # exit 1"
    - "git diff --check c39d2ba..HEAD  # clean"
  gate_file: "docs/qa/gates/23.W6.4-verifier-generico-skill-artefato.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Grok) | Validated for Wave W6 — Draft→Ready (10/10); base `db01a5b`; AUTH-1; no launch. |
| 2026-07-20 | @dev (Grok) | Implementação: verifier genérico --project + catálogo; fixture; 11 testes; InProgress. |
| 2026-07-20 | @qa (Grok) | QG PASS (score 96); gate file; AC1–AC3 verified; status not Done. |
| 2026-07-20 | @po (Grok) | Close: status Done, hill_phase done, epic-state 23.W6.4 Done; deploy skipped; HBs intact; AUTH-1. |
