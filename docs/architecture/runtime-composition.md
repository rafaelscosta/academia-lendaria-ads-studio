# Runtime composition and observability

## Boundary

`server/app.ts` is the stable application-factory facade. It has no concrete
store, worker, Supabase or route imports. All runtime wiring is entered through
`composeRuntimeApplication()` in `server/composition/runtime-composition.ts`.

The dependency direction is:

```text
app facade
  -> composition root
       -> route wiring -> store/runner/service ports
       -> lifecycle -> skill-run worker -> store/runner ports
       -> concrete adapters (Supabase or in-memory/local)
       -> observability -> central evidence redactor
```

`RUNTIME_COMPOSITION_GRAPH` is executable documentation. Its validator rejects
unknown nodes, cycles and any `domain:* -> adapter:*` edge. Concrete adapter
selection occurs only in the composition root; domain workers receive ports.

### Graph derivation contract

Every graph node maps one-to-one to a source file. The graph contract test uses
the TypeScript parser to enumerate static relative `ImportDeclaration` entries,
normalizes emitted `.js` specifiers back to `.ts`, removes duplicate imports and
compares the exact sorted node and edge sets with the declaration. Type-only
imports count because they are architectural dependencies.

The bounded scope is the production modules under `server/composition/`, plus
`runtime-observability.ts` and the directly wired runtime domain/privacy files:
artifact approval, evidence privacy, job events/store/worker and the local
runner. Node/npm imports, dynamic imports and internal modules outside this
explicit scope are excluded. Expanding that ownership boundary requires adding
the file to the scope and the declared graph in the same change.

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| `server/app.ts` | Stable `buildApp()` API and delegation boundary |
| `composition/runtime-composition.ts` | Explicit wiring; no route handlers or concrete adapter construction |
| `composition/routes/*.ts` | Bounded route handlers, schemas and exact HTTP registration by capability |
| `composition/runtime-adapters.ts` | Concrete adapter and service selection behind injected ports |
| `composition/runtime-guards.ts` | Central loopback, capability and token guards |
| `composition/runtime-admission.ts` | Atomic reservation, durable creation and commit/release boundary |
| `composition/runtime-scheduler.ts` | Worker scheduling over the per-app lifecycle |
| `composition/runtime-recovery.ts` | Boot recovery and artifact repair orchestration |
| `composition/runtime-governance.ts` | Canonical YAML load plus JSON Schema and threshold validation |
| `composition/runtime-lifecycle.ts` | Per-app admission reservation, bounded FIFO execution and idempotent shutdown |
| `composition/runtime-graph.ts` | Dependency contract and acyclic-boundary validation |
| `observability/runtime-observability.ts` | Correlation, bounded metrics, safe request telemetry and validated thresholds |
| `server/start.ts` | Testable listen/signal lifecycle; no hidden auto-start when imported |

There is no process-global mutable queue. Each built Fastify instance owns one
lifecycle object. HTTP admission reserves capacity before asynchronous durable
creation and commits the reservation only after the journal write succeeds.
Retry and boot recovery use the same bounded FIFO. Failures release capacity;
shutdown rejects new reservations, drains active and queued work in FIFO order,
accepts a reservation persisted before the stop boundary as a safe late commit,
and performs cleanup once. No queue splice/drop occurs on close.

## Correlation and privacy

Request, job, project and artifact correlations use opaque IDs in the form
`corr_<scope>_<24 hex>`. A supplied identity is hashed with its scope, so it is
stable across the relevant surfaces without exporting the source value. Missing
identities receive a generated seed. Project and artifact identities never
become metric labels.

Telemetry calls `sanitizeTelemetry()`, which delegates to the single W2.2
`redactEvidence(..., { category: "log" })` policy. Identity fields are replaced
with opaque correlation IDs before that central redactor runs. Raw request
logging is disabled through Fastify's `LogController`; application failures are
logged as a bounded event, error class and centrally redacted message. Every
metric name, label key and label value is checked against the catalog; unknown
routes become `unmatched`. The complete sample passes through the W2.2 redactor
before the sink. Sink failures cannot interrupt business control flow.

## Metric catalog

| Name | Type | Unit | Origin | Bounded labels | Default threshold |
| --- | --- | --- | --- | --- | --- |
| `runtime_query_duration_ms` | histogram | milliseconds | HTTP query | `route`, `outcome` | slow at 1000 ms |
| `runtime_stream_connections` | gauge | connections | SSE | `outcome` | warning at 100 |
| `runtime_journal_operations_total` | counter | operations | skill-run journal | `operation`, `outcome` | slow operation at 2000 ms |
| `runtime_errors_total` | counter | errors | runtime | `route`, `errorClass` | n/a |
| `runtime_recovery_runs_total` | counter | runs | startup recovery | `outcome` | warning at 100 |

Thresholds are loaded from canonical `runtime-governance.yaml`, validated
against `runtime-governance.schema.json`, then parsed by strict Zod. Missing or
unknown keys, zero, negative and unsafe upper bounds fail closed. There are no
hidden Zod defaults; typed overrides apply only over validated canonical values.

## Compatibility and lifecycle guarantees

- Route methods, paths, response schemas, guards and status codes are unchanged.
- SSE snapshot/replay/cursor/heartbeat behavior and polling use the same store
  projection as before; stream observation does not alter the wire payload.
- Journal creation still precedes execution and 429 admission remains fail-fast.
- Recovery still claims durable non-terminal runs and artifact-repair remains
  best-effort at boot.
- `startServer()` closes a partially started app on listen failure, removes its
  own SIGINT/SIGTERM listeners on close and leaves another app instance intact.

## Non-goals

No endpoint, persistence schema, RLS policy, deployment topology or public
payload was changed. The story introduces no new Supabase access path and keeps
service-role clients backend-only behind the existing composition boundary.

## Architecture review

The final AST-derived graph, modular boundaries, lifecycle semantics and
observability contracts were approved at QG3 with `99/100`, confidence `0.99`
and zero blockers on HEAD `0f48919`. Future import changes inside the documented
scope must update the exact graph contract in the same change.
