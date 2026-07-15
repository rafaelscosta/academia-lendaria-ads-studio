---
status: Ready
story_id: "17.W1.2"
title: "Jornada e próxima skill determinísticas"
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
quality_gate: "@qa"
model: "sonnet"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["17.W1.1", "16.W2.3"]
consumes_artifacts_of: ["16.W2.3"]
entity_input:
  entity_type: "ProjectReadiness"
  description: "ProjectBrief v1, catálogo, unlock rules e artefatos verificados conforme a release pública aprovada."
  status_expected: "public-readiness-pinned"
entity_output:
  entity_type: "ProjectJourney"
  description: "Estado e próxima skill determinísticos, explicáveis e equivalentes entre CLI, serviço e painel."
  status_expected: "parity-confirmed"
file_scope: shared
touched_paths:
  - "data/contracts/public-skill-catalog.1.0.0.json"
  - "data/contracts/public-skill-unlock-rules.0.1.0.json"
  - "data/skill-catalog.json"
  - "data/skill-unlock-rules.json"
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/readiness.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/readiness.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx"
  - "docs/stories/epic-17/STORY-17.W1.2-deterministic-project-journey.md"
  - "docs/stories/epic-17/evidence/STORY-17.W1.2.md"
affected_paths:
  - "data/contracts/public-skill-catalog.1.0.0.json"
  - "data/contracts/public-skill-unlock-rules.0.1.0.json"
  - "data/skill-catalog.json"
  - "data/skill-unlock-rules.json"
  - "scripts/generate-skill-catalog.mjs"
  - "apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/status.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/readiness.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/readiness.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx"
  - "docs/stories/epic-17/STORY-17.W1.2-deterministic-project-journey.md"
  - "docs/stories/epic-17/evidence/STORY-17.W1.2.md"
---

# STORY-17.W1.2 - Jornada e próxima skill determinísticas

## Objetivo

Exibir no Studio o mesmo estado e próxima skill calculados pelos contratos públicos.

## Story

**Como** operador que precisa saber o próximo passo do projeto
**Quero** ver no Studio o mesmo readiness calculado pelos contratos públicos
**Para** continuar a jornada sem regras privadas ou recomendações contraditórias.

## Acceptance Criteria

- [ ] O serviço calcula o status exclusivamente a partir do ProjectBrief v1, catálogo, unlock rules e artefatos verificados da release pública aprovada; não mantém uma segunda tabela privada de peças ou pré-requisitos.
- [ ] Para cada fixture pública congelada, validator/CLI público e serviço privado produzem a mesma skill, estado, motivos e próxima ação; o painel apenas apresenta esse snapshot.
- [ ] O snapshot diferencia requisitos atendidos, ausentes e `not_applicable`, com motivo estável por requisito; a UI torna essas três classes visíveis e consultáveis por nome/role.
- [ ] Artefato concluído fora do painel e reconhecido pelo CLI aparece como concluído após refresh, sem novo skill run e sem mutação no endpoint de status.
- [ ] Empates usam a ordem canônica do catálogo e, como desempate final, o `skill_id`; execuções repetidas e ordens diferentes da mesma fixture retornam a mesma próxima skill.
- [ ] Catálogo gerado registra versão/hash da fonte pública e `catalog:generate` reproduz o módulo; versão desconhecida ou hash divergente falha fechado antes de calcular readiness.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Fixar versões/hashes do catálogo e unlock rules e congelar fixtures públicas de paridade.
- [ ] Escrever contract tests de paridade, explicabilidade, refresh e desempate antes da implementação.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar unitários, contract tests e browser smoke; registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `data/contracts/public-skill-catalog.1.0.0.json`
- `data/contracts/public-skill-unlock-rules.0.1.0.json`
- `data/skill-catalog.json`
- `data/skill-unlock-rules.json`
- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/readiness.ts`
- `apps/academia-lendaria-ads-studio/src/lib/readiness.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `docs/stories/epic-17/STORY-17.W1.2-deterministic-project-journey.md`
- `docs/stories/epic-17/evidence/STORY-17.W1.2.md`

A File List é uma allow-list inicial. Alteração fora dela exige atualizar esta
story e repetir a validação de PO/QA antes de implementar.

## Dev Notes

- Baseline integrado: `658f848`. A Story `17.W1.1` deve ser concluída primeiro; esta story não reaplica mudanças do ProjectBrief.
- Dependência cross-repo: readiness/next-skill públicos são entregues por `16.W2.3`. Enquanto esse artefato não estiver versionado e verificável, a story permanece `Ready`, porém bloqueada para dispatch.
- `server/project-status/status.ts` hoje contém a tabela privada `PIECES`; a implementação deve substituí-la pelo catálogo/unlock rules públicos, mantendo o endpoint read-only.
- `scripts/generate-skill-catalog.mjs` também pertence à `17.W1.1`; por isso `file_scope: shared` e os grupos da W1 são sequenciais.
- Use fixtures públicas pinadas, sem dependência de filesystem entre repositórios. Evidência deve conter apenas versões, hashes e IDs sintéticos.
- `deploy_type: none`: não há publicação externa; o smoke local do painel e do endpoint continua obrigatório.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@qa"
model: "sonnet"
quality_gate_tools: ["tests", "contract-fixtures", "browser-smoke"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Contract tests contra fixtures públicas.
- Unitários de status e prioridade.
- Reload com artefato criado fora do painel.

## Stop Conditions

- Painel precisar manter regra de unlock própria.
- Resultado contradizer `status-funil` para a mesma fixture.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para dispatch na APP-17 W1. |
| 2026-07-15 | @po/@qa | Allow-list ampliada e revalidada para snapshots públicos imutáveis, isolando-os do catálogo privado enriquecido. |
