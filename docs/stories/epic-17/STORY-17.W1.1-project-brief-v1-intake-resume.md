---
status: Done
story_id: "17.W1.1"
title: "Intake e retomada com ProjectBrief v1"
epic: 17
wave: "W1"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: done
confidence_level: know-how
involves_ui: true
task_mode: EXECUTAR
cli: codex
executor: "@dev"
quality_gate: "@architect"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["GATE-0", "16.W1.1"]
consumes_artifacts_of: ["16.W1.1"]
entity_input:
  entity_type: "ProjectBrief"
  description: "Documento standalone 0.1.0 ou ProjectBrief v1 proveniente da release pública aprovada."
  status_expected: "public-contract-pinned"
entity_output:
  entity_type: "ProjectBriefRevision"
  description: "Revisão v1 validada, persistida com proveniência e retomável pelo workspace autoritativo."
  status_expected: "authoritative-v1"
file_scope: shared
touched_paths:
  - "data/contracts/project-brief.v1.schema.json"
  - "data/project-brief.schema.json"
  - "data/contracts/fixtures/project-brief/**"
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/stores/project-store.ts"
  - "apps/academia-lendaria-ads-studio/src/stores/project-store.test.ts"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/package-lock.json"
  - "apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.test.ts"
  - "apps/academia-lendaria-ads-studio/e2e/story-17-w1-project-brief.mjs"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/index.html"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/main.ts"
  - "apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/vite.config.mjs"
  - "docs/stories/epic-17/STORY-17.W1.1-project-brief-v1-intake-resume.md"
  - "docs/stories/epic-17/evidence/STORY-17.W1.1.md"
affected_paths:
  - "data/contracts/project-brief.v1.schema.json"
  - "data/project-brief.schema.json"
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx"
  - "docs/stories/epic-17/STORY-17.W1.1-project-brief-v1-intake-resume.md"
  - "docs/stories/epic-17/evidence/STORY-17.W1.1.md"
---

# STORY-17.W1.1 - Intake e retomada com ProjectBrief v1

## Objetivo

Consumir o contrato público ProjectBrief v1 para criar, importar, retomar e trocar projetos sem um modelo privado divergente.

## Story

**Como** operador que inicia ou retoma um projeto no Studio
**Quero** importar e persistir o ProjectBrief v1 publicado pelo Cohort
**Para** continuar o trabalho no mesmo projeto e revisão, sem fork privado do contrato.

## Acceptance Criteria

- [x] O módulo gerado expõe o ProjectBrief v1 da release pública aprovada, sua versão e SHA-256 reproduzível; `catalog:generate` recria byte a byte o artefato em checkout limpo.
- [x] Import v1 inválido ou de versão desconhecida falha antes de qualquer escrita; fixture v1 válida cria ou atualiza exatamente uma revisão autoritativa e preserva a proveniência por campo.
- [x] Documento 0.1.0 passa por migração determinística e idempotente para v1, preservando estados `not_applicable`, `pending_confirmation` e a origem de campo; downgrade implícito é rejeitado.
- [x] Repetir a mesma importação/revisão após erro de transporte mantém um projeto e uma revisão ativa, sem duplicar artefatos ou eventos.
- [x] Conflito de revisão retorna erro tipado, não sobrescreve o vencedor e permite ao operador recarregar a revisão autoritativa antes de tentar uma nova versão.
- [x] Reload, logout/login e troca A -> B -> A reidratam do repository o mesmo projeto, revisão e proveniência; o cache visual não é aceito como fonte autoritativa.

## Tasks

- [x] Confirmar baseline e cobertura de PR.
- [x] Fixar versão/hash do contrato público e congelar fixtures v1, 0.1.0, inválidas e de conflito.
- [x] Escrever os testes de geração, migração, idempotência e reidratação antes da implementação.
- [x] Implementar dentro da File List aprovada.
- [x] Rodar unitários, integração e browser smoke; registrar evidência sanitizada.
- [x] Atualizar checkboxes e File List real; o epic state permanece reservado ao fan-in da wave.

## File List proposta

- `data/contracts/project-brief.v1.schema.json`
- `data/project-brief.schema.json`
- `data/contracts/fixtures/project-brief/**`
- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.ts`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.test.ts`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/package-lock.json`
- `apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.ts`
- `apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.test.ts`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w1-project-brief.mjs`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/main.ts`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/vite.config.mjs`
- `docs/stories/epic-17/STORY-17.W1.1-project-brief-v1-intake-resume.md`
- `docs/stories/epic-17/evidence/STORY-17.W1.1.md`

A File List é uma allow-list inicial. Alteração fora dela exige atualizar esta
story e repetir a validação de arquitetura antes de implementar.

Ampliação aprovada para remediation do QG Round 1: dependências AJV 2020,
adapter privado versionado e harness/browser proof entram na allow-list sem
alterar a fronteira de produção fora do intake.

## Dev Notes

- Baseline integrado: `658f848`. O Gate 0 já compõe a branch de origem; não busque ou reaplique commits do gate.
- Dependência cross-repo: a story consome o contrato entregue pela Story pública `16.W1.1`. Use uma release/ref e hash explícitos; nunca importe por path do checkout público.
- `scripts/generate-skill-catalog.mjs` é compartilhado com a Story `17.W1.2`; por isso `file_scope: shared` e os grupos da W1 são sequenciais.
- A migração deve ficar em código puro e testável no domínio. Persistência continua owner/workspace-aware no repository; Zustand permanece cache.
- Evidência só pode conter versões, hashes e IDs sintéticos. Não inclua ProjectBrief real, PII, segredo ou path absoluto.
- `deploy_type: none`: não há publicação externa; o smoke local de import, reload e troca de projeto continua obrigatório.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
model: "sonnet"
quality_gate_tools: ["tests", "contract-fixtures", "browser-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Unitários de migração, revisão e idempotência.
- Integração com store persistente.
- Browser smoke de import, reload e troca de projeto.

## Dev Agent Record

### Implementação

- O adapter fixa `cohort-de-marketing@f989ce6`, versão `1.0.0` e SHA-256
  `9d03852e9ad79272b1fcfa2a495e2fb285e0d224beaac15fc5be5d7c8939b231`.
- Os schemas privado e público são byte a byte iguais aos artefatos congelados;
  o generator publica schema v1, versão, ref e hash no módulo gerado.
- O intake aceita envelope v1 ou documento 0.1.0, valida antes do primeiro acesso
  ao repository e materializa IDs privados sem alterar dados ou proveniência.
- A ponte 0.1.0 remove `fieldMeta`, preserva `pending_confirmation` e
  `not_applicable`, normaliza referências legadas para POSIX e rejeita downgrade.
- Retry e reload reutilizam o projeto/revisão autoritativos; divergência continua
  retornando `RevisionConflictError`, e `resolveConflict` relê o vencedor.
- O repository existente já fornecia OCC tipado e hidratação autoritativa; por
  isso nenhum arquivo dessa camada precisou ser alterado.

### Test-first e commits

- `05f004e` - contrato de testes congelado; 6 falhas esperadas e 31 testes de
  baseline aprovados antes da implementação.
- `9876b38` - consumo do contrato canônico, validação/migração e intake v1.
- `b4cf7a2` - handoff inicial com evidência sanitizada.
- `deefbb8` - testes adversariais de referências de proveniência.
- `b41e5f0` - enforcement POSIX alinhado ao contrato público.

### Evidências

- Evidência sanitizada: `docs/stories/epic-17/evidence/STORY-17.W1.1.md`.
- Full suite após remediação do QG: 666 testes passaram e 5 foram ignorados;
  79 arquivos passaram e 2 foram ignorados.
- Lint, typecheck, build do cliente, build do servidor, catalog validation e
  `git diff --check`: PASS.
- Smoke persistente Chromium desktop e mobile: import v1, reload, A -> B -> A,
  logout/login, mesma revisão/proveniência e zero erros de runtime. O harness é
  explicitamente mockado e não alega autenticação Supabase.

### Remediação do Quality Gate Round 1

- A validação canônica agora usa AJV draft 2020-12 e `ajv-formats` pinados,
  exatamente três formatos customizados e corpus positivo/negativo dos 120
  caminhos canônicos da release.
- Fixtures públicas foram vendorizadas no repo privado e comparadas byte a byte
  com `cohort-de-marketing@f989ce6`; runtime e testes não dependem de checkout
  cross-repo.
- `source` preserva `user`, `artifact`, `inferred` e `migration` sem colapso.
- Extensões privadas `artifacts`, `fact:` e `gap:` foram isoladas no adapter
  versionado `studio-legacy-extension/1.0.0`, sempre antes do AJV canônico.
- A tela real prova dispatch para a action persistente; o browser harness prova
  retomada e troca de projeto em repository mock persistente, com fronteira
  declarada na UI e evidência.

## File List real

- `data/contracts/project-brief.v1.schema.json`
- `data/project-brief.schema.json`
- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.ts`
- `apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.ts`
- `apps/academia-lendaria-ads-studio/src/lib/private-project-brief-adapter.test.ts`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/package-lock.json`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w1-project-brief.mjs`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/main.ts`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w1/vite.config.mjs`
- `data/contracts/fixtures/project-brief/project-brief-1.0.0.valid.json`
- `data/contracts/fixtures/project-brief/relative-source-path.valid.json`
- `docs/stories/epic-17/STORY-17.W1.1-project-brief-v1-intake-resume.md`
- `docs/stories/epic-17/evidence/STORY-17.W1.1.md`

## QA Prep

- Recalcular o SHA-256 do schema v1 e verificar a reprodução byte a byte do
  módulo gerado após duas execuções de `catalog:generate`.
- Exercitar envelopes v1 adversariais: versão desconhecida, dot-path privado,
  referência absoluta/backslash, `fieldMeta` dentro de `data` e downgrade.
- Confirmar no repository fake que retry após resposta perdida mantém uma
  revisão e que `resolveConflict` não sobrescreve a revisão vencedora.
- Reexecutar smoke desktop/mobile e revisar que o cache nunca é fonte do reload.

## QA Results

- Veredito independente: PASS.
- Rodada final: 2.
- Score: 96/100.
- Findings bloqueantes: nenhum.
- Achados do Round 1 fechados: paridade AJV dos 120 paths, proveniência
  preservada, adapter privado anterior à fronteira canônica e jornada
  persistente proporcional desktop/mobile.
- Gates: 86/86 focados, 19/19 contrato público, 666 testes passados e 5
  ignorados, catálogo, lint, typecheck, builds e hashes aprovados.
- ACs e stop conditions: PASS; story encerrada como `Done`.

## Stop Conditions

- Contrato privado perder campo ou semântica pública.
- Import exigir mutação fora do projeto autorizado.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para dispatch na APP-17 W1. |
| 2026-07-15 | @dev | Implementação teste-first concluída e encaminhada ao Quality Gate independente. |
| 2026-07-15 | @dev | Self-review endureceu referências POSIX e revalidou a suíte integral. |
| 2026-07-15 | @architect | QG Round 1 FAIL 62; solicitado AJV/paridade, adapter privado e prova persistente completa. |
| 2026-07-15 | @dev | Remediação do Round 1 concluída; suíte integral e browser proof verdes, encaminhada ao QG Round 2. |
| 2026-07-15 | @architect | QG Round 2 PASS 96/100; zero findings bloqueantes e story encerrada como Done. |
