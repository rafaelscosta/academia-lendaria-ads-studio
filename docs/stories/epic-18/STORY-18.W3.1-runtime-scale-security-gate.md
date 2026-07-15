---
status: InReview
story_id: "18.W3.1"
title: "Gate de escala, recovery e segurança"
epic: 18
wave: "W3"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
confidence_level: high-risk
involves_ui: false
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["18.W1.1", "18.W1.2", "18.W1.3", "18.W2.1", "18.W2.2", "18.W2.3"]
consumes_artifacts_of: ["18.W1.1", "18.W1.2", "18.W1.3", "18.W2.1", "18.W2.2", "18.W2.3"]
entity_input:
  entity_type: "RuntimeReleaseCandidate"
  description: "Runtime integrado com performance, transporte, journal, retenção, redação e composition root implementados, ainda sem gate conjunto de escala e segurança."
  status_expected: "integrated-ungated"
entity_output:
  entity_type: "RuntimeReleaseCandidate"
  description: "Runtime medido em checkout limpo, com recovery, privacidade, banco e limites de escala comprovados por evidência reproduzível."
  status_expected: "scale-security-reviewed"
artifact_contract:
  schema_version: "artifact-contract-v1"
  primary_artifact: "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/runtime-scale-security-gate.json"
  evidence_document: "docs/stories/epic-18/evidence/STORY-18.W3.1.md"
  gate_runner: "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  test_manifest: "apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts"
  required_signoffs: ["@qa", "@architect"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts"
  - "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/data/runtime-scale-gate.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-scale-gate.schema.json"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/**"
  - ".github/workflows/quality.yml"
  - "docs/stories/epic-18/STORY-18.W3.1-runtime-scale-security-gate.md"
  - "docs/stories/epic-18/evidence/STORY-18.W3.1.md"
  - "docs/stories/epic-18/EPIC-18-EVIDENCE.md"
  - "docs/stories/epic-18/epic-18-state.json"
affected_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts"
  - "apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json"
  - "apps/academia-lendaria-ads-studio/data/runtime-scale-gate.yaml"
  - "apps/academia-lendaria-ads-studio/data/runtime-scale-gate.schema.json"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/**"
  - ".github/workflows/quality.yml"
  - "docs/stories/epic-18/STORY-18.W3.1-runtime-scale-security-gate.md"
  - "docs/stories/epic-18/evidence/STORY-18.W3.1.md"
  - "docs/stories/epic-18/EPIC-18-EVIDENCE.md"
  - "docs/stories/epic-18/epic-18-state.json"
---

# STORY-18.W3.1 - Gate de escala, recovery e segurança

## Objetivo

Provar que o runtime suporta crescimento e falhas controladas sem regressão de corretude, privacidade ou UX.

## Acceptance Criteria

1. Um checkout limpo reproduz o gate com volumes e thresholds explícitos, aprovados e validados por `runtime-scale-gate.schema.json`; a execução falha fechada quando um limite não é atendido e o contrato rolling de `runtime-governance.yaml` permanece inalterado.
2. A carga sintética determinística cobre no mínimo `1005` projetos, `1005` campanhas, `2010` artefatos, `1005` jobs e `10050` eventos, registrando duração, bytes/contagens e resultado por fronteira sem persistir payload bruto.
3. Testes integrados cobrem hidratação paginada, SSE primário, polling fallback, journal/recovery, restart, perda de stream, lease race, conflito, concorrência e banco degradado sem duplicar efeito terminal.
4. Retenção executa a sequência local forward/down/forward e consultas reais provam RLS, grants, funções/RPCs e isolamento de `service_role`; nenhuma credencial privilegiada alcança código ou artefato de cliente.
5. O redactor central é exercitado antes de persistência, log, erro, stream e export; scan fail-closed confirma ausência de secrets, email, telefone, tokens, payload bruto e paths absolutos no pacote de evidência.
6. Grafo modular, lifecycle, startup/shutdown/recovery e observabilidade mantêm dependências acíclicas, cleanup idempotente, labels limitadas e thresholds vindos da governança validada.
7. Suites completa, typecheck, lint, builds server/client e gate focal passam localmente; o workflow de CI executa o mesmo runner quando disponível, sem deploy e sem dados reais.
8. `@qa` registra veredito executor com comandos, métricas, limitações e HEAD; `@architect` independente registra `PASS` ou `FAIL`, confiança, score e blockers residuais antes de qualquer fechamento.

## Tasks

- [x] Confirmar checkout limpo, dependências `Done`, ausência de cobertura por PR e baseline das suites.
- [x] Congelar thresholds, volumes, corpus adversarial e manifesto de comandos antes do gate.
- [x] Executar carga, fault injection, recovery, retenção e consultas Supabase locais dentro da File List aprovada.
- [x] Executar scan de secrets/PII/paths e as suites completas de qualidade sem deploy nem dados reais.
- [x] Registrar evidência sanitizada, File List real e handoff `InReview` para `@architect`.

## File List proposta

- `apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts`
- `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.schema.json`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/**`
- `.github/workflows/quality.yml`
- `docs/stories/epic-18/STORY-18.W3.1-runtime-scale-security-gate.md`
- `docs/stories/epic-18/evidence/STORY-18.W3.1.md`
- `docs/stories/epic-18/EPIC-18-EVIDENCE.md`
- `docs/stories/epic-18/epic-18-state.json`

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@architect"
quality_gate_tools:
  - "runtime-load-gate"
  - "vitest"
  - "playwright-contract"
  - "supabase-test-db"
  - "supabase-db-lint"
  - "psql-real-query"
  - "privacy-secret-scan"
  - "typecheck-lint-build"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- `npm run gate:runtime` em checkout limpo, com JSON de evidência determinístico e sem dados sensíveis.
- Vitest focal de hidratação, stream/fallback, journal, retenção, redação, composition/lifecycle e observabilidade.
- `supabase test db`, `supabase db lint --local --schema public,private --level warning --fail-on error` e consultas `psql` sob papéis reais.
- Retenção forward/down/forward em banco local descartável; estado final na revisão deve ser forward.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build:server` e `npm run build`.
- Scan fail-closed do pacote de evidência e do diff da story.

## Stop Conditions

- Baseline, volumes ou thresholds ausentes/não validados.
- Banco local indisponível sem gate local equivalente e consultas reais documentadas.
- Qualquer segredo, PII, path absoluto ou payload bruto no pacote de evidência.
- RLS/grant permitindo acesso `anon`/`authenticated` indevido, ou `service_role` presente no cliente.
- Retenção não restaurada ao estado forward após o teste de down migration.
- Suite/build falha, teste flakey não explicado ou falha de recovery que duplique efeito terminal.

## Sign-off contract

- `@qa` pode mover a story apenas para `InReview`, com todos os comandos e artefatos verificados no HEAD informado.
- `@architect` é o único quality gate desta story e deve revisar o HEAD limpo independentemente.
- `status: Done`, fan-in, merge, push e qualquer publicação ficam fora da execução deste gate até o `PASS` independente.

## QA Executor Record

### Preflight

- Base limpa confirmada em `39e2eeb2cdf92dccc60067f7c01bf0394baf185c`.
- Dependências W1/W2 confirmadas como `Done` antes do dispatch.
- PR aberta #6 revisada; o escopo é CI privado e não cobre este release gate.
- Materialização PO: `118f891`; contrato RED: `4621c23`; runner inicial: `eb90031`.

### Execução test-first

- O RED falhou pela ausência esperada de `runtime-load-gate.mjs`.
- A primeira execução real detectou incompatibilidade do novo bloco com o parser rolling de retenção; o gate falhou fechado.
- A remediação `e64ac6e` isolou volumes e budgets em `runtime-scale-gate.yaml`, preservando byte/semanticamente o contrato de produção compartilhado.
- O runner local executou 13 fronteiras em `77.729 ms`, todas `PASS`, e gravou somente métricas agregadas.
- O perfil usado no workflow executou as cinco fronteiras portáveis em `7.304 ms`, todas `PASS`.

### Acceptance Criteria verification

| AC | Status | Evidência |
|---|---|---|
| 1 | PASS | YAML dedicado validado por JSON Schema; workload `2 ms`, abaixo do budget `2.500 ms`; gate total abaixo de `1.200.000 ms`. |
| 2 | PASS | `1005` projetos, `1005` campanhas, `2010` artefatos, `1005` jobs e `10050` eventos, sem órfãos. |
| 3 | PASS | Suites focais de hidratação, SSE/fallback, worker/journal/recovery e lifecycle aprovadas; zero efeito terminal duplicado. |
| 4 | PASS | Reset local, down/forward real, queries de RLS/grants/backend-only, 195 asserts pgTAP e DB lint aprovados. |
| 5 | PASS | Redactor central focal, scanner adversarial, privacy CLI e gitleaks sem finding; artefato contém apenas agregados. |
| 6 | PASS | Composition/lifecycle/startup/observability: 18 testes focais aprovados e full suite sem regressão. |
| 7 | PASS | 763 testes + 5 skips, typecheck, lint, build server/client e perfil CI aprovados; nenhum deploy/dado real. |
| 8 | PENDING | `@qa` concluiu o executor gate; aguarda veredito independente do `@architect`. |

### File List real

- `.github/workflows/quality.yml`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/runtime-scale-security-gate.json`
- `apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs`
- `docs/stories/epic-18/EPIC-18-EVIDENCE.md`
- `docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md`
- `docs/stories/epic-18/STORY-18.W3.1-runtime-scale-security-gate.md`
- `docs/stories/epic-18/evidence/STORY-18.W3.1.md`
- `docs/stories/epic-18/epic-18-state.json`

## QA Results

| Round | Executor | Veredito | Blockers | Resultado |
|---|---|---|---:|---|
| Gate 1 | `@qa` | FAIL | 1 | Novo bloco na governança compartilhada violava o parser rolling de retenção. |
| Gate 2 | `@qa` | PASS | 0 | 13/13 comandos locais e perfil CI aprovados; handoff ao `@architect`. |

### Handoff

- Executor review target: o HEAD limpo retornado ao orquestrador; o artefato primário avaliou o código em `e64ac6e`.
- `@qa`: ACK — gate, evidências e File List completos.
- `@architect`: PENDING — revisão independente obrigatória.
- `@devops`: não acionado; não houve push, merge, deploy ou fan-in.
- Story permanece `InReview`; epic permanece `in_progress`.

## Change Log

- 2026-07-15: contrato W3 materializado após W1/W2 `Done`, com SDC metadata, allowlist, entidades, gates Supabase, volumes, thresholds e sign-offs explícitos.
- 2026-07-15: runner test-first, workload determinístico, round-trip local de retenção, security queries, CI profile e evidência sanitizada entregues para revisão independente.
