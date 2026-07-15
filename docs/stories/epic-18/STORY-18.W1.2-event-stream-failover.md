---
status: Done
story_id: "18.W1.2"
title: "Event stream primário com polling de fallback"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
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
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/events.ts"
  - "apps/academia-lendaria-ads-studio/server/lib/job-stream/events.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "docs/stories/epic-18/STORY-18.W1.2-event-stream-failover.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.2.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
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

- [x] Medir baseline e confirmar cobertura de PR.
- [x] Congelar configuração, fixtures e testes.
- [x] Implementar dentro da File List aprovada.
- [x] Comparar antes/depois e registrar evidência sanitizada.
- [x] Atualizar checkboxes e File List real; epic state reservado ao fan-in da wave.

## File List

- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/skill-runtime.test.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/events.ts`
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

## Dev Agent Record

- Baseline: `4b9192c3fc5ab5bb447044ce21b7f85b72abaf9e`.
- Testes congelados: `c0556e1`.
- Implementação: `703c6df`.
- Correção de lint/narrowing: `79b62fe`.
- Regressões do QG congeladas: `7a37c3e`.
- Hardening de gerações, cursores e timers: `08b96de`.
- Testes focados finais: 84/84 no recorte cliente + worker + endpoint SSE.
- Suíte integral: 615 passaram e 5 foram ignorados; 1 teste Playwright fora do
  escopo excedeu 20 s tanto no modo paralelo quanto serial. O arquivo isolado
  passou com 13 testes e 2 ignorados após o cold start do Chromium.
- Gates: catálogo, typecheck, lint, build servidor, build frontend e smoke
  Playwright passaram.
- Evidência sanitizada: `docs/stories/epic-18/evidence/STORY-18.W1.2.md`.
- Restrições preservadas: nenhum endpoint legado, push, PR, merge ou deploy.

## QA Handoff

Status: aprovado no Quality Gate independente Round 2 por `@qa`. O estado
consolidado da epic permanece reservado ao fan-in da wave.

## QA Results

- Veredito: PASS.
- Rodada final: 2.
- Score: 98/100.
- Findings bloqueantes: nenhum.
- AC1-AC5 e stop conditions: PASS.
- Testes independentes: 84/84 focados; suíte integral com 616 passados e 5
  ignorados; 76 arquivos passados e 2 ignorados.
- Typecheck, lint, catálogo, builds de servidor/frontend, smoke e allow-list:
  PASS.
- Os quatro findings da rodada 1 foram encerrados: guards por geração/fonte,
  cursor safe e monotônico, integração HTTP real e timers com limites seguros.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
| 2026-07-14 | @dev | Testes congelados, SSE primário e failover determinístico implementados; gates locais aprovados e handoff para QA. |
| 2026-07-15 | @dev | QG Round 1 remediado com guards por geração, cursor seguro e monotônico, reset explícito, integração no endpoint SSE real e limites seguros para timers. |
| 2026-07-15 | @qa | QG Round 2 aprovado com score 98, todos os ACs satisfeitos e nenhum finding bloqueante; story encerrada como Done. |
