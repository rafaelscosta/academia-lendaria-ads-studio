---
status: Done
story_id: "23.W2.1"
title: "Abertura segura cross-platform sem O_NOFOLLOW (3 sítios)"
epic: 23
wave: "W2"
master_plan_ref: "AH-06"
master_phase: "AUDIT-HARDENING"
effort: "8h"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
depends_on: ["23.W1.5"]
accountable: "Pedro Valério"
human_gate: false
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/media-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/open-nofollow-safe.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/open-nofollow-safe.test.ts"
  - "docs/stories/epic-23/**"
audit_findings: ["8.1"]
post_pilot: false
hill_phase: done
---

# STORY-23.W2.1 — Abertura segura cross-platform sem O_NOFOLLOW (3 sítios)

> **Status:** Done
> **Estimated effort:** 8h
> **Depends on:** 23.W1.5
> **Master plan:** AH-06 (AUDIT-HARDENING / Epic 23)
> **Accountable:** Pedro Valério
> **Audit findings:** 8.1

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
| **Effort** | 8h |
| **Executor** | @dev |
| **Quality Gate** | @qa |
| **depends_on** | 23.W1.5 |
| **repo_target** | rafaelscosta/academia-lendaria-ads-studio |
| **Master plan** | AH-06 |
| **Wave** | W2 |
| **file_scope** | exclusive |
| **human_gate** | False |

## Objetivo

Substituir o gate que exige fs.constants.O_NOFOLLOW por abertura segura multi-OS (stat+realpath / sem seguir symlink) nos 3 sítios, preservando fail-closed contra symlink escape.

## Contexto e reconciliação

- Epic 23 materializa o relatório de auditoria 2026-07-18 como hardening **obrigatório pré-canário**.
- HEAD de baseline: `dd325495802e0608f21d0d529321908aae0513f3`.
- Classificações: `docs/stories/epic-23/evidence/AUDIT-TRIAGE-2026-07-18.md`.
- **Não reabrir Epic 20.** Meta Ads permanece manual/fail-closed.
- Epic 22 (Student Release) continua; re-entry em 22.W3/W4 só após gate Epic 23 (23.W7.3).
- sinkra-wave-execute: story IDs `23.Wn.m`; AUTH-1 (sem push/PR/merge por agente).

## Acceptance Criteria

1. [x] Em runtime sem O_NOFOLLOW, leitura/gravação/promoção de artefato e assets CF não lançam 'O_NOFOLLOW não é suportado'.
2. [x] Symlink escape para fora de projectsRoot continua bloqueado (teste negativo).
3. [x] Os 3 sítios usam helper compartilhado ou padrão idêntico documentado.
4. [x] Testes unitários do worker cobrem win32-sim (sem constant) e *nix com constant.

## Tasks

- [x] Extrair openNoFollowSafe.
- [x] Aplicar nos 3 sítios.
- [x] Testes de confinamento.

## Dev Notes

Showstopper Windows. Coordenar com 8.8 (normalização) em W2.2 se necessário.

### Fora de escopo

- Spawn .cmd.
- Python path.

### Rollback

Restaurar assertNoFollowSupport anterior.

## Testes requeridos

- Worker FS unit tests platform matrix.
- CF storage open path.

## Riscos

- Regressão de segurança se realpath mal normalizado — exigir QG @qa com casos symlink.

## Human Gate

Nenhum bloqueio humano estrutural além de QG padrão. Accountable: **Pedro Valério**.

## File List (planejada)

Paths elegíveis (executor confirma File List real no Dev Agent Record):

- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/media-intake.ts`
- `apps/academia-lendaria-ads-studio/server/lib/open-nofollow-safe.ts` (helper compartilhado — AC3)
- `docs/stories/epic-23/**`

## Dev Agent Record

### Agent Model Used

Grok 4.5 (supervised Sinkra full-cycle, Mode 8, no subagents)

### Debug Log References

- Branch: `wave/23-2/story-23.W2.1`
- Worktree: `.claude/worktrees/story-23.W2.1`
- Dep 23.W1.5: Done (`commit_sha` ed85bca… no epic-state)
- Fan-in W2: none (W2.1 is root of W2 code fan-in)
- `npm ci` in `apps/academia-lendaria-ads-studio` (lock sha256 `35004e1571f9e317c2ba1acc5a6622b0e50ddb5b7e9a6c366146095aae2df41f`)

### Completion Notes List

1. Extracted shared `openNoFollowSafe` + `withNoFollowFlag` in `server/lib/open-nofollow-safe.ts`.
2. *nix path: OR native `O_NOFOLLOW` when constant is number.
3. win32/fallback: `lstat` rejects symlink leaf → `open` → `fstat` requires regular file → re-`lstat` TOCTOU soft check; throws `ELOOP` (mapped to `symlink-escape` in worker).
4. Wired 3 sites: `artifact-fs-worker.ts`, `creative-factory/storage.ts`, `external-research/media-intake.ts`. Removed hard-fail `assertNoFollowSupport` / "O_NOFOLLOW não é suportado".
5. Platform matrix tests (win32-sim + native) + symlink confinement + CF storage + media-intake + materializer regression suite green.

### File List

| Path | Operação |
|---|---|
| `apps/academia-lendaria-ads-studio/server/lib/open-nofollow-safe.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/lib/open-nofollow-safe.test.ts` | ADD |
| `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/external-research/media-intake.ts` | MODIFY |
| `apps/academia-lendaria-ads-studio/server/external-research/media-intake.test.ts` | MODIFY |
| `docs/stories/epic-23/STORY-23.W2.1-nofollow-seguro-cross-platform.md` | MODIFY |
| `docs/stories/epic-23/epic-23-state.json` | MODIFY (node 23.W2.1 only) |

### Test Evidence

```text
vitest: open-nofollow-safe + media-intake + artifact-materializer + CF storage/HTTP
  101 passed | 8 skipped (CreativeFactoryLocalRunner — env missing PyYAML, out of scope)
tsc -p tsconfig.server.json --noEmit: exit 0
npm ci: lock intact 35004e1571f9e317c2ba1acc5a6622b0e50ddb5b7e9a6c366146095aae2df41f
```

## QA Results

```yaml
qa_results:
  story_id: "23.W2.1"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:36:00Z"
  gate_file: "docs/qa/gates/23.W2.1-nofollow-seguro-cross-platform.yml"
  commit_sha: "1101332bb60e7ee40eecbd923b29797a24f8879f"
  notes: "4/4 ACs PASS; symlink fail-closed retained; shared helper on 3 sites; platform matrix green."
```

## Quality Gate Report

```yaml
quality_gate_report:
  story_id: "23.W2.1"
  verdict: PASS
  score: 95
  findings: []
  all_acs_verified: true
  dev_agent_record_complete: true
  reviewed_by: "@qa"
  reviewed_at: "2026-07-18T09:36:00Z"
  tools_executed:
    - "npm ci (lock intact)"
    - "vitest focused 101 pass"
    - "tsc -p tsconfig.server.json --noEmit"
    - "git diff --check"
  l2_status: "InProgress"
  status_mutated_by_review: false
```

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-18 | @po (Pax / Grok) | Story materializada a partir da auditoria + triagem; status Draft. |
| 2026-07-18 | @po (Grok) | PO validate GO pós-W1 (HEAD f08db3f); promove Draft → Ready para wave W2. |
| 2026-07-18 | @po (Grok supervised) | Re-validate GO; dep 23.W1.5 Done confirmada. |
| 2026-07-18 | @dev (Grok 4.5) | openNoFollowSafe + 3 sítios + testes win32-sim/*nix; status InProgress. |
| 2026-07-18 | @qa (Grok 4.5) | QG PASS score 95; gate file written; L2 status remains InProgress. |
| 2026-07-18 | @po (Grok 4.5) | Close: status Done, hill_phase done; CHK-8 SKIP (deploy none); CHK-13 deliverables committed. |
