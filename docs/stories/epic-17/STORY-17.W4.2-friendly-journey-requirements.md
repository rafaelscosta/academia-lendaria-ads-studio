---
status: ReadyForHumanPilot
story_id: "17.W4.2"
title: "Requisitos públicos compreensíveis na Jornada"
epic: 17
wave: "W4"
effort: 4h
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
depends_on: ["17.W4.1"]
involves_ui: true
---

# STORY-17.W4.2 - Requisitos públicos compreensíveis na Jornada

## Story

**Como** operador que consulta uma skill bloqueada
**Quero** entender o que falta em linguagem de produto
**Para** completar a preparação sem interpretar códigos internos ou uma regra
1-de-N como várias obrigações.

## Acceptance Criteria

1. A apresentação padrão não expõe `required_field`, `recommended_field`,
   `met`, `missing` ou paths técnicos como copy principal.
2. Requisitos alternativos são agrupados como uma única escolha 1-de-N; não
   aparecem como várias pendências obrigatórias.
3. Bloqueadores, recomendações e itens concluídos têm hierarquia, texto e
   semântica acessível próprios; estado não depende somente de cor.
4. Campos conhecidos usam os títulos do ProjectBrief v1 e fallback humano;
   pendências de campo apontam para a seção correta do Briefing.
5. O snapshot, os hashes e o contrato técnico do backend permanecem intactos.
6. Testes cobrem tradução, agrupamento 1-de-N, links, ordem, acessibilidade e a
   ausência dos tokens internos no conteúdo padrão.

## Tasks

- [x] Criar helper de labels derivado do schema canônico.
- [x] Reestruturar o painel de requisitos sem alterar o snapshot público.
- [x] Atualizar testes de componente e helper, incluindo `anyOf` já satisfeito.
- [x] Validar desktop/mobile e registrar evidência.

## File List

- `docs/stories/epic-17/STORY-17.W4.2-friendly-journey-requirements.md`
- `docs/stories/epic-17/evidence/STORY-17.W4.2.md`
- `docs/stories/epic-17/epic-17-state.json`
- `apps/academia-lendaria-ads-studio/src/lib/briefing-fields.ts`
- `apps/academia-lendaria-ads-studio/src/lib/briefing-fields.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/01-journey-raw-requirements.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/03-journey-friendly-requirements.png`

## Stop points

- Alterar o contrato/hashes autoritativos para resolver um problema de copy.
- Representar `anyOf` como AND.
- Ocultar bloqueadores necessários para liberar a skill.
