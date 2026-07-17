---
status: Done
story_id: "18.W2.2"
title: "Redação central de evidências e intake"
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
quality_gate: "@qa"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["18.W2.1"]
consumes_artifacts_of: ["18.W2.1"]
entity_input:
  entity_type: "RuntimeEvidencePayload"
  description: "Inputs, logs, proposals e evidências passam por scanners ou redações locais inconsistentes."
  status_expected: "fragmented-redaction"
entity_output:
  entity_type: "RuntimeEvidencePayload"
  description: "Payload minimizado e redigido por uma policy central antes de persistência ou export."
  status_expected: "centrally-redacted"
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/adapter.test.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/parity.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/types.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/artifact-materializer.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/**"
  - "docs/stories/epic-18/STORY-18.W2.2-central-evidence-redaction.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.2.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/adapter.test.ts"
  - "apps/academia-lendaria-ads-studio/server/external-research/parity.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/types.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts"
  - "apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts"
  - "apps/academia-lendaria-ads-studio/server/artifact-materializer.ts"
  - "apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/**"
  - "docs/stories/epic-18/STORY-18.W2.2-central-evidence-redaction.md"
  - "docs/stories/epic-18/evidence/STORY-18.W2.2.md"
---

# STORY-18.W2.2 - Redação central de evidências e intake

## Story

**Como** operador que precisa auditar execuções sem expor dados privados
**Quero** uma política única de minimização e redação
**Para** persistir e exportar somente o necessário, com proveniência verificável.

## Acceptance Criteria

1. [x] Uma API central, determinística e idempotente cobre secrets conhecidos, credenciais key/value ou URL, PII configurada, paths absolutos e chaves privadas.
2. [x] Intake, journal/store, runner e materialização aplicam minimização e redação antes de qualquer persistência ou export; renderização não é o único gate.
3. [x] Hash, categoria, origem relativa e correlação continuam verificáveis sem armazenar conteúdo bruto quando a decisão não depende dele.
4. [x] O corpus sintético versiona true positives, true negatives, false positives aceitos e regressões de false negative, sem incorporar segredo ou PII real.
5. [x] Logs da redação informam versão da policy, categoria e contagem; nunca incluem o valor removido, fragmentos reversíveis ou path absoluto.
6. [x] Contratos e testes provam o fluxo `intake -> job -> evidence`, export sanitizado e compatibilidade com a política de retenção de `18.W2.1`.

## Tasks

- [x] Mapear boundaries de persistência/export e confirmar que nenhum PR aberto cobre a story.
- [x] Congelar corpus sintético e testes de regressão antes da implementação.
- [x] Centralizar a policy e integrar os boundaries dentro da File List aprovada.
- [x] Executar testes unitários, integração `intake -> job -> evidence` e scan final dos outputs.
- [x] Registrar evidência sanitizada, File List real e handoff ao quality gate.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/adapter.test.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/parity.integration.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/types.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-materializer.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/**`
- `docs/stories/epic-18/STORY-18.W2.2-central-evidence-redaction.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.2.md`

## Dev Notes

- A story inicia somente após `18.W2.1` ficar `Done`; `runtime-governance.yaml` e o job store são compartilhados e não podem receber escrita concorrente.
- Reuse e evolua `server/evidence-privacy.ts`; não crie redactors locais novos em cada adapter.
- A policy deve aceitar contexto/categoria explícitos e produzir somente resultado sanitizado + metadados agregados. Nunca persista o valor original para permitir uma futura renderização "segura".
- Valores de autorização não podem vir de `user_metadata`; secrets/service-role permanecem exclusivos do backend e nunca atravessam resposta pública.
- Fixtures são sintéticas. Tokens devem ter forma reconhecível mas valor inequivocamente falso; emails e paths usam identidades reservadas de teste.
- `deploy_type: none`: validação local obrigatória; nenhum export real ou dado de operador é usado nesta story.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
quality_gate_tools: ["tests", "integration", "privacy-scan", "fixture-review"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Corpus sintético de secrets/PII/paths.
- Integração intake -> job -> evidence.
- Scan final de fixtures e outputs.
- Idempotência e compatibilidade com retenção por categoria.

## Stop Conditions

- Redaction destruir dado necessário para decisão humana sem rota de acesso autorizado.
- Teste precisar incorporar segredo real.
- Qualquer boundary persistir o payload bruto antes da policy central.

## Dev Agent Record

### Implementação

- Preflight confirmou a dependência `18.W2.1` e descartou cobertura pelo PR `#6`.
- Corpus 100% sintético e boundaries RED congelados no commit `43f8991`.
- API central `central-evidence-redaction.v1` implementada com resultado
  sanitizado, metadata agregada, determinismo e idempotência.
- Intake, prompt/runner, store em memória, adapter Supabase e materializer foram
  integrados antes de persistência/export; read Supabase também redige legado.
- Hashes, origens relativas e IDs de correlação permanecem intactos.
- Retention v1 preservada sem migration e sem mudanças de RLS/grants.
- Round 2 do QG1 congelou nove probes RED para os seis blockers reportados e
  eliminou escrita bruta de `proposal.json`, paths absolutos em resultados,
  gaps de Buffer/store/journal e bypasses adversariais da policy/scanner.
- O scanner passou a ser independente do redactor; ambos percorrem grafos de
  20 mil nós e ciclos sem recursão de stack, preservando determinismo e
  idempotência.
- Round 3 eliminou o blocker residual do QG2: failure de runner é redigida antes
  de store e bus, e o SSE publica exatamente o envelope retornado pelo store,
  preservando `code` e `capabilityUnavailable` sem divergência com polling.

### File List real

- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/adapter.test.ts`
- `apps/academia-lendaria-ads-studio/server/external-research/parity.integration.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/types.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-materializer.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/central-redaction.v1.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/sanitized-flow-output.json`
- `docs/stories/epic-18/STORY-18.W2.2-central-evidence-redaction.md`
- `docs/stories/epic-18/evidence/STORY-18.W2.2.md`

### Validação e handoff

- Round 2 RED: 9 falhas esperadas e 152 testes existentes verdes; GREEN focado:
  162/162 PASS.
- Round 3 RED: 1 falha esperada no subscriber SSE; worker + privacy GREEN:
  38/38 PASS.
- Full Vitest: 727 PASS, 5 skipped; lint, typecheck, frontend e server builds: PASS.
- Supabase local: 195 pgTAP PASS, `db lint` sem erros e RLS ativa confirmada.
- Privacy CLI: output sintético sanitizado aprovado.
- Executor: `@dev`; quality gate independente concluído por `@qa`.
- Deploy: skipped (`deploy_type: none`).

## QA Results

| Round | Veredito | Score | Confiança | Blockers | Resultado |
|---|---|---:|---:|---:|---|
| QG1 | FAIL | 38/100 | — | 6 | Gaps adversariais e de boundaries congelados em nove probes RED. |
| QG2 | FAIL | 82/100 | — | 1 | Leak residual do failure bruto no bus/SSE reproduzido por subscriber. |
| QG3 | PASS | 99/100 | 0,99 | 0 | Todos os ACs e probes aprovados no HEAD `3528989`. |

### ACKs finais

- `@dev`: ACK — implementação, remediações e evidência completas; File List real
  reconciliada com o diff desde o baseline.
- `@qa`: ACK — QG3 `PASS`, confiança `0,99`, zero blockers.
- `@devops`: handoff pronto; nenhuma operação exclusiva de push/merge/deploy foi
  executada pelo `@dev`.
- Epic state: não alterado; fechamento/fan-in permanece com o owner do epic.

## Change Log

- 2026-07-15: contrato materializado para APP-18 W2; boundaries e corpus de privacidade tornados explícitos.
- 2026-07-15: policy central e todos os boundaries da File List implementados em TDD; story movida para `InReview` e entregue ao `@qa`.
- 2026-07-15: seis blockers do QG1 remediados em Round 2 com nove probes RED;
  story permanece `InReview` para QG2 independente.
- 2026-07-15: blocker residual do QG2 remediado em Round 3; polling e SSE agora
  compartilham o mesmo failure envelope sanitizado; story entregue ao QG3.
- 2026-07-15: QG3 aprovado com `99/100`, confiança `0,99` e zero blockers;
  story encerrada como `Done` e entregue ao handoff `@devops`.
