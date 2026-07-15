---
status: InProgress
story_id: "18.W2.2"
title: "Redação central de evidências e intake"
epic: 18
wave: "W2"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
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
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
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
  - "apps/academia-lendaria-ads-studio/server/jobs/store.ts"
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

1. Uma API central, determinística e idempotente cobre secrets conhecidos, credenciais key/value ou URL, PII configurada, paths absolutos e chaves privadas.
2. Intake, journal/store, runner e materialização aplicam minimização e redação antes de qualquer persistência ou export; renderização não é o único gate.
3. Hash, categoria, origem relativa e correlação continuam verificáveis sem armazenar conteúdo bruto quando a decisão não depende dele.
4. O corpus sintético versiona true positives, true negatives, false positives aceitos e regressões de false negative, sem incorporar segredo ou PII real.
5. Logs da redação informam versão da policy, categoria e contagem; nunca incluem o valor removido, fragmentos reversíveis ou path absoluto.
6. Contratos e testes provam o fluxo `intake -> job -> evidence`, export sanitizado e compatibilidade com a política de retenção de `18.W2.1`.

## Tasks

- [x] Mapear boundaries de persistência/export e confirmar que nenhum PR aberto cobre a story.
- [x] Congelar corpus sintético e testes de regressão antes da implementação.
- [ ] Centralizar a policy e integrar os boundaries dentro da File List aprovada.
- [ ] Executar testes unitários, integração `intake -> job -> evidence` e scan final dos outputs.
- [ ] Registrar evidência sanitizada, File List real e handoff ao quality gate.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/local-skill-runner.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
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

Preencher durante `sinkra-develop`.

## QA Results

Preencher pelo quality gate independente.

## Change Log

- 2026-07-15: contrato materializado para APP-18 W2; boundaries e corpus de privacidade tornados explícitos.
