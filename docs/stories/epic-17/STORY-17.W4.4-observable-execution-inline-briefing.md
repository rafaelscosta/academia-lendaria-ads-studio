---
status: InReview
story_id: "17.W4.4"
title: "Execução observável e preenchimento inline na Jornada"
epic: 17
wave: "W4"
effort: 6h
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@qa"
depends_on: ["17.W4.2", "17.W4.3"]
involves_ui: true
---

# STORY-17.W4.4 - Execução observável e preenchimento inline na Jornada

## Story

**Como** operador que prepara e executa uma skill
**Quero** acompanhar a execução sem ficar preso a um estado estático e
preencher os requisitos diretamente no mapa
**Para** saber se o trabalho está avançando, detectar uma conexão degradada e
resolver pendências sem perder o contexto da Jornada.

## Acceptance Criteria

1. Selects nativos do Briefing e dos controles de pesquisa mantêm o esquema
   escuro do produto quando expandidos; texto e opções permanecem legíveis.
2. Uma execução em `queued` ou `running` exibe indicador animado, estado do
   transporte, percentual quando há etapas, contagem de etapas, etapa atual e
   estimativa de conclusão. Sem etapas, a barra informa que o progresso ainda
   está sendo preparado, sem inventar um percentual.
3. Perda ou degradação do transporte fica explícita e orienta o operador de que
   o journal continua sendo acompanhado. Estados falhos e cancelados mantêm a
   mensagem e a ação de repetição já existentes.
4. Requisitos de campo (obrigatórios e recomendados), incluindo `Status Apify`,
   `Modo de pesquisa` e `Materiais de pesquisa`, abrem um editor inline dentro
   da Jornada. O editor usa os mesmos labels, validação e `updateBriefField` do
   Briefing, salva automaticamente e não altera a rota.
5. Requisitos de artefato continuam apontando para Artefatos; alternativas
   `anyOf` continuam agrupadas como uma escolha, sem alteração no snapshot
   público ou nos hashes autoritativos.
6. Testes de componente cobrem transporte/progresso/ETA, conexão degradada,
   abertura inline, atualização do store e ausência de navegação. Typecheck,
   lint e build do cliente passam.

## Tasks

- [x] Aplicar `color-scheme: dark` a selects e opções nativos.
- [x] Exibir transporte, loader, progresso, etapa atual e ETA na Jornada.
- [x] Exibir estado degradado sem mascarar o acompanhamento do journal.
- [x] Reutilizar `FieldControl` e `updateBriefField` para edição inline.
- [x] Drenar o autosave e reler o snapshot autoritativo após a edição.
- [x] Cobrir os fluxos com testes de componente e validar o build.
- [x] Registrar evidência do gate e o bloqueio de dados do projeto usado no
  piloto visual.

## File List

- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.test.tsx`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/04-briefing-dark-selects.jpg`
- `docs/stories/epic-17/STORY-17.W4.4-observable-execution-inline-briefing.md`
- `docs/stories/epic-17/evidence/STORY-17.W4.4.md`
- `docs/stories/epic-17/epic-17-state.json`

## Stop points

- Alterar snapshot público, hashes ou contrato do backend para resolver um
  problema de apresentação.
- Criar uma estimativa baseada em texto livre quando o journal não fornece
  etapas ou um início de tentativa.
- Redirecionar o operador para outra rota para editar um campo já conhecido no
  ProjectBrief v1.

## Gate atual

Implementação e testes focados estão verdes, mas a story permanece `InReview`:
a suíte completa passou e o projeto usado no piloto visual continua sem um
snapshot público válido. Não há autorização para declarar
`ReadyForHumanPilot` ou `Done` até o bloqueio de dados do piloto ser resolvido
e a sessão humana repetir a jornada.
