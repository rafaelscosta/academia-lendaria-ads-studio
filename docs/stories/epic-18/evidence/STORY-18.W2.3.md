# Evidence - STORY-18.W2.3

## Scope and preflight

- Base: `a3df2ff3d6f1356009b91a787c17b43368b96f28`
- Branch: `wave/18-w2/story-18.W2.3`
- Worktree: `.claude/worktrees/story-18.W2.3`
- Open-PR coverage checked on 2026-07-15: PR #6 is limited to private CI
  hardening and does not cover composition or runtime observability.
- Dependencies 18.W1.1, 18.W1.2, 18.W2.1 and 18.W2.2 were `Done` at dispatch.

## TDD boundaries

- RED commit `88dd7a3`: missing composition, lifecycle and observability modules
  produced three expected module-resolution failures.
- GREEN commit `c42bd4f`: explicit composition facade, lifecycle, graph,
  observability, startup smoke and contract-preserving wiring.
- New tests cover opaque deterministic correlations, central W2.2 redaction,
  bounded metric definitions, strict thresholds, acyclic dependencies, atomic
  admission reservations, FIFO/partial failure/idempotent shutdown, HTTP
  compatibility, metric emission and startup/shutdown.

## Verification

Executed from `apps/academia-lendaria-ads-studio`:

| Command | Result |
| --- | --- |
| Focused baseline before refactor (legacy HTTP, orchestration, intake, runner) | PASS, 74 tests |
| Focused composition/observability/lifecycle/startup suite | PASS, 14 tests |
| `npm test -- --reporter=dot` | PASS, 85 files + 2 skipped; 741 tests + 5 skipped |
| `npm run typecheck` | PASS; catalog 31 skills / 41 edges / full parity |
| `npm run build:server` | PASS |
| `npm run build` | PASS; Vite 433 modules |
| `npm run lint` | PASS |
| Domain dependency scan for Supabase/concrete store imports | PASS, no matches |

The full suite includes projection hydration benchmarks (1, 10, 50, 250 and
1005 projects), SSE replay/cursor/terminal contracts, durable journal/recovery,
central evidence privacy, artifact approval, project intake and legacy HTTP
surface characterization.

## Sanitized comparison

Before: `server/app.ts` contained 1180 lines and directly selected concrete
stores, workers, services, queue state, route registration and lifecycle.

After: `server/app.ts` is a small stable facade with no concrete-adapter import.
Composition is explicit and testable; queue state is per app; request/job/project/
artifact correlation is opaque; request logs and failures pass through a single
central redaction boundary; metric labels are limited to route templates and
small enumerations.

No API route, response payload, status code, auth guard, schema, RLS policy,
Supabase migration or deployment artifact changed.

## File List

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/start.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-graph.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-lifecycle.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-lifecycle.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/startup-smoke.test.ts`
- `apps/academia-lendaria-ads-studio/server/observability/runtime-observability.ts`
- `apps/academia-lendaria-ads-studio/server/observability/runtime-observability.test.ts`
- `docs/architecture/runtime-composition.md`
- `docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.3.md`

## Quality-gate handoff

Status: `InReview`. Independent `@architect` quality gate remains pending. No
push, merge, deploy, epic-state update or story closure was performed.
