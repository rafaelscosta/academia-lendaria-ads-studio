---
status: Done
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

> **Status:** Done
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
| **Status** | Done |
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

1. [x] Preflight UI/API executa doctor sem --pack-only (ou equivalente full) e lista blockers.
2. [x] Gerar lote desabilitado ou bloqueado com mensagem se doctor falhar.
3. [x] Docs/requirements mencionam ImageMagick e Codex além de pip deps.

## Tasks

- [x] Wire full doctor.
- [x] UI blockers.
- [x] Docs.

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

Grok 4.5 (Mode 8 · sinkra-full-cycle · no subagents)

### Debug Log References

- `npx vitest run server/creative-factory/creative-factory.test.ts src/components/creative-factory/real-creative-factory.test.tsx` → **24/24 pass**
- `npx tsc -p tsconfig.json --noEmit` → exit 0
- `npx tsc -p tsconfig.server.json --noEmit` → exit 0
- `git diff --check` → clean
- Fan-in base `55ba597…` ancestral confirmado; deps 23.W2.3 + 23.W2.4 Done

### Completion Notes List

1. **Full doctor no runner:** `runCreativeFactoryDoctor` + `buildCreativeFactoryDoctorArgs` (default sem `--pack-only`); `CreativeFactoryLocalRunner.run` executa doctor full antes de stage/gerar e falha fechado com lista de blockers acionáveis.
2. **API preflight:** `GET /api/local/creative-factory/doctor` (composition routes) com `pythonPath` multi-OS.
3. **UI:** `RealCreativeFactory` carrega doctor (cache de sessão + Reverificar), lista blockers, desabilita **Gerar lote real** com title/mensagem.
4. **Docs:** `requirements.txt` + `SKILL.md` (espelho `.agents`) + `README.md` declaram Python, pip, ImageMagick e Codex CLI.
5. **Pack-only preservado** só no stage de contrato de pack (não substitui preflight de ambiente).
6. **HBs intactos** (não tocados).

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/composition/routes/creative-factory-routes.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx` | MODIFY |
| `apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts` | MODIFY |
| `.claude/skills/ads-creative-factory/requirements.txt` | MODIFY |
| `.claude/skills/ads-creative-factory/SKILL.md` | MODIFY |
| `.agents/skills/ads-creative-factory/requirements.txt` | MODIFY |
| `.agents/skills/ads-creative-factory/SKILL.md` | MODIFY |
| `README.md` | MODIFY |
| `docs/stories/epic-23/STORY-23.W5.2-creative-factory-doctor-deps.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W5.2 only; no close) |

## QA Results

```yaml
qa_results:
  story_id: "23.W5.2"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:43:00Z"
  gate_file: "docs/qa/gates/23.W5.2-creative-factory-doctor-deps.yml"
  summary: >
    AC1–AC3 verificados em disco: doctor full (sem --pack-only) no runner e API,
    UI desabilita Gerar lote com blockers acionáveis, docs/requirements declaram
    ImageMagick/Codex/Python. 24/24 testes, typecheck limpo. HBs intactos. AUTH-1.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W5.2"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-20T03:43:00Z"
  tools_executed:
    - "vitest creative-factory + real-creative-factory (24/24 PASS)"
    - "tsc tsconfig.json + tsconfig.server.json (exit 0)"
    - "git diff --check (clean)"
    - "on-disk AC evidence review"
  gate_file: "docs/qa/gates/23.W5.2-creative-factory-doctor-deps.yml"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-20 | @po (Pax / Grok) | Validated for Wave W5 — Draft → Ready (GO real; preflight only; AUTH-1). |
| 2026-07-20 | @dev (Grok 4.5) | Implementação full doctor + UI blockers + docs; testes 24/24; Ready → InProgress. |
| 2026-07-20 | @qa (Grok 4.5) | QG PASS (96). Gate file escrito. status permanece InProgress até close. |
| 2026-07-20 | @po (Grok 4.5) | Close: status → Done; epic-23-state nó 23.W5.2 Done; CHK-8 skip (deploy none); HBs intactos; AUTH-1. |
