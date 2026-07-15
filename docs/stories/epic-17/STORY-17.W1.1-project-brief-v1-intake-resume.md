---
status: Ready
story_id: "17.W1.1"
title: "Intake e retomada com ProjectBrief v1"
epic: 17
wave: "W1"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 8h
deploy_type: none
appetite: 1d
hill_phase: executing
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

- [ ] O módulo gerado expõe o ProjectBrief v1 da release pública aprovada, sua versão e SHA-256 reproduzível; `catalog:generate` recria byte a byte o artefato em checkout limpo.
- [ ] Import v1 inválido ou de versão desconhecida falha antes de qualquer escrita; fixture v1 válida cria ou atualiza exatamente uma revisão autoritativa e preserva a proveniência por campo.
- [ ] Documento 0.1.0 passa por migração determinística e idempotente para v1, preservando estados `not_applicable`, `pending_confirmation` e a origem de campo; downgrade implícito é rejeitado.
- [ ] Repetir a mesma importação/revisão após erro de transporte mantém um projeto e uma revisão ativa, sem duplicar artefatos ou eventos.
- [ ] Conflito de revisão retorna erro tipado, não sobrescreve o vencedor e permite ao operador recarregar a revisão autoritativa antes de tentar uma nova versão.
- [ ] Reload, logout/login e troca A -> B -> A reidratam do repository o mesmo projeto, revisão e proveniência; o cache visual não é aceito como fonte autoritativa.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Fixar versão/hash do contrato público e congelar fixtures v1, 0.1.0, inválidas e de conflito.
- [ ] Escrever os testes de geração, migração, idempotência e reidratação antes da implementação.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar unitários, integração e browser smoke; registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `data/contracts/project-brief.v1.schema.json`
- `data/project-brief.schema.json`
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
- `docs/stories/epic-17/STORY-17.W1.1-project-brief-v1-intake-resume.md`
- `docs/stories/epic-17/evidence/STORY-17.W1.1.md`

A File List é uma allow-list inicial. Alteração fora dela exige atualizar esta
story e repetir a validação de arquitetura antes de implementar.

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

## Stop Conditions

- Contrato privado perder campo ou semântica pública.
- Import exigir mutação fora do projeto autorizado.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para dispatch na APP-17 W1. |
