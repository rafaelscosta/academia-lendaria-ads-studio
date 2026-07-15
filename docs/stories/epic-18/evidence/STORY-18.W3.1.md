# Evidence - STORY-18.W3.1

## Executor verdict

`@qa` verdict: `PASS`, zero executor blockers. Story remains `InReview` until
the independent `@architect` quality gate evaluates the committed review HEAD.

## Provenance and boundaries

- Baseline: `39e2eeb2cdf92dccc60067f7c01bf0394baf185c`.
- PO contract: `118f891`.
- RED contract: `4621c23`.
- Initial runner: `eb90031`.
- Rolling-governance remediation: `e64ac6e`.
- Branch: `wave/18-w3/story-18.W3.1`.
- No push, merge, deploy or real-data operation was performed.

## Test-first result

The RED contract failed because `runtime-load-gate.mjs` did not exist. The
first executable run then exposed one real compatibility failure: adding the
scale gate to `runtime-governance.yaml` violated the exact rolling parser used
by retention. The release governance was moved to its own schema-validated
document. Production runtime parsing was not relaxed.

## Scale evidence

| Boundary | Result |
|---|---:|
| Projects | 1005 |
| Campaigns | 1005 |
| Artifacts | 2010 |
| Jobs | 1005 |
| Events replayed | 10050 |
| Unique terminal jobs | 1005 |
| Duplicate terminal effects | 0 |
| Orphan entities | 0 |
| Synthetic duration | 2 ms / 2500 ms budget |
| Complete local gate | 77,729 ms / 1,200,000 ms budget |

The 1005-project hydration benchmark observed 5027 requests and 14,398,425
bytes on the characterized path, versus 12 requests and 2,009,790 bytes on the
overview projection. On-demand detail remained two requests and 13,070 bytes.

## Runtime and recovery evidence

- Hydration 1005: `PASS`.
- SSE primary, heartbeat loss, polling fallback, cursor reconnect and terminal
  deduplication: `PASS`, 74 focal tests with the server stream contracts.
- Job store, append journal, lease/retry/recovery and worker redaction: `PASS`,
  51 focal tests.
- Retention and central redaction: `PASS`, 30 focal tests.
- Composition graph, lifecycle, startup/shutdown and observability: `PASS`, 18
  focal tests.
- Full suite: 86 files passed, 2 skipped; 763 tests passed, 5 skipped.

## Supabase security and recovery evidence

The local disposable database was reset to migration HEAD. The executable down
migration removed the retention API/state and passed its assertions. The three
forward migrations were then reapplied, followed by real SQL assertions that:

- retention RPCs were restored;
- `anon` and `authenticated` could not execute the protected RPC surface;
- `service_role` could execute the backend-only preview/apply surface;
- private retention tables had RLS enabled and no public-role SELECT grant.

After restoration, `supabase test db` passed 10 files and 195 assertions.
`supabase db lint --local --schema public,private --level warning --fail-on
error` reported no schema errors. The database was left in forward state.

## Privacy and quality evidence

- The gate artifact records only relative identifiers, counts, durations,
  hashes and verdicts; command output and payloads are not stored.
- The independent adversarial scanner rejects credential-shaped keys, secrets,
  email, phone, raw payload fields and absolute paths.
- The production privacy CLI approved the final JSON artifact.
- Gitleaks 8.30.1 scanned the four story commits and found no leak.
- Typecheck, ESLint, server build and client build all passed.
- CI profile ran the same portable runner boundaries in 7,304 ms and passed.

## Sanitized command matrix

| Command ID | Result | Duration |
|---|---|---:|
| hydration-1005 | PASS | 1,624 ms |
| stream-fallback | PASS | 2,186 ms |
| journal-recovery | PASS | 1,145 ms |
| retention-redaction | PASS | 722 ms |
| composition-lifecycle-observability | PASS | 1,740 ms |
| retention-down-forward | PASS | 29,966 ms |
| supabase-db-tests | PASS | 1,384 ms |
| supabase-db-lint | PASS | 92 ms |
| quality-suite | PASS | 18,991 ms |
| typecheck | PASS | 7,844 ms |
| lint | PASS | 6,984 ms |
| server-build | PASS | 2,945 ms |
| client-build | PASS | 2,103 ms |

## Review handoff

- Executor sign-off: `@qa` `PASS`, zero blockers.
- Quality gate: `@architect` pending independent review.
- Status: `InReview`.
- The reviewer must verify the committed HEAD, the primary JSON artifact and
  the down/forward final-state guarantee before any close or fan-in.
