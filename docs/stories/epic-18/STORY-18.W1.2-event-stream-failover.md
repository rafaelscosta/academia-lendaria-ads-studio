---
status: Draft
story_id: "18.W1.2"
title: "Event stream primário com polling de fallback"
epic: 18
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["GATE-0"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/job-stream/events.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "docs/stories/epic-18/**"
---

# STORY-18.W1.2 - Event stream primário com polling de fallback

## Objetivo

Evitar polling incondicional quando SSE está saudável e definir failover observável sem perder eventos.

## Acceptance Criteria

1. SSE é primário enquanto heartbeat e cursor permanecem válidos.
2. Polling inicia apenas após condição declarada de degradação e para após reconexão.
3. Reconexão usa cursor/id e deduplica eventos.
4. Terminal observado por qualquer canal encerra consumo exatamente uma vez.
5. Timeouts e backoff vêm de configuração validada, não de literais dispersos.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/events.ts`
- `apps/academia-lendaria-ads-studio/server/lib/job-stream/events.ts`
- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `docs/stories/epic-18/**`

## Validação

- Fake timers para heartbeat/backoff.
- Integração SSE drop/reconnect/poll fallback.
- Teste de evento terminal único.

## Stop Conditions

- Failover depender de dois loops concorrentes permanentes.
- Mudança reintroduzir endpoint legado removido pelo Plan 005.

