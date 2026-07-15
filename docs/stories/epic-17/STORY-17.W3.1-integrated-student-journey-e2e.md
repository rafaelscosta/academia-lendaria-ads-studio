---
status: InProgress
story_id: "17.W3.1"
title: "E2E integrado da jornada do aluno"
epic: 17
wave: "W3"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: building
confidence_level: high-risk
involves_ui: true
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W2.2", "17.W2.3", "18.W3.1"]
consumes_artifacts_of: ["17.W2.1", "17.W2.2", "17.W2.3", "18.W1.2", "18.W2.2", "18.W3.1"]
entity_input:
  entity_type: "IntegratedStudentJourney"
  description: "Briefing, jornada, revisão, recovery, campanha e semana aprovados separadamente, ainda sem uma prova única reproduzível."
  status_expected: "component-gates-passed"
entity_output:
  entity_type: "IntegratedStudentJourney"
  description: "Jornada sintética comprovada em build de produção, desktop/mobile, com decisão humana e recovery autoritativo."
  status_expected: "integrated-e2e-reviewed"
artifact_contract:
  schema_version: "artifact-contract-v1"
  primary_artifact: "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  evidence_document: "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
  test_manifest: "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  required_signoffs: ["@qa", "@architect"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  - "docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json"
  - "docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md"
  - "docs/stories/epic-17/evidence/STORY-17.W3.1.md"
---

# STORY-17.W3.1 - E2E integrado da jornada do aluno

## Story

**Como** aluno operando o Studio sem assistência de desenvolvimento
**Quero** concluir uma jornada sintética ponta a ponta em uma única suíte
**Para** provar que briefing, execução, revisão, campanha, semana e recovery
compõem o mesmo fluxo antes do piloto com operador real.

## Acceptance Criteria

1. A suíte usa a UI e os contratos reais para importar um ProjectBrief v1
   sintético, consumir a próxima skill pinada pelo contrato público, persistir
   job/proposta e concluir revisão humana com artefato confirmado.
2. A mesma sessão cria campanha e semana, confirma leitura literal, recebe uma
   proposta do Diagnosticador e registra uma decisão humana append-only; nenhuma
   chamada de mutação Meta é emitida.
3. Chromium executa o build de produção em 1440x1000 e 390x844, preservando
   ação, contexto, estado concluído e ausência de overflow horizontal.
4. Fault injection prova tentativa falha, retry rastreável, cancelamento
   confirmado, novo retry e sucesso; restart do frontend mais reload preservam
   o runtime autoritativo sem reviver terminal ou duplicar efeito.
5. O snapshot usa exatamente os hashes/releases públicos pinados; testes de
   regressão preservam tenant binding, RLS/grants, SSE→polling failover,
   CAS/attempt e `service_role` backend-only sem migration ou relaxamento.
6. Fixtures e evidência contêm somente dados sintéticos e IDs opacos; a policy
   central rejeita segredo, PII, path absoluto e payload bruto no pacote e no
   diff da story.
7. `npm run test:e2e` inclui esta suíte contra build de produção e falha se
   qualquer etapa, fronteira de privacidade ou prova de restart ficar vazia.
8. `@qa` entrega apenas `InReview`; `@architect` independente registra o gate.
   Operador real, fan-in, state, push, PR e deploy continuam fora desta story.

## Tasks

- [x] Confirmar baseline, dependências W2/APP-18 e cobertura de PR aberta.
- [ ] Congelar fixture sintética, fault injection e RED ponta a ponta.
- [ ] Implementar a suíte e o comando E2E padrão dentro da allowlist.
- [ ] Rodar browser desktop/mobile, recovery/restart e gates proporcionais.
- [ ] Registrar evidência sanitizada, File List real e handoff `InReview`.

## File List proposta

- `apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json`
- `docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md`
- `docs/stories/epic-17/evidence/STORY-17.W3.1.md`

## Dev Notes

- Baseline integrado: `443abf8560bb2f2d98f8d6f889cc2a143d571eff`.
- A única PR aberta, `#6`, cobre hardening/CI e não contém esta suíte, fixture,
  comando ou evidência integrada.
- A fixture é um boundary sintético: serve a aplicação real compilada e um
  runtime em memória fora do bundle; não substitui RLS nem vira SOT produtivo.
- A perda de stream é intencional para provar polling fallback; o journal
  sintético permanece vivo durante o restart do frontend.
- W3.2 é o único lugar autorizado para operador real e assistência observada.

## Executor Assignment

```yaml
executor: "@qa"
quality_gate: "@architect"
quality_gate_tools:
  - "production-build"
  - "playwright-chromium"
  - "fault-injection"
  - "privacy-scan"
  - "vitest"
  - "typecheck-lint-build"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Build/preview de produção e Chromium desktop/mobile.
- Falha → retry → cancel → retry → sucesso, restart e reload.
- Regressões focais W2/APP-18, typecheck, lint, builds e suíte proporcional.
- `scanEvidencePrivacy` no artefato e diff; inspeção de zero mutação Meta.

## Stop Conditions

- Teste usar dado real, segredo, operador humano ou endpoint Meta.
- Fixture calcular readiness, aceitar contrato público divergente ou tratar
  cache local como confirmação do journal.
- Recovery reabrir terminal, perder attempt/CAS ou passar sem restart real.
- Mudança exigir migration, relaxamento de RLS/grants ou `service_role` no cliente.
- Qualquer path fora da allowlist, gate vermelho ou evidência com path absoluto.
- Alteração de epic state, fan-in, push, PR, deploy ou canonical main.

## QA Executor Record

### Preflight

- Worktree: `wave/17-w3/story-17.W3.1`, criada do baseline integrado acima.
- `17.W2.2`, `17.W2.3` e `18.W3.1`: `Done`; W2 da APP-17: `completed`.
- PR `#6` inspecionada por arquivos; não cobre o E2E integrado.
- Nenhum dado real, fan-in, state, push, PR ou deploy autorizado.

## QA Results

- `@architect`: PENDING — gate independente obrigatório no review target limpo.

## Change Log

- 2026-07-15: rascunho mínimo rematerializado em contrato completo
  `Ready -> InProgress` antes do RED, com allowlist, entidades, gates,
  privacidade, recovery e fronteira W3.2 explícitos.
