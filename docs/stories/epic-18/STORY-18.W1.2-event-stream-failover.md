---
status: Ready
story_id: "18.W1.2"
title: "Event stream primário com polling de fallback"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
confidence_level: know-how
involves_ui: true
task_mode: EXECUTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["GATE-0"]
consumes_artifacts_of: []
entity_input:
  entity_type: "SkillRunTransport"
  description: "SSE e polling operam em paralelo durante toda a observação do job."
  status_expected: "dual-loop-active"
entity_output:
  entity_type: "SkillRunTransport"
  description: "SSE primário com failover observável, reconexão por cursor e terminal idempotente."
  status_expected: "sse-primary-failover"
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/job-stream/events.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "docs/stories/epic-18/STORY-18.W1.2-event-stream-failover.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.2.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/job-stream/events.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "docs/stories/epic-18/STORY-18.W1.2-event-stream-failover.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.2.md"
---

# STORY-18.W1.2 - Event stream primário com polling de fallback

## Story

**Como** operador acompanhando uma execução longa
**Quero** usar SSE como transporte primário com failover determinístico
**Para** receber progresso em baixa latência sem manter polling concorrente quando o stream está saudável.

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
- `docs/stories/epic-18/STORY-18.W1.2-event-stream-failover.md`
- `docs/stories/epic-18/evidence/STORY-18.W1.2.md`

## Dev Notes

- Baseline integrado: `dceb9cba14720b95fa0fe4d45ce144a90678aaa8`. A story consome esse baseline diretamente e não provisiona artefato de outra story da W1.
- Hoje `observeSkillRun()` chama `startPolling()` mesmo depois de abrir o `EventSource`; portanto SSE e polling permanecem ativos em paralelo. O primeiro alvo é tornar explícito o estado do transporte e provar que somente um caminho de reconciliação opera por vez.
- Preserve os eventos canônicos existentes (`snapshot`, `progress`, `done`, `error`) e o projection endpoint atual. Não reintroduza endpoint ou canal legado.
- Cursor/event id, heartbeat, backoff e limiares de degradação devem entrar por uma configuração tipada/injetável no escopo de `skill-runtime.ts` e `server/app.ts`; não crie um arquivo central de governança compartilhado sem necessidade comprovada.
- Testes com fake timers precisam cobrir stream saudável sem polling, perda de heartbeat, reconexão, deduplicação e terminal exatamente uma vez por SSE ou polling.
- Evidência deve registrar uma matriz de cenários e contagens de conexão/poll, sem payloads de usuário. `deploy_type: none` evita um deploy inexistente, mas o smoke no app local continua obrigatório.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
quality_gate_tools: ["tests", "fake-timers", "browser-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Fake timers para heartbeat/backoff.
- Integração SSE drop/reconnect/poll fallback.
- Teste de evento terminal único.

## Stop Conditions

- Failover depender de dois loops concorrentes permanentes.
- Mudança reintroduzir endpoint legado removido pelo Plan 005.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
