---
status: Done
story_id: "23.W2.4"
title: "Preflight, env, porta, tmp e projectsRoot no launcher"
epic: 23
wave: "W2"
master_plan_ref: "AH-09"
master_phase: "AUDIT-HARDENING"
effort: "7h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@devops"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W2.2", "23.W2.3"]
accountable: "Pedro Valério"
human_gate: false
file_scope: shared
touched_paths:
  - "scripts/marketing-studio.mjs"
  - "packages/marketing-studio/**"
  - "apps/academia-lendaria-ads-studio/.env.example"
  - "apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["1.2", "8.5", "8.6", "8.7", "8.9", "8.10", "8.11"]
post_pilot: false
hill_phase: done
---

# STORY-23.W2.4 — Preflight, env, porta, tmp e projectsRoot no launcher

> **Status:** Done
> **Estimated effort:** 7h
> **Depends on:** 23.W2.2, 23.W2.3
> **Master plan:** AH-09 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 1.2, 8.5, 8.6, 8.7, 8.9, 8.10, 8.11

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@devops"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
quality_gate_tools: []
```

## Metadata

| Field | Value |
|---|---|
| **Status** | Done |
| **Effort** | 7h |
| **Executor** | @dev |
| **Quality Gate** | @devops |
| **depends_on** | 23.W2.2, 23.W2.3 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-09 |
| **Wave** | W2 |
| **file_scope** | shared |
| **human_gate** | False |

## Objetivo

Launcher respeita COHORT_REPO_ROOT/PROJECTS_ROOT se definidos; preflight checa Python/ImageMagick; alinha porta exemplo; os.tmpdir(); truncamento Codex explícito; mensagens multi-OS; documenta LOCAL_SKILL_RUNNER_ENABLED.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Se COHORT_REPO_ROOT ou PROJECTS_ROOT estiver no ambiente do usuário antes do start, o launcher não sobrescreve silenciosamente sem documentar precedência (precedência: env usuário > default repoRoot).
2. [x] Preflight reporta ausência de Python/ImageMagick com remediação macOS e Windows.
3. [x] .env.example alinhado à porta real do config.toml / injeção do launcher.
4. [x] TMP usa os.tmpdir() (sem '/tmp' fixo no Windows).
5. [x] Truncamento de stdout Codex gera erro explícito.
6. [x] Docs/mensagem Supabase CLI incluem Windows.

## Tasks

- [x] Ajustar Object.assign/env merge.
- [x] Checks preflight.
- [x] tmpdir + truncate error.
- [x] env.example + copy Windows.

## Dev Notes

1.2 residual de config UI fica em W3.1; aqui só launcher/env.

### Fora de escopo

- UI escolha de pasta (W3.1).
- Secret rotation (W2.5).

### Rollback

Restaurar marketing-studio.mjs e runtime-composition tmp.

## Testes requeridos

- Unit launcher env precedence.
- tmpdir selection test.

## Riscos

- Quebrar start se env inválida — validar path exists.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `scripts/marketing-studio.mjs`
- `packages/marketing-studio/**`
- `apps/academia-lendaria-ads-studio/.env.example`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra wave execute · story 23.W2.4)

### Debug Log References

- Fan-in: W2.2 tip `f61fbe5` (ff) + W2.3 tip `5b7780a` (no-ff merge; EPIC table conflict resolved preserving both Done). Explicitly **not** `8f6900a`.
- Merge commit: local `merge(23.W2.4): fan-in 23.W2.2@f61fbe5 + 23.W2.3@5b7780a`.
- Tests: `node --test scripts/marketing-studio.test.mjs` (16 pass); `npm ci` + vitest local-skill-runner + runtime-composition + resolve-python (63 pass).

### Completion Notes List

1. Launcher env merge: `buildLauncherServiceEnv` preserves user `COHORT_REPO_ROOT`/`PROJECTS_ROOT` (precedence user > default); logs when overrides apply; validates writable paths.
2. Preflight: Python + ImageMagick checks (degraded + multi-OS recovery); filesystem uses resolved roots; Supabase CLI recovery includes Windows/macOS/Linux.
3. `.env.example`: port `54321` aligned to `supabase/config.toml` `[api]`; documents `LOCAL_SKILL_RUNNER_ENABLED` and root precedence.
4. `runtime-composition`: `os.tmpdir()` / TEMP / TMPDIR for CF runtime root; `PROJECTS_ROOT` option/env honored.
5. Codex stdout: explicit truncation error (no silent success); `CODEX_STDOUT_MAX_BYTES` for tests only.
6. packages/marketing-studio CLI: same root precedence for portable start.
7. HB-APIFY-TOKEN-ROTATION remains **OPEN** (owned by 23.W2.5).

### File List

- `scripts/marketing-studio.mjs` (MODIFY)
- `scripts/marketing-studio.test.mjs` (MODIFY)
- `packages/marketing-studio/src/cli.mjs` (MODIFY)
- `apps/academia-lendaria-ads-studio/.env.example` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.test.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts` (MODIFY)
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts` (MODIFY)
- `docs/stories/epic-23/STORY-23.W2.4-preflight-env-porta-tmp-projects-root.md` (MODIFY)
- `docs/stories/epic-23/epic-23-state.json` (MODIFY — node 23.W2.4 only)
- `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` (MODIFY — fan-in conflict resolve Done×Done)


## QA Results

```yaml
qa_results:
  story_id: "23.W2.4"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  reviewed_by: "@devops"
  reviewed_at: "2026-07-18T10:34:15Z"
  commit_sha: "b2596fbbc8ceb2b32ff55b80952e3f6a088eaf2a"
  notes: "All 6 ACs verified on disk; fan-in W2.2@f61fbe5 + W2.3@5b7780a; HB-APIFY OPEN"
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.4"
  verdict: PASS
  score: 94
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@devops"
  reviewed_at: "2026-07-18T10:34:15Z"
  tools_executed:
    - "node --test scripts/marketing-studio.test.mjs"
    - "npx vitest run server/__tests__/local-skill-runner.test.ts server/composition/runtime-composition.test.ts"
    - "npm ci"
    - "git diff --check"
  gate_file: "docs/qa/gates/23.W2.4-preflight-env-porta-tmp-projects-root.yml"
```


## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |

| 2026-07-18 | @dev (Grok) | Fan-in W2.2@f61fbe5 + W2.3@5b7780a; implement preflight/env/tmp/port/truncate ACs + unit tests. |
| 2026-07-18 | @devops (Grok) | QG PASS score 94 — all ACs verified; gate file written. |
| 2026-07-18 | @po (Grok) | Close: status Done, hill_phase done; QG PASS; deploy skipped; HB-APIFY remains OPEN. |
