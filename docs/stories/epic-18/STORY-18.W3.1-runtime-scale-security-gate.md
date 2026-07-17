---
status: Done
story_id: "18.W3.1"
title: "Gate de escala, recovery e segurança"
epic: 18
wave: "W3"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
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
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts"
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
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts"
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

1. `runtime-governance.yaml` é a raiz canônica e referencia por shape exato `runtime-scale-gate.yaml` e seu schema; AJV, parser rolling e runner validam a mesma referência sem duplicar thresholds ou afrouxar `additionalProperties`.
2. A carga sintética determinística exige exatamente `1005` projetos, `1005` campanhas, `2010` artefatos, `1005` jobs e `10050` eventos; terminal exactly-once é derivado do multiset por `(jobId,effectKey)`, e injeções de duplicata, job ausente ou artefato órfão fazem o gate falhar.
3. Testes integrados cobrem hidratação paginada, SSE primário, polling fallback, journal/recovery, restart, perda de stream, lease race, conflito, concorrência e banco degradado sem duplicar efeito terminal.
4. Retenção executa a sequência local forward/down/forward e consultas reais provam RLS, grants, funções/RPCs e isolamento de `service_role`; nenhuma credencial privilegiada alcança código ou artefato de cliente.
5. O redactor central e um scanner independente normalizam case e todos os separadores (`_`, `-`, `.`, espaço); rejeitam access token, `service.role.key`, credenciais, PII, paths e payload/raw business content em memória, no pacote completo de evidência e no diff. O perfil CI executa o scan mesmo com escrita de evidência desabilitada.
6. Grafo modular, lifecycle, startup/shutdown/recovery e observabilidade mantêm dependências acíclicas, cleanup idempotente, labels limitadas e thresholds vindos da governança validada.
7. Volumes e budgets são igualdade estrita (`syntheticWorkloadMs: 250`, `gateTotalMs: 180000`) e as 13 fronteiras têm budgets máximos e mínimos positivos de bytes/resultados/work units validados; suites, typecheck, lint, builds e perfil CI falham em qualquer fronteira vacuamente verde.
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
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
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
- Evidência não corresponder ao functional HEAD por hash de conteúdo ou checkout conter arquivo untracked fora da allowlist operacional (`.sdc-ack/`, `node_modules/`, `dist/`).
- Restart não provar stop/start/reset limpo e banco forward, ou depender de estado prévio silencioso.

## Contract reapproval after QG1

`@po` reabre a story para `Ready` e aprova a remediação somente sob este contrato:

- `runtime-governance.yaml.scaleGate` deve conter exatamente `config` e `schema`, ambos paths relativos constantes; o parser rolling passa a validar e preservar essa referência.
- Volumes são igualdade, não mínimos: `1005/1005/2010/1005/10050`.
- Budgets globais são `250 ms` sintético e `180.000 ms` total; cada uma das 13 fronteiras recebe `maxDurationMs`, `minOutputBytes`, `minResultCount` e `minWorkUnits` positivos no documento versionado.
- Exactly-once vem dos dados de eventos e effect keys. Nenhum contador de sucesso pode ser literal, nem pode a injeção adversarial ser ignorada.
- Privacy normaliza nomes removendo todo caractere não alfanumérico e faz scan do artefato em memória antes de qualquer decisão de escrita; pacote e diff têm verificação separada.
- O artefato inclui `functionalHead`, `functionalTree`, hash SHA-256 do contrato de governança e hash SHA-256 do manifesto de comandos. A revisão usa o commit que contém esse artefato, mas a prova funcional é content-addressed.
- O clean gate inclui tracked e untracked, com allowlist fechada para `.sdc-ack/`, `node_modules/` e outputs de build conhecidos; nenhum outro untracked é tolerado.
- A recuperação local executa stop/start/reset de modo idempotente, falha fechada se o banco não voltar saudável e deixa o schema forward.

## Sign-off contract

- `@qa` pode mover a story apenas para `InReview`, com todos os comandos e artefatos verificados no HEAD informado.
- `@architect` é o único quality gate desta story e deve revisar o HEAD limpo independentemente.
- `status: Done`, fan-in, merge, push e qualquer publicação ficam fora da execução deste gate até o `PASS` independente.

## QA Executor Record

### Preflight

- Base limpa confirmada em `39e2eeb2cdf92dccc60067f7c01bf0394baf185c`.
- Dependências W1/W2 confirmadas como `Done` antes do dispatch.
- PR aberta #6 revisada; o escopo é CI privado e não cobre este release gate.
- QG1 independente reprovou o primeiro handoff em `2d2c31a` com score `52/100`
  e quatro blockers: governança desconectada, exactly-once literal, privacy
  contornável e evidência/budgets permissivos.
- O PO reabriu a story e reprovou o contrato Round 2 em `cf1c7cd` antes de
  qualquer remediação funcional.

### Execução Round 2 test-first

- `e9b0238` congelou testes adversariais antes da implementação: duplicação de
  efeito terminal, job inexistente, artefato órfão, separadores em chaves
  sensíveis, raw business payload e referência canônica da governança.
- `2a7ce99` conectou o scale gate à raiz canônica e ao parser rolling;
  `9c82849` tornou exactly-once derivado, fechou clean/privacy/restart e gerou
  evidência content-addressed; `5fc6a66` calibrou work units não-vácuos.
- `c9ddcfb` e `8a5d7cf` fecharam o scan do diff sem criar exceção textual que
  pudesse mascarar um segredo real.
- O perfil CI executou cinco fronteiras em `6.705 ms`, todas `PASS`, com scan
  em memória mesmo sem escrita de artefato.
- O gate local executou 13 fronteiras em `127.372 ms`, todas `PASS`, e o
  artefato versionado foi registrado em `f3f6e35`.

### Execução Round 3 test-first

- QG2 reprovou o review target Round 2 com score `68/100` e três blockers:
  volumes ainda aceitavam `1006+`, privacy tinha semânticas divergentes e o
  reset não tolerava o `502` transitório nem garantia recovery forward.
- `a303625` congelou o RED antes da remediação: mutação de cada scalar da
  governança, diff/pacote pela policy central, CI no-write, polling/deadline e
  recovery forward determinístico.
- `f8b5c7d` fechou os três blockers e `d77cad2` passou a medir saúde real por
  DB + REST autenticado depois de o primeiro run revelar `502` persistente no
  endpoint de auth. A recuperação desse run reaplicou o schema forward e falhou
  fechado até a saúde correta ser comprovada.
- O perfil CI passou 5/5 fronteiras em `8.260 ms`. O gate local final passou
  13/13 em `124.461 ms`; a evidência foi versionada em `718119a`.

### Acceptance Criteria verification

| AC | Status | Evidência |
|---|---|---|
| 1 | PASS | Todos os volumes, budgets e 52 scalars das 13 fronteiras são `const`; AJV rejeita `1006` projetos e qualquer mutação. Hash: `cee659ee8600e602065c74f048b69a6f94a4b1635fab18a8d241395d0c563766`. |
| 2 | PASS | Igualdade `1005/1005/2010/1005/10050`; 1005 terminais únicos e 10050 eventos derivados; duplicata, job ausente e artefato órfão falham. |
| 3 | PASS | Hidratação, stream/fallback, journal/recovery e lifecycle aprovados; 74 + 51 testes focais e zero duplicação terminal. |
| 4 | PASS | Stop/start/reset com polling DB + REST, deadline e recovery forward; down e três forwards reais; RLS/backend-only; 195/195 pgTAP; DB lint limpo. |
| 5 | PASS | In-memory, diff e pacote usam exclusivamente `scanEvidencePrivacy`; pacote roda também no CI no-write; 1583 linhas adicionadas inspecionadas sem finding. |
| 6 | PASS | Composition/lifecycle/startup/observability: 18 testes focais aprovados e full suite sem regressão. |
| 7 | PASS | Budgets estritos `250/180000`; 13 fronteiras não-vácuas; 765 testes + 5 skips, typecheck, lint e builds aprovados; nenhum deploy/dado real. |
| 8 | PASS | `@qa` registrou o gate final no functional HEAD; `@architect` aprovou QG3 em `c3deba6` com `98/100`, confiança alta e zero blockers. |

### File List real

- `.github/workflows/quality.yml`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.schema.json`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.schema.json`
- `apps/academia-lendaria-ads-studio/data/runtime-scale-gate.yaml`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/runtime-scale-security-gate.json`
- `apps/academia-lendaria-ads-studio/e2e/epic-18-runtime-resilience.spec.ts`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/scripts/runtime-load-gate.mjs`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.qg.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.test.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-retention.ts`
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
| QG1 | `@architect` | FAIL 52/100 | 4 | Governança desconectada, exactly-once literal, privacy bypassável e evidência/budgets permissivos. |
| Round 2 | `@qa` | PASS | 0 | Contrato PO reprovado antes do RED; CI 5/5 e local 13/13 aprovados; handoff para QG2 independente. |
| QG2 | `@architect` | FAIL 68/100 | 3 | Constância incompleta, policies de privacy divergentes e reset/recovery sem health polling robusto. |
| Round 3 | `@qa` | PASS | 0 | RED determinístico verde; CI 5/5 e local 13/13 aprovados; handoff para QG3 independente. |
| QG3 | `@architect` | PASS 98/100 | 0 | Confiança alta; ACs, tasks, File List, evidência sanitizada e recovery forward aprovados no HEAD `c3deba6`. |

### Completion notes

- Functional HEAD comprovado: `d77cad2636d3e74d699bc68ac526f963781650e5`;
  tree `038c2737c161b6b8a4172a8f79983477e6d3640b`.
- Evidence HEAD: `718119aa3784109914c24ec92c30dd2eddb6c92a`;
  o QG3 avaliou o review target limpo `c3deba67886c09180c926d404ba926825c66beeb`.
- O primeiro probe de auth permaneceu em `502`; o gate falhou fechado, o
  recovery reaplicou as migrations, comprovou o schema forward e o probe final
  DB + REST confirmou saúde antes da aprovação.
- Story encerrada como `Done`; W3 e Epic 18 concluídos no estado versionado.

### ACKs finais

- `@qa`: ACK — três rounds de execução, evidências, ACs, tasks e File List completos.
- `@architect`: ACK — QG3 `PASS`, score `98/100`, confiança alta, zero blockers.
- `@devops`: handoff limpo pronto para fan-in; nenhum push, merge ou deploy foi executado.

## Change Log

- 2026-07-15: contrato W3 materializado após W1/W2 `Done`, com SDC metadata, allowlist, entidades, gates Supabase, volumes, thresholds e sign-offs explícitos.
- 2026-07-15: runner test-first, workload determinístico, round-trip local de retenção, security queries, CI profile e evidência sanitizada entregues para revisão independente.
- 2026-07-15: QG1 reprovado; `@po` reabriu e reprovou qualquer implementação fora do contrato Round 2 content-addressed, não-vacuous e fail-closed acima.
- 2026-07-15: Round 2 remediou os quatro blockers, passou os perfis CI/local,
  restaurou o Supabase ao estado forward e entregou evidência sanitizada para QG2.
- 2026-07-15: QG2 reprovado em 68/100; Round 3 tornou governança totalmente
  constante, unificou privacy na policy central e adicionou health/recovery
  fail-closed, com evidência final pronta para QG3.
- 2026-07-15: QG3 aprovado em 98/100, confiança alta e zero blockers; story,
  W3 e Epic 18 encerrados como `Done` e entregues ao `@devops` para fan-in.
- 2026-07-17: follow-up de CI tornou o scan do diff consciente do tipo de
  arquivo, preservando a política central para literais, PII, paths e payloads
  enquanto remove falsos positivos de identificadores de implementação.
