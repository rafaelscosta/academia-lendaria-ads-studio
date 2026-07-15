---
status: Ready
story_id: "18.W1.1"
title: "Hidratação por projeções e consultas agregadas"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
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
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["GATE-0"]
consumes_artifacts_of: []
entity_input:
  entity_type: "WorkspaceHydration"
  description: "Snapshot do workspace carregado por fan-out 1+5N e payloads sem projeção."
  status_expected: "fan-out-baseline"
entity_output:
  entity_type: "WorkspaceHydration"
  description: "Lista, overview e detalhe hidratados por projeções agregadas e conteúdo pesado sob demanda."
  status_expected: "projection-based"
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.test.tsx"
  - "apps/academia-lendaria-ads-studio/server/trpc/routers/campaigns.router.ts"
  - "docs/stories/epic-18/STORY-18.W1.1-workspace-hydration-projections.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.1.md"
affected_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.test.tsx"
  - "apps/academia-lendaria-ads-studio/server/trpc/routers/campaigns.router.ts"
  - "docs/stories/epic-18/STORY-18.W1.1-workspace-hydration-projections.md"
  - "docs/stories/epic-18/evidence/STORY-18.W1.1.md"
---

# STORY-18.W1.1 - Hidratação por projeções e consultas agregadas

## Story

**Como** operador de um workspace com vários projetos
**Quero** hidratar listas e resumos por projeções agregadas
**Para** abrir o Studio sem fan-out por projeto nem transferência de conteúdo pesado desnecessário.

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
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.test.tsx`
- `apps/academia-lendaria-ads-studio/server/trpc/routers/campaigns.router.ts`
- `docs/stories/epic-18/STORY-18.W1.1-workspace-hydration-projections.md`
- `docs/stories/epic-18/evidence/STORY-18.W1.1.md`

## Dev Notes

- Baseline integrado: `dceb9cba14720b95fa0fe4d45ce144a90678aaa8`. A story não deve buscar commits de `GATE-0`; esse gate já compõe a branch de origem.
- O fan-out atual está concentrado em `loadWorkspaceSnapshot()` de `use-project-workspace.ts`: lista projetos e depois executa cinco consultas por projeto. A correção deve preservar o repository/Supabase como fonte autoritativa e o Zustand apenas como cache.
- As projeções precisam separar lista, overview e detalhe. Payloads de artefato e proposal não pertencem às projeções leves e só podem ser carregados sob demanda.
- Instrumente a fixture escalável com contagem de requests/queries, bytes serializados e latência. Registre somente números e identificadores sintéticos no arquivo de evidência da story.
- O escopo documental é exclusivo desta story e de sua evidência. Atualização consolidada do estado do epic pertence ao fan-in da wave.
- `deploy_type: none`: não há publicação externa. Ainda assim, valide obrigatoriamente no app local com smoke de lista, overview e detalhe.

## Executor Assignment

```yaml
executor: "@dev"
quality_gate: "@architect"
quality_gate_tools: ["tests", "browser-smoke", "benchmark"]
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
```

## Validação

- Benchmark antes/depois com fixture escalável.
- Unitários de projeção e invalidação.
- Browser smoke de lista/overview/detalhe.

## Stop Conditions

- Otimização remover dado necessário da tela.
- Cache passar a aceitar write sem persistência autoritativa.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
