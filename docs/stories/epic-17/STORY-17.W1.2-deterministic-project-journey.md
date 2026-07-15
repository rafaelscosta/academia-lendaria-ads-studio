---
status: Done
story_id: "17.W1.2"
title: "Jornada e próxima skill determinísticas"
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
  - "apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.mjs"
  - "apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.d.mts"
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
  - "apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.mjs"
  - "apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.d.mts"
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

- [x] O serviço calcula o status exclusivamente a partir do ProjectBrief v1, catálogo, unlock rules e artefatos verificados da release pública aprovada; não mantém uma segunda tabela privada de peças ou pré-requisitos.
- [x] Para cada fixture pública congelada, validator/CLI público e serviço privado produzem a mesma skill, estado, motivos e próxima ação; o painel apenas apresenta esse snapshot.
- [x] O snapshot diferencia requisitos atendidos, ausentes e `not_applicable`, com motivo estável por requisito; a UI torna essas três classes visíveis e consultáveis por nome/role.
- [x] Artefato concluído fora do painel e reconhecido pelo CLI aparece como concluído após refresh, sem novo skill run e sem mutação no endpoint de status.
- [x] Empates usam a ordem canônica do catálogo e, como desempate final, o `skill_id`; execuções repetidas e ordens diferentes da mesma fixture retornam a mesma próxima skill.
- [x] Catálogo gerado registra versão/hash da fonte pública e `catalog:generate` reproduz o módulo; versão desconhecida ou hash divergente falha fechado antes de calcular readiness.

## Tasks

- [x] Confirmar baseline e cobertura de PR.
- [x] Fixar versões/hashes do catálogo e unlock rules e congelar fixtures públicas de paridade.
- [x] Escrever contract tests de paridade, explicabilidade, refresh e desempate antes da implementação.
- [x] Implementar dentro da File List aprovada.
- [x] Rodar unitários, contract tests e browser smoke; registrar evidência sanitizada.
- [x] Atualizar checkboxes e File List real; epic state reservado ao fan-in da wave.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.mjs`
- `apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.d.mts`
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
| 2026-07-15 | @dev | Contratos públicos pinados, engine determinística, serviço read-only e apresentação do snapshot implementados e validados. |
| 2026-07-15 | @dev | Story movida para InReview com evidência sanitizada; QG independente permanece pendente. |
| 2026-07-15 | @qa | QG1 FAIL (46/100): fallback local na UI, parser permissivo, drift do decider e ArtifactIndex parcial bloqueiam aprovação. |
| 2026-07-15 | @po/@qa | Allow-list ampliada e revalidada para vendor imutável do decider público 16.W2.3 e sua declaração de tipos. |
| 2026-07-15 | @dev | QG1 remediado: UI fail-closed, parser pinado, decider público byte-idêntico e ArtifactIndex integral; gates e browser smoke aprovados para handoff QG2. |
| 2026-07-15 | @qa | QG2 FAIL (84/100): parser cliente ainda aceitava `contractRefs` com skills e refs controlados pelo payload. |
| 2026-07-15 | @dev | QG2 remediado com manifesto público congelado, comparação deep-exact e validação da ordem/comandos das 31 skills; gates aprovados para handoff QG3. |
| 2026-07-15 | @qa | QG3 PASS 97/100, confiança 0,96, zero findings bloqueantes; ACs, tasks e File List aprovados e story encerrada como Done. |

## Dev Agent Record

- Executor: `@dev` via `sinkra wave execute`
- Branch: `wave/17-w1/story-17.W1.2`
- Baseline integrado: `ec2123a8f6a7e3764f1afa96a24394c83c4293bb`
- RED: `89461ca`
- Implementação: `62d540e`
- RED da remediação QG1: `5171a04`
- Implementação da remediação QG1: `138e978`
- RED da remediação QG2: `0fc5f7a`
- Implementação da remediação QG2: `0beac0c`
- Evidência: `docs/stories/epic-17/evidence/STORY-17.W1.2.md`

## File List real

- `data/contracts/public-skill-catalog.1.0.0.json`
- `data/contracts/public-skill-unlock-rules.0.1.0.json`
- `scripts/generate-skill-catalog.mjs`
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.mjs`
- `apps/academia-lendaria-ads-studio/server/project-status/public-skill-readiness.d.mts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/status.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-status.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `docs/stories/epic-17/STORY-17.W1.2-deterministic-project-journey.md`
- `docs/stories/epic-17/evidence/STORY-17.W1.2.md`

## QA Results

### Round 1 — FAIL (46/100)

O `@qa` bloqueou fallback local da UI, parser cliente permissivo, drift do
decider privado e validação parcial do ArtifactIndex. Os quatro findings foram
congelados em RED e remediados em `138e978`.

### Round 2 — FAIL (84/100)

O `@qa` confirmou os quatro bloqueios anteriores como fechados e reteve um
único finding: `contractRefs` ainda aceitava skills e refs escolhidos pelo
payload. O probe adversarial foi congelado e o manifesto confiável foi fixado
em `0beac0c`.

### Round 3 — PASS (97/100; confiança 0,96)

O `@qa` aprovou todos os acceptance criteria e tasks, a File List real, os
gates e as remediações dos Rounds 1 e 2. Zero findings bloqueantes. Uma
tentativa adicional de repetir Chromium no ambiente do QG encontrou uma
limitação ambiental não bloqueante; o smoke Chromium do executor e os testes
de componente/cliente já haviam passado nos cenários válido e fail-closed.

## ACKs finais

- `@dev`: ACK de implementação, gates, evidência e worktree limpa.
- `@qa`: ACK do QG3 PASS, score 97/100, confiança 0,96 e zero bloqueios.
- Fan-in: reservado a `@devops`; nenhum epic state, merge, push ou deploy foi executado nesta lane.
