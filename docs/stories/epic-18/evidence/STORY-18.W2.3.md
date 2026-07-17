# Evidence - STORY-18.W2.3

## Final result

The modular runtime composition was approved at QG3 with `99/100`, confidence
`0.99` and zero blockers. All six acceptance criteria and all five tasks are
complete. The story is `Done`; no push, merge, deploy or epic-state mutation was
performed.

## Final verdict - QG3

- Verdict: `PASS`.
- Score: `99/100`.
- Confidence: `0.99`.
- Blockers: `0`.
- Evaluated HEAD: `0f48919a2c6b083b2b3feaf648fb1e5344a7bba7`.
- Acceptance criteria: `6/6` satisfied.
- Tasks: `5/5` complete.
- File List: reconciled with the implementation and documentation artifacts.
- Epic state: deliberately unchanged; fan-in belongs to the authorized epic owner.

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

## QG1 remediation - Round 2

- RED commit `6a38072`: probes for real module imports, FIFO shutdown drain,
  late persistence reservation, exact metric labels/redaction, canonical
  governance and multi-app signal-listener isolation.
- Five capability modules now own their route handlers and schemas. Concrete
  adapters, guards, admission, scheduling, recovery and governance also have
  separate files and explicit interfaces; `runtime-composition.ts` is a
  448-line wiring root instead of a relocated monolith.
- Shutdown drains queued jobs FIFO and safely hands a persisted late reservation
  to the same drain. Metrics reject unknown names/keys/values and sanitize the
  complete sample before the sink. Thresholds come from schema-validated YAML
  without hidden Zod defaults.

## QG2 remediation - Round 3

- QG2 reached 84/100 with one blocker: the hand-maintained dependency graph
  had drifted from the real imports.
- RED commit `bff18f5` replaces substring probes with a deterministic TypeScript
  AST extractor and exact normalized node/edge comparison.
- The declaration now includes `runtime-graph`, `runtime-lifecycle`, job events
  and every real scoped edge, including scheduler to lifecycle and composition
  to worker/adapters. Conceptual edges without a matching import were removed.
- Graph node ownership is one-to-one with files. Static relative and type-only
  imports are included; packages, Node built-ins, dynamic imports and project
  modules outside the documented bounded scope are excluded.

## Verification

Executed from `apps/academia-lendaria-ads-studio`:

| Command | Result |
| --- | --- |
| Focused baseline before refactor (legacy HTTP, orchestration, intake, runner) | PASS, 74 tests |
| Focused composition/routes/observability/lifecycle/startup suite | PASS, 88 tests |
| Round 3 graph/composition/lifecycle/governance/observability focal | PASS, 20 tests |
| `npm test` | PASS, 86 files + 2 skipped; 747 tests + 5 skipped |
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

After: `server/app.ts` is a small stable facade with no concrete-adapter import,
and `runtime-composition.ts` contains wiring rather than copied route bodies.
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
- `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-admission.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-governance.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-guards.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-recovery.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-scheduler.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/health-bootstrap-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/artifact-approval-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/creative-factory-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/skill-run-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-graph.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-lifecycle.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-lifecycle.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-governance.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/startup-smoke.test.ts`
- `apps/academia-lendaria-ads-studio/server/observability/runtime-observability.ts`
- `apps/academia-lendaria-ads-studio/server/observability/runtime-observability.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `docs/architecture/runtime-composition.md`
- `docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.3.md`

## Quality-gate handoff

| Round | Verdict | Score | Confidence | Blockers |
|---|---|---:|---:|---:|
| QG1 | FAIL | 54/100 | - | 5 |
| QG2 | FAIL | 84/100 | - | 1 |
| QG3 | PASS | 99/100 | 0.99 | 0 |

### Final ACKs

- `@dev`: implementation, remediation rounds, tests and evidence complete.
- `@architect`: QG3 `PASS`, confidence `0.99`, zero blockers.
- `@devops`: clean fan-in handoff; no push, merge or deploy was executed here.
- Story: `Done`; epic state unchanged.
