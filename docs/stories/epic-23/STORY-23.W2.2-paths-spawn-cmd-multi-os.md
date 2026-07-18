---
status: Done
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
hill_phase: done
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  - "apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/platform-path.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/resolve-platform-command.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/resolve-platform-command.mjs"
  - "docs/stories/epic-23/**"
audit_findings: ["8.2", "8.3", "8.4", "8.8"]
post_pilot: false
---

# STORY-23.W2.2 — Paths, spawn .cmd e normalização multi-OS

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W2.1 (fan-in ff-only `a885ce5`)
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
| **Status** | Done |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W2.1 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-07 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |
| **hill_phase** | done |

## Objetivo

Normalizar comparação de raiz de skill por path.sep/realpath; resolver executáveis .cmd/.exe no Windows para Codex/npm/supabase; normalizar casing de paths no worker.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).
- **Fan-in:** `git merge --ff-only wave/23-2/story-23.W2.1` → `a885ce5` (W2.1 Done + openNoFollowSafe preservado).

## Acceptance Criteria

1. [x] Skill path em Windows com \ passa o guard de raiz canônica.
2. [x] spawn de codex/npm/supabase funciona com shims .cmd (shell ou resolve exe) sem mascarar 'CLI não instalado' quando for erro de spawn.
3. [x] Comparações de path no worker são case-normalize onde a plataforma exige.
4. [x] Testes unitários com path.win32 mocks.

## Tasks

- [x] Fix startsWith root.
- [x] Helper resolvePlatformCommand.
- [x] Normalizar paths worker.
- [x] runtime-load-gate spawn.

## Dev Notes

Não enfraquecer allowlist de env do subprocesso Codex.

### Fora de escopo

- Python (W2.3).
- Preflight UX (W2.4).

### Rollback

Reverter guards/spawn ao pré-story.

## Testes requeridos

- Unit path root matrix. ✅ `server/lib/platform-path.test.ts` (8)
- Spawn resolution unit. ✅ `server/lib/resolve-platform-command.test.ts` (7)
- Regression: open-nofollow-safe (W2.1) + local-skill-runner ✅ 71 total

## Riscos

- shell:true amplo — preferir resolve de caminho absoluto do shim. ✅ Mitigado: sem shell:true; resolve absoluto.
- Drift TS/.mjs do resolve helper — documentado no QG; algoritmo espelhado.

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

Grok 4.5 (supervised Sinkra full-cycle, no subagents) — 2026-07-18

### Debug Log References

- Fan-in: `git merge --ff-only wave/23-2/story-23.W2.1` → `a885ce5e92acd9edf5a6e9b09f66823ad1f11642`
- Impl commit: `080c3c989db8c30dfa355b7d3ead197088813d70`
- `npm ci` (apps/academia-lendaria-ads-studio) exit 0
- `npx vitest run` platform-path + resolve-platform-command + open-nofollow-safe + local-skill-runner → **71 passed**
- `npx tsc -p tsconfig.server.json --noEmit` exit 0
- `git diff --check` clean on story range

### Completion Notes List

1. **8.2** — `isPathInsideRoot` em `server/lib/platform-path.ts` substitui `startsWith(\`${root}/\`)` no local-skill-runner.
2. **8.3** — `resolvePlatformCommand` + `formatSpawnFailure` no defaultCodexExecutor (sem shell:true; ENOENT honesto).
3. **8.4** — runtime-load-gate `run()` resolve npm/supabase via mesmo helper `.mjs`.
4. **8.8** — `pathsEqual` em todas as comparações de identidade realpath do artifact-fs-worker.
5. W2.1 openNoFollowSafe preservado integralmente no fan-in.
6. AUTH-1: zero push/PR/merge remoto.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/lib/platform-path.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/lib/platform-path.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/lib/resolve-platform-command.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/lib/resolve-platform-command.mjs` | ADD |
| `apps/academia-lendaria-ads-studio/server/lib/resolve-platform-command.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs` | MODIFY |
| `docs/qa/gates/23.W2.2-paths-spawn-cmd-multi-os.yml` | ADD |
| `docs/stories/epic-23/STORY-23.W2.2-paths-spawn-cmd-multi-os.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (nó 23.W2.2) |
| `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` | MODIFY (tabela W2.2) |
| `docs/stories/epic-23/evidence/status-23.W2.2.json` | ADD |

## QA Results

```yaml
qa_results:
  story_id: "23.W2.2"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T10:01:00Z"
  gate_file: "docs/qa/gates/23.W2.2-paths-spawn-cmd-multi-os.yml"
  tests: "71 passed"
  typecheck: "tsc -p tsconfig.server.json exit 0"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.2"
  verdict: PASS
  score: 96
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T10:01:00Z"
  tools_executed:
    - "npm ci"
    - "npx vitest run (71 passed)"
    - "npx tsc -p tsconfig.server.json --noEmit"
    - "git diff --check"
  iterations: 1
  l2_status_check: "status was InProgress/Ready during review — Done only at close"
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
| 2026-07-18 | @dev (Grok) | Fan-in 23.W2.1 (ff a885ce5); implement paths/spawn multi-OS; 71 tests green. |
| 2026-07-18 | @qa (Grok) | QG PASS score 96; gate file 23.W2.2-paths-spawn-cmd-multi-os.yml. |
| 2026-07-18 | @po (Grok) | Close: status Done, hill_phase done, epic-state + ACKs (AUTH-1 local). |
