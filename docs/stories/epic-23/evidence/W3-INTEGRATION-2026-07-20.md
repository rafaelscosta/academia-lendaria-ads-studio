# Epic 23 — Wave 3 integration (local AUTH-1)

**Timestamp UTC:** 2026-07-20T02:19:39Z
**Agent:** @devops (Grok supervised)
**AUTH-1:** sem push / PR / merge remoto / deploy / alteração em main

## Preconditions confirmed

| Check | Result |
|---|---|
| Base | `5d1d27c730ed006b94a8316ca57cb9384a52b194` |
| Integration branch | `wave/23-3/integration` |
| Worktree | `.claude/worktrees/epic-23-w3-integration` |
| 23.W3.1 tip ancestor of HEAD | `5bf2b5ffd71a7eb8ac42f16bc3aa37c5dea7a1ce` |
| 23.W3.2 tip ancestor of HEAD | `0d6cb5ae0f3fbe413ae07853e72d52cc917731c6` |
| 23.W3.3 tip ancestor of HEAD | `49214ecfb5a309d8bdbef0dfd4cc467b8a11b72a` |
| 23.W3.4 tip ancestor of HEAD | `28096f972424f94a8adb2f9906283afc5616f495` |
| Stories W3.1–W3.4 status | **Done** |
| HB-APIFY-TOKEN-ROTATION | **OPEN** (unchanged) |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** (unchanged) |
| HB-META-ADS-ADR | **OPEN** (unchanged) |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** (unchanged) |

## Merge sequence

1. Create branch/worktree from base `5d1d27c`.
2. Merge **W3.3@49214ec** first (includes W3.1+W3.2). Conflicts: story files + `epic-23-state.json` → kept W3.3 Done nodes.
3. Merge **W3.4@28096f9** second. Conflicts: `STORY-23.W3.4` → kept W3.4 Done; code auto-merged preserving intake/adopt/binding/rescan **and** demo honesty.

## Cumulative product scope retained

- **W3.1** projectsRoot config + discovery + empty path honesty
- **W3.2** soft-skip intake allowlist + adopt existing folder
- **W3.3** source folder binding + on-demand rescan + DB migration
- **W3.4** demo mode limitation banner + README honesty

## Docs consolidation (global W3 only)

- `docs/stories/epic-23/epic-23-state.json` — wave W3 **Done**, progress **14/33**, tips terminais, `milestone_w3`, HB-APIFY **OPEN**
- `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` — progresso + seção W3 Done
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` — banner/status/próximas ações (W4 next)
- This evidence file

## Regression (executed 2026-07-20T02:25:17Z)

| Gate | Result |
|---|---|
| Launcher unit (`node --test scripts/marketing-studio.test.mjs`) | **18 pass** |
| Focused vitest W3 (projects-root, intake, provisioning, projects-home, demo-mode) | **6 files / 53 pass** |
| Typecheck (`npm run typecheck` / `tsc -b`) | **pass** |
| Lint (eslint focused W3 paths) | **pass** (exit 0) |
| DB `supabase migration up --local` | **up to date** |
| DB `npm run test:db` | **PASS** Files=15, Tests=240 (incl. `project_source_folder_binding.sql`) |
| DB `npm run lint:db` | **pass** (no schema errors) |

## Final

| Field | Value |
|---|---|
| Product integration tip (post-merges) | `09df73a1a2ac10a6b804b0ef7b249be32c1dfb7d` (`09df73a`) |
| Working tree | clean after commit |
| Docs close commit | branch `wave/23-3/integration` tip after docs consolidation (see `git rev-parse HEAD`) |
| Remote ops | **NONE** (AUTH-1) |
| Completed at UTC | 2026-07-20T02:26:53Z |
