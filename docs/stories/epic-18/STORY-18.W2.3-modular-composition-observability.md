---
status: Done
story_id: "18.W2.3"
title: "Composition root modular e observável"
epic: 18
wave: "W2"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
confidence_level: know-how
involves_ui: false
task_mode: EXECUTAR
cli: codex
executor: "@dev"
quality_gate: "@architect"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["18.W1.1", "18.W1.2", "18.W2.1", "18.W2.2"]
consumes_artifacts_of: ["18.W1.1", "18.W1.2", "18.W2.1", "18.W2.2"]
entity_input:
  entity_type: "RuntimeComposition"
  description: "Rotas, stores, jobs e lifecycle são montados no app principal com observabilidade fragmentada."
  status_expected: "monolithic-composition"
entity_output:
  entity_type: "RuntimeComposition"
  description: "Composition root explícito, módulos coesos e observabilidade correlacionada sem PII."
  status_expected: "modular-observable"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/start.ts"
  - "apps/academia-lendaria-ads-studio/server/index.ts"
  - "apps/academia-lendaria-ads-studio/server/composition/**"
  - "apps/academia-lendaria-ads-studio/server/observability/**"
  - "apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/orchestration.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "docs/architecture/runtime-composition.md"
  - "docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.3.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/start.ts"
  - "apps/academia-lendaria-ads-studio/server/index.ts"
  - "apps/academia-lendaria-ads-studio/server/composition/**"
  - "apps/academia-lendaria-ads-studio/server/observability/**"
  - "apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/orchestration.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "docs/architecture/runtime-composition.md"
  - "docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.3.md"
---

# STORY-18.W2.3 - Composition root modular e observável

## Story

**Como** mantenedor do runtime do Studio
**Quero** uma composition root explícita para rotas, jobs, stores e lifecycle
**Para** evoluir o sistema com contratos estáveis e observabilidade correlacionada.

## Acceptance Criteria

1. `server/app.ts` fica responsável pela criação da aplicação e delega rotas, jobs, stores e lifecycle a módulos coesos com interfaces explícitas.
2. O conjunto de rotas, schemas, status codes, guards e contratos públicos permanece byte/semanticamente compatível nos contract tests aprovados.
3. Correlation IDs opacos para request, job, project e artifact são criados ou propagados de modo determinístico; logs nunca incluem PII, segredo, payload bruto ou path absoluto.
4. Métricas de query, stream, journal, erro e recovery possuem nome, tipo, unidade, origem e cardinalidade documentados, com thresholds vindos da configuração validada.
5. Nenhum módulo de domínio importa implementação concreta de store; somente a composition root conhece adapters concretos e wiring de lifecycle.
6. Startup, shutdown, recovery e falha parcial preservam contratos, executam cleanup idempotente e mantêm a redação central de `18.W2.2` em toda telemetria.

## Tasks

- [x] Mapear o composition graph atual e confirmar que nenhum PR aberto cobre a story.
- [x] Congelar contract tests de rotas/guards e testes de lifecycle antes do refactor.
- [x] Extrair composition e observability dentro da File List aprovada, sem mudança de API.
- [x] Executar testes unitários, contract tests e smokes de startup/shutdown/recovery.
- [x] Registrar comparação sanitizada, File List real e handoff ao quality gate.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/start.ts`
- `apps/academia-lendaria-ads-studio/server/index.ts`
- `apps/academia-lendaria-ads-studio/server/composition/**`
- `apps/academia-lendaria-ads-studio/server/observability/**`
- `apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/orchestration.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `docs/architecture/runtime-composition.md`
- `docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.3.md`

### File List Round 2 (QG1)

- `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-guards.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-scheduler.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-admission.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-recovery.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/health-bootstrap-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/artifact-approval-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/creative-factory-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/skill-run-routes.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-governance.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-graph.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-lifecycle.ts`
- `apps/academia-lendaria-ads-studio/server/observability/runtime-observability.ts`
- respectivos testes sob `server/composition/**` e `server/observability/**`

## Dev Notes

- O dispatch ocorre somente depois de `18.W2.2` ficar `Done`; assim a observabilidade nasce sobre a policy central de redação, sem criar um segundo sanitizador.
- Preserve todos os contratos consolidados por `18.W1.1` e `18.W1.2`, inclusive projeções, SSE primário, polling de fallback, cursor e terminal exatamente uma vez.
- Faça extrações incrementais com contract tests verdes a cada corte. Não reescreva o runtime inteiro nem altere endpoints como efeito colateral.
- IDs e labels de métrica devem evitar alta cardinalidade. Project/artifact IDs podem ser correlacionados internamente, mas não viram label irrestrita nem dado exportado.
- `runtime-governance.yaml` é compartilhado na W2; respeite o schema e os campos produzidos pelas duas stories anteriores.
- `deploy_type: none`: o gate é local com suites, build do server e smokes controlados; publicação permanece fora do escopo.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools: ["contract-tests", "tests", "server-build", "lifecycle-smoke", "architecture-review"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Contract tests de rotas/guards.
- Unitários do composition root.
- Smoke de startup/shutdown/recovery com logs correlacionados.
- Build do server e scan de privacidade da telemetria sintética.

## Stop Conditions

- Refactor alterar API sem story de migração.
- Módulo criar dependência circular ou bypass de auth.
- Observabilidade introduzir payload bruto, label de alta cardinalidade ou redactor paralelo.

## Dev Agent Record

### Preflight

- Base verificada: `a3df2ff3d6f1356009b91a787c17b43368b96f28`.
- PR #6 inspecionada; sem cobertura para esta story.
- Baseline focal: 74 testes aprovados antes do primeiro corte.

### Implementação

- RED: `88dd7a3`.
- GREEN/refactor: `c42bd4f`.
- `app.ts` virou facade estável; adapters concretos ficaram atrás da composition root.
- Lifecycle por instância ganhou reserva atômica, FIFO, degradação após falha e shutdown idempotente.
- Correlation IDs opacos e catálogo de métricas usam labels de cardinalidade limitada.
- Toda telemetria nova reutiliza o redactor central de `18.W2.2`; não existe sanitizador paralelo.
- Round 2 materializou os cinco módulos de rota e os boundaries de adapters,
  guards, admission, scheduler, recovery e governance.
- Round 3 substituiu probes por substring por derivação AST determinística e
  igualdade exata entre imports internos e o grafo declarado.

### Acceptance Criteria verification

| AC | Status | Evidência |
|---|---|---|
| 1 | PASS | `app.ts` é facade; composition delega rotas, adapters, scheduler e recovery. |
| 2 | PASS | Contract tests e suíte completa preservam rotas, schemas, guards e status codes. |
| 3 | PASS | Correlações opacas e redactor central cobrem logs e amostras antes do sink. |
| 4 | PASS | Catálogo exato e thresholds vindos do YAML validado pelo JSON Schema. |
| 5 | PASS | Grafo AST exato e validator preservam os boundaries de domínio/adapters. |
| 6 | PASS | Probes de startup, shutdown FIFO, recovery, falha parcial e multi-app aprovados. |

### File List real

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/start.ts`
- `apps/academia-lendaria-ads-studio/server/composition/**`
- `apps/academia-lendaria-ads-studio/server/observability/**`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `docs/architecture/runtime-composition.md`
- `docs/stories/epic-18/STORY-18.W2.3-modular-composition-observability.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.3.md`

### Validação

- Round 2 focal: 88 testes aprovados após a extração real de rotas/admission/recovery.
- Round 3 focal: 20 testes aprovados, incluindo igualdade AST exata do grafo.
- Suíte completa: 747 passed, 5 skipped; 86 arquivos passed, 2 skipped.
- Typecheck, lint, build server e build client: PASS.
- Evidência detalhada: `docs/stories/epic-18/evidence/STORY-18.W2.3.md`.

### Completion notes

- QG3 aprovado com `99/100`, confiança `0,99` e zero blockers no HEAD `0f48919`.
- Story encerrada como `Done`; nenhum push, merge, deploy ou alteração de epic-state realizada.
- Fan-in entregue ao `@devops`, autoridade exclusiva para a operação git subsequente.

## QA Results

| Round | Veredito | Score | Confiança | Blockers | Resultado |
|---|---|---:|---:|---:|---|
| QG1 | FAIL | 54/100 | — | 5 | Modularização, drain, telemetria, governance e lifecycle congelados em probes RED. |
| QG2 | FAIL | 84/100 | — | 1 | Drift entre o grafo declarado e os imports reais. |
| QG3 | PASS | 99/100 | 0,99 | 0 | Todos os ACs, testes e arquitetura aprovados no HEAD `0f48919`. |

### ACKs finais

- `@dev`: ACK — implementação, remediações, File List e evidência completas.
- `@architect`: ACK — QG3 `PASS`, score `99/100`, confiança `0,99`, zero blockers.
- `@devops`: handoff pronto; nenhuma operação exclusiva de push, merge ou deploy foi executada pelo `@dev`.
- Epic state: não alterado; fan-in e avanço do epic permanecem com o owner autorizado.

## Change Log

- 2026-07-15: contrato materializado para APP-18 W2; executor/QG, dependências e composition scope corrigidos.
- 2026-07-15: composition root, lifecycle explícito, observabilidade correlacionada e evidência entregues para QG.
- 2026-07-15: QG1 remediado com módulos reais, drain FIFO, governança canônica, métricas exatas e isolamento multi-app.
- 2026-07-15: QG2 remediado eliminando drift do grafo por comparação exata com imports TypeScript normalizados.
- 2026-07-15: QG3 aprovado com `99/100`, confiança `0,99` e zero blockers; story encerrada como `Done` e entregue ao `@devops`.
