---
status: Done
story_id: "23.W2.3"
title: "Resolução Python multi-OS injetada no wiring da Creative Factory"
epic: 23
wave: "W2"
master_plan_ref: "AH-08"
master_phase: "AUDIT-HARDENING"
effort: "4h"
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
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts"
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/**"
  - "docs/stories/epic-23/**"
audit_findings: ["5.1"]
post_pilot: false
hill_phase: done
---

# STORY-23.W2.3 — Resolução Python multi-OS injetada no wiring da Creative Factory

> **Status:** Done
> **Estimated effort:** 4h
> **Depends on:** 23.W2.1
> **Master plan:** AH-08 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 5.1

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
| **depends_on** | 23.W2.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-08 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Resolver python/py/python3 (override PYTHON/PYTHON_PATH) e injetar pythonPath em catalog, brand-pack e runner no composition root.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Sem python3 no PATH mas com python/py, catalog/brand-pack/runner usam o binário resolvido.
2. [x] Env PYTHON ou PYTHON_PATH sobrescreve a resolução.
3. [x] Mensagem de erro amigável se nenhum interpretador for encontrado.
4. [x] Teste unitário da resolução com mocks de which/PATH.

## Tasks

- [x] Implementar resolvePythonBinary.
- [x] Passar pythonPath no wiring.
- [x] Testes.

## Dev Notes

Parâmetro pythonPath já existe nos serviços; o gap é wiring.

### Fora de escopo

- Doctor completo (W5.2).
- ImageMagick install.

### Rollback

Remover injeção; default python3.

## Testes requeridos

- resolvePythonBinary unit.
- Composition smoke opcional.

## Riscos

- py launcher Windows com args -3 — documentar.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/**`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra full-cycle, no subagents)

### Debug Log References

- Fan-in: `git merge --ff-only a885ce5` (23.W2.1 Done) → HEAD post-fan-in `a885ce5`.
- `npm ci` em `apps/academia-lendaria-ads-studio` (nunca `npm install`).
- Unit: `npx vitest run server/creative-factory/resolve-python.test.ts` → 11/11 PASS.
- Composition + fan-in regression: runtime-composition + startup-smoke + open-nofollow-safe → 28/28 PASS.
- `npx tsc -p tsconfig.server.json --noEmit` → 0 errors.
- Catalog/brand-pack live CLI failures por `ModuleNotFoundError: yaml` no Python do host = **fora de escopo** (W5.2 deps); não regredido por este wiring.

### Completion Notes List

1. **Fan-in 23.W2.1** (obrigatório): ff-only de `a885ce5` (openNoFollowSafe + storage/media/artifact-fs) antes da implementação.
2. **`resolvePythonBinary`** em `server/creative-factory/resolve-python.ts`: override `PYTHON_PATH`/`PYTHON` → candidatos win32 `python|py|python3` / *nix `python3|python`; `PythonBinaryNotFoundError` amigável; nota `py -3` no header.
3. **Wiring composition root**: `composeRuntimeApplication` resolve uma vez e injeta em `createBrandPackBuilderService`, `createCreativeCatalogService` e `CreativeFactoryLocalRunner` (via `composeRuntimeAdapters.pythonPath`).
4. Testes unitários com which mock cobrem ACs 1–4 + contrato de injeção catalog com path ausente.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/creative-factory/resolve-python.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/creative-factory/resolve-python.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts` | MODIFY |
| `docs/stories/epic-23/STORY-23.W2.3-python-multi-os-creative-factory.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W2.3 only no close) |
| `docs/qa/gates/23.W2.3-python-multi-os-creative-factory.yml` | ADD (QG) |
| `docs/stories/epic-23/evidence/status-23.W2.3.json` | ADD (close) |

## QA Results

```yaml
qa_results:
  story_id: "23.W2.3"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:59:30Z"
  commit_sha: "c341150a20143c89eb0cf0495b3322d4b114bf27"
  gate_file: "docs/qa/gates/23.W2.3-python-multi-os-creative-factory.yml"
  notes: >
    AC1–AC4 verificados com testes reais (resolve-python 11/11 + composition smoke).
    Fan-in 23.W2.1@a885ce5 ff-only. Live PyYAML gaps = W5.2, não regressão 5.1.
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.3"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:59:30Z"
  tools_executed:
    - "npm ci (apps/academia-lendaria-ads-studio)"
    - "npx vitest run resolve-python + composition + nofollow (29 PASS)"
    - "npx tsc -p tsconfig.server.json --noEmit (0 errors)"
    - "git diff --check a885ce5..HEAD (clean)"
  l2_status_check: "InProgress at review time — Done only via close"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
| 2026-07-18 | @po (Grok supervised) | PO validate GO 15/15; fan-in ff-only 23.W2.1@a885ce5. |
| 2026-07-18 | @dev (Grok supervised) | resolvePythonBinary + wiring CF composition; testes unit 11/11; status InProgress. |
| 2026-07-18 | @qa (Grok supervised) | QG PASS score 94; gate yml; 0 findings; AC1–4 verified. |
| 2026-07-18 | @po (Grok supervised) | Close: status Done, hill_phase done, epic-state nó 23.W2.3, deploy skipped. |
