---
status: Draft
story_id: "18.W1.1"
title: "Hidratação por projeções e consultas agregadas"
epic: 18
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@architect"
depends_on: ["GATE-0"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "apps/academia-lendaria-ads-studio/server/trpc/routers/campaigns.router.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "docs/stories/epic-18/**"
---

# STORY-18.W1.1 - Hidratação por projeções e consultas agregadas

## Objetivo

Eliminar o fan-out de hidratação e evitar transferir conteúdo pesado quando a tela precisa apenas de resumo.

## Acceptance Criteria

1. Baseline mede quantidade de queries, bytes e latência por tamanho de workspace antes da mudança.
2. Repository oferece projeções explícitas para lista, overview e detalhe.
3. Hidratação não cresce como 1+5N para N projetos.
4. Conteúdo de artefato e proposal só é carregado sob demanda.
5. Cache não se torna fonte autoritativa e invalidação é coberta por teste.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx`
- `apps/academia-lendaria-ads-studio/server/trpc/routers/campaigns.router.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `docs/stories/epic-18/**`

## Validação

- Benchmark antes/depois com fixture escalável.
- Unitários de projeção e invalidação.
- Browser smoke de lista/overview/detalhe.

## Stop Conditions

- Otimização remover dado necessário da tela.
- Cache passar a aceitar write sem persistência autoritativa.

