# EPIC-20 — Evidência do gate de campanhas

Status: `Done` · responsável: Pedro Valério · baseline: `wave/gate-0/private-baseline`.

O pacote implementa readiness determinístico, bloqueio inline, execução observável,
retry seguro, criação transacional/idempotente e prova integrada desktop/mobile.
O relatório e a evidência sanitizada ficam em:

- `docs/qa/epic-20-campaign-readiness.md`
- `docs/qa/evidence/epic-20-campaign-readiness.json`
- `docs/qa/epic-20-release-gate.yaml`

Nenhuma mutação automática é enviada à Meta; a evidência exige
`meta-mutation-requests: []`.

## Checkpoint operacional de 2026-07-17

Os gates de código passaram em execução serial (942 testes, 103 arquivos, 5
skips), assim como typecheck, lint, builds, privacy e o Playwright de UI
desktop/mobile (8/8). A cadeia completa de migrations passou no Supabase
compartilhado (14 arquivos/235 assertions) após um `db push --local
--include-all` não destrutivo, e o piloto integrado Codex+BFF passou 8/8
(38,0s), sem ruído inesperado. O release gate está `PASS`, sem mutações na
Meta e sem blockers.
