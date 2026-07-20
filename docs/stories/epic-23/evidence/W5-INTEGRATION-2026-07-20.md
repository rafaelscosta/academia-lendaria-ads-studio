# Epic 23 — Wave 5 integration (local AUTH-1)

**Timestamp UTC:** 2026-07-20T04:28:52Z
**Agent:** @devops (Grok supervised)
**Handoff:** `.aiox/handoffs/handoff-sinkra-wave-execute-23-wave-5-merge-back-2026-07-20.yaml`
**Skill:** `sinkra-wave-execute` Stage 6 merge-back (local only)
**AUTH-1:** sem push / PR / merge remoto / deploy / alteração em main

## Preconditions confirmed

| Check | Result |
|---|---|
| Base (PO W5 Ready + preflight) | `c6a00de793b64d06fc5f9085310b569fd3d973fe` |
| Integration branch | `wave/23-5/integration` |
| Worktree | `.claude/worktrees/epic-23-w5-integration` |
| 23.W5.5 tip ancestor of HEAD | `3c6408aa2bc95e1c85b0d740e5d45f59ae93811f` (inclui W5.2+W5.3+W5.6+W5.4) |
| 23.W5.4 tip ancestor of HEAD | `254356f00963b475b158b269ffc795aae032a03c` (status pin) |
| 23.W5.1 tip ancestor of HEAD | `df869fb72227ef03028c8f4534e84ab97b229fbd` (independente) |
| 23.W5.2 tip ancestor of HEAD | `52a25924bec6855be6039a15a098ef5dd7be10fc` |
| 23.W5.3 tip ancestor of HEAD | `4fdfe5f82c39735316c5d5dbbce6dcacf2a06a9d` |
| 23.W5.6 tip ancestor of HEAD | `d8f2a42e0b4cd7e5a8578ceaaee53c99b0479d43` |
| Stories W5.1–W5.6 status | **Done** |
| HB-APIFY-TOKEN-ROTATION | **OPEN** (unchanged) |
| HB-WINDOWS-PILOT-PEDRO | **OPEN** (unchanged) |
| HB-META-ADS-ADR | **OPEN** (unchanged) |
| HB-REENTRY-EPIC22 | **BLOCKED_UNTIL_W7_2_GO** (unchanged) |

## Merge sequence

1. Create branch/worktree from base `c6a00de`.
2. Merge **W5.5@3c6408a** first (includes W5.2+W5.3+W5.6+W5.4). Clean merge (ort).
3. Merge **W5.4-status@254356f** second (status pin only). Clean merge (ort).
4. Merge **W5.1@df869fb** third (independent auth). Clean auto-merge of `epic-23-state.json`.

## Cumulative product scope retained

- **W5.1** auth — password reset CTA, first-run retry after LocalBootstrapClosedError, session SIGNED_OUT notice, demo production guard
- **W5.2** Creative Factory doctor full preflight + declared deps (requirements/SKILL)
- **W5.3** likeness / person_authority real consent form + fail-closed wire
- **W5.4** rich species fields + catalog mechanisms in campaign.yaml (POST_PILOTO)
- **W5.5** carousel mode 3–10 slides in adapter + UI; single-image remains default (POST_PILOTO)
- **W5.6** pure onSave + generate gate feedback UI

## project-domain.ts review (W5.5 AC)

| Question | Verdict |
|---|---|
| AC1 UI solicita carrossel 3–10 | **OK** em `real-creative-factory.tsx` (toggle + slide count) |
| AC2 adapter emite mode:carousel + slides[] | **OK** em `server/creative-factory/runner.ts` |
| AC3 single-image default | **OK** — mode/slides omitidos sem carousel |
| `src/lib/project-domain.ts` needed? | **NO** — sem contrato de carousel no domínio de projeto; escopo da story é CF adapter/UI only |

## Docs consolidation (global W5 only)

- `docs/stories/epic-23/epic-23-state.json` — wave W5 **Done**, progress **25/33**, tips terminais, `milestone_w5`, all HBs intact
- `docs/stories/epic-23/EPIC-23-AUDIT-HARDENING.md` — progresso + seção W5 Done
- `docs/MASTER-PLAN-2026-STUDENT-RELEASE.md` — banner/status/próximas ações (W6 next)
- This evidence file

## Regression (executed 2026-07-20T04:29:00Z–04:30:55Z)

| Gate | Result |
|---|---|
| Launcher unit (`node --test scripts/marketing-studio.test.mjs`) | **18 pass** |
| Focused vitest W5 (login/local-first-run/use-auth/demo-guard/CF UI+server) | **6 files / 64 pass** |
| Typecheck (`npm run typecheck` / `tsc -b` + catalog validate) | **pass** |
| Lint (eslint focused W5 paths) | **pass** (exit 0; 0 errors / 3 warnings pre-existing react-refresh) |
| Lint hygiene | memo deps `doctor?.instructions` → `doctor` (W5.6 preserve-manual-memoization; no behavior change) |
| DB migrations | **N/A for W5** (no new migration paths in merge delta) |

## Final

| Field | Value |
|---|---|
| Product integration tip (post-merges) | `0739138d3781ba362e13f9bd07283a809de615ac` (`0739138`) |
| Docs close / branch tip | `955addf07b03ed9a317e17f3630df73537a607b4` (`955addf`) |
| Working tree | clean after commit |
| Remote ops | **NONE** (AUTH-1) |
| Product branch FF (local only) | `codex/epic-20-campaign-readiness` → integrated tip (if gates green) |
| Preserved local dirs | `.synapse/`, `outputs/grok-dispatch/` (not deleted) |
| Completed at UTC | 2026-07-20T04:31:00Z |
