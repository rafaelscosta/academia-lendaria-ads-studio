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

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| `server/app.ts` | Stable `buildApp()` API and delegation boundary |
| `composition/runtime-composition.ts` | Explicit construction of routes, services, stores and adapters |
| `composition/runtime-lifecycle.ts` | Per-app admission reservation, bounded FIFO execution and idempotent shutdown |
| `composition/runtime-graph.ts` | Dependency contract and acyclic-boundary validation |
| `observability/runtime-observability.ts` | Correlation, bounded metrics, safe request telemetry and validated thresholds |
| `server/start.ts` | Testable listen/signal lifecycle; no hidden auto-start when imported |

There is no process-global mutable queue. Each built Fastify instance owns one
lifecycle object. HTTP admission reserves capacity before asynchronous durable
creation and commits the reservation only after the journal write succeeds.
Retry and boot recovery use the same bounded FIFO. Failures release capacity;
shutdown rejects new work, drains active work and performs cleanup once.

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
logged as a bounded event, error class and centrally redacted message. Metric
sinks are best-effort and cannot interrupt business control flow.

## Metric catalog

| Name | Type | Unit | Origin | Bounded labels | Default threshold |
| --- | --- | --- | --- | --- | --- |
| `runtime_query_duration_ms` | histogram | milliseconds | HTTP query | `route`, `outcome` | slow at 1000 ms |
| `runtime_stream_connections` | gauge | connections | SSE | `outcome` | warning at 100 |
| `runtime_journal_operations_total` | counter | operations | skill-run journal | `operation`, `outcome` | slow operation at 2000 ms |
| `runtime_errors_total` | counter | errors | runtime | `route`, `errorClass` | n/a |
| `runtime_recovery_runs_total` | counter | runs | startup recovery | `outcome` | warning at 100 |

Thresholds are parsed by a strict Zod configuration (`unknown` keys, zero,
negative and unsafe upper bounds fail closed). Their defaults are documented in
`runtime-governance.schema.json`; typed composition options are the only runtime
override. The existing retention YAML remains rolling-compatible with W2.1/W2.2.

## Compatibility and lifecycle guarantees

- Route methods, paths, response schemas, guards and status codes are unchanged.
- SSE snapshot/replay/cursor/heartbeat behavior and polling use the same store
  projection as before; stream observation does not alter the wire payload.
- Journal creation still precedes execution and 429 admission remains fail-fast.
- Recovery still claims durable non-terminal runs and artifact-repair remains
  best-effort at boot.
- `startServer()` closes a partially started app on listen failure and installs
  idempotent SIGINT/SIGTERM cleanup only for the executable entrypoint.

## Non-goals

No endpoint, persistence schema, RLS policy, deployment topology or public
payload was changed. The story introduces no new Supabase access path and keeps
service-role clients backend-only behind the existing composition boundary.
