---
status: Done
story_id: "18.W1.1"
title: "Hidratação por projeções e consultas agregadas"
epic: 18
wave: "W1"
parent_epic: "docs/stories/epic-18/EPIC-18-RUNTIME-TRUST-SCALE.md"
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
  - "apps/academia-lendaria-ads-studio/server/carousel-production/renderer.ts"
  - "apps/academia-lendaria-ads-studio/server/carousel-production/renderer.test.ts"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/20260715033022_workspace_hydration_indexes.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/workspace_hydration_indexes.sql"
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
  - "apps/academia-lendaria-ads-studio/server/carousel-production/renderer.ts"
  - "apps/academia-lendaria-ads-studio/server/carousel-production/renderer.test.ts"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts"
  - "apps/academia-lendaria-ads-studio/supabase/migrations/20260715033022_workspace_hydration_indexes.sql"
  - "apps/academia-lendaria-ads-studio/supabase/tests/workspace_hydration_indexes.sql"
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

- [x] Medir baseline e confirmar cobertura de PR.
- [x] Congelar configuração, fixtures e testes.
- [x] Implementar dentro da File List aprovada.
- [x] Comparar antes/depois e registrar evidência sanitizada.
- [x] Atualizar checkboxes, File List real e epic state.
- [x] Remediar paginação completa, invalidação pós-mutation e índices compostos do QG Round 1.
- [x] Substituir estimativa sintética por benchmark executável e smoke controlado do repository.
- [x] Reproduzir o timeout do renderer sob repetição serial e suíte completa.
- [x] Atualizar evidência e devolver a story, ainda em `InReview`, ao QG Round 2 independente.
- [x] Separar projeções lógicas de requests físicos e executar o benchmark dedicado com 1.005 projetos.
- [x] Tornar `lint:db` estrito para `public,private` e falhar em erros.
- [x] Registrar o `EXPLAIN` real sem universalizar a escolha do planner.
- [x] Manter a story em `InReview` e devolver a evidência corrigida ao QG Round 3 independente.

## File List

- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.test.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx` — MODIFY
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.test.tsx` — MODIFY
- `apps/academia-lendaria-ads-studio/server/carousel-production/renderer.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/server/carousel-production/renderer.test.ts` — MODIFY
- `apps/academia-lendaria-ads-studio/package.json` — MODIFY
- `apps/academia-lendaria-ads-studio/scripts/workspace-hydration-benchmark.ts` — ADD
- `apps/academia-lendaria-ads-studio/src/lib/workspace-hydration-benchmark.test.ts` — ADD
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.integration.test.ts` — ADD
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715033022_workspace_hydration_indexes.sql` — ADD
- `apps/academia-lendaria-ads-studio/supabase/tests/workspace_hydration_indexes.sql` — ADD
- `docs/stories/epic-18/STORY-18.W1.1-workspace-hydration-projections.md` — MODIFY
- `docs/stories/epic-18/evidence/STORY-18.W1.1.md` — ADD

## Dev Notes

- Baseline integrado: `4b9192c3fc5ab5bb447044ce21b7f85b72abaf9e`. A story não deve buscar commits de `GATE-0`; esse gate já compõe a branch de origem.
- O fan-out atual está concentrado em `loadWorkspaceSnapshot()` de `use-project-workspace.ts`: lista projetos e depois executa cinco consultas por projeto. A correção deve preservar o repository/Supabase como fonte autoritativa e o Zustand apenas como cache.
- As projeções precisam separar lista, overview e detalhe. Payloads de artefato e proposal não pertencem às projeções leves e só podem ser carregados sob demanda.
- Instrumente a fixture escalável com contagem de requests/queries, bytes serializados e latência. Registre somente números e identificadores sintéticos no arquivo de evidência da story.
- O escopo documental é exclusivo desta story e de sua evidência. Atualização consolidada do estado do epic pertence ao fan-in da wave.
- `deploy_type: none`: não há publicação externa. Ainda assim, valide obrigatoriamente no app local com smoke de lista, overview e detalhe.
- Expansão QG Round 1 para `renderer.ts`/teste é estritamente corretiva: o smoke Chromium real revelou que `chromium.launch()` não herdava o orçamento do caller; nenhuma semântica de renderização foi alterada.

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

## Dev Agent Record

### Agent Model

- Executor: `@dev` (Codex)
- Modo: `sinkra-wave-execute` → `sinkra-full-cycle`, worktree externo
- Branch: `wave/18-w1/story-18.W1.1`
- Started at: `2026-07-15T02:52:25Z`
- Initial handoff at: `2026-07-15T03:16:00Z`
- QG Round 1 remediation completed at: `2026-07-15T04:08:00Z`
- QG Round 2 evidence remediation completed at: `2026-07-15T04:25:00Z`

### Debug Log

- Cobertura live de PR verificada: a PR #6 já compõe o baseline local; nenhuma PR concorrente cobre `18.W1.1`.
- Baseline focado antes da mudança: 47/47 testes verdes.
- Contrato red congelado no commit `e0bebd8`: seis falhas esperadas provaram ausência das projeções e o fan-out `1+5N`.
- Code intelligence e checklists Sinkra específicos não existem neste repositório; fallback graceful registrado.
- Na implementação inicial, CodeRabbit round 1 encontrou três `potential_issue` de cache/concorrência, corrigidos em `0355d63` e `a254bcb`; o round 2 inicial concluiu sem findings.
- O QG Round 1 independente devolveu seis findings bloqueantes. A remediação congelou regressões em `a3ab026` e implementou paginação keyset completa, invalidação pós-mutation, benchmark/smoke executáveis, índices Supabase e estabilização do renderer.
- As seis projeções recuperam 1.005 linhas distintas em duas páginas cada, com cursor único/imutável em `id`; a ordem de apresentação é aplicada após a leitura completa.
- Toda mutation persistida de projeto, briefing, artefato, skill run, plano ou painel incrementa a geração do detalhe. Testes cobrem `request detail → persist artifact/run → stale response` sem sobrescrita.
- O timeout do renderer foi reproduzido como alta variância na inicialização real do Chromium: 10/10 rodadas pré-fix passaram entre 0,865 s e 10,27 s, mas `chromium.launch()` não recebia o orçamento do caller. Após propagar o timeout e ajustar o envelope do smoke, 20/20 rodadas seriais passaram.
- Duas execuções completas pós-fix passaram com 607 testes verdes, 5 skipped e zero falhas.
- O smoke de interface é apenas uma demonstração visual local. A prova do repository é um smoke controlado separado, que executa seis consultas leves no overview e duas consultas pesadas no detalhe.
- Após o cooldown do rate limit, a revisão CodeRabbit pós-remediação concluiu sem findings. Esse resultado é revisão estática do executor, não aprovação do QG Round 2, que permanece sob autoridade independente de `@architect`.
- O QG Round 2 fechou os findings de runtime e devolveu três correções de evidência: contabilização física acima de 1.000 linhas, lint de banco com exit code estrito e relato fiel do `EXPLAIN`.
- No cenário de 1.005 projetos, o legado executa 5.026 consultas lógicas em 5.027 requests físicos; o overview novo mantém seis projeções lógicas, materializadas em 12 requests físicos de duas páginas cada.
- O `EXPLAIN` sem flags de coerção escolheu um índice no painel semanal e `Seq Scan + Sort` nas outras sete consultas sobre tabelas locais com 0–7 linhas. Os oito índices são compatíveis com os predicados keyset, mas a escolha permanece do planner por custo.
- A revisão CodeRabbit do diff de evidência QG2 → QG3 concluiu sem findings; isso não substitui o verdict independente do `@architect`.

### Completion Notes

- A abertura do workspace passou de `1+5N` para seis consultas lógicas agregadas, constantes em relação ao número de projetos; cada consulta pagina por keyset sob o limite de 1.000 linhas do Data API.
- `ProjectArtifact.content` e `SkillRun.proposal` foram retirados do overview e são carregados somente por `getProjectDetail()`.
- O detalhe sempre reconsulta o repository; entradas removidas são despejadas do cache, mutations persistidas invalidam a geração e respostas concorrentes antigas são descartadas por projeto.
- Falha localizada de detalhe não derruba o overview já hidratado; indisponibilidade de rede preserva a transição global para offline.
- Não houve alteração de tabela, policy, grant ou função. Uma migration aditiva criou oito índices B-tree alinhados às projeções keyset; OCC de entidades continua N/A. A transição comprovada é `WorkspaceHydration: fan-out-baseline → projection-based`.
- `epic-18-state.json` não foi alterado neste worktree: a própria story atribui o estado consolidado ao fan-in da wave.

### Commits

- `e0bebd8` — congela o contrato de testes.
- `4a73829` — implementa projeções agregadas e detalhe sob demanda.
- `0355d63` — remove entradas obsoletas do cache de detalhe.
- `a254bcb` — protege ordering concorrente e erro localizado.
- `a3ab026` — congela as regressões do QG Round 1.
- `73309c7` — completa projeções paginadas e invalidação pós-mutation.
- `e1596d2` — adiciona benchmark e smoke controlado executáveis.
- `bbf17db` — limita a inicialização do Chromium e estabiliza o smoke.
- `583b348` — substitui paginação por offset por keyset e alinha os índices.
- `dce362c` — mede também a contagem real de chamadas do detalhe no benchmark.
- `8e90f44` — congela a contabilização física acima do limite de 1.000 linhas.
- `5f1d0c5` — inclui 1.005 no benchmark, separa consultas/requests e endurece `lint:db`.

## QA Results

### Round 1 — FAIL (score 5,4)

O `@architect` bloqueou a story por seis findings: paginação completa acima de 1.000 linhas; invalidação de detalhe em toda mutation persistida; benchmark executável; smoke controlado que atravesse o repository; índices compostos com prova Supabase/RLS; e diagnóstico reproduzível do timeout do renderer. A remediação permanece sob `@dev`; o verdict não foi autoaprovado.

### Round 2 — FAIL (score 8,6)

O `@architect` confirmou os findings de runtime como fechados e devolveu três findings de evidência/gate: requests físicos acima de 1.000 não contabilizados, `lint:db` sem exit code estrito e afirmação universal indevida sobre `Index Only Scan`.

### Round 3 — PASS (score 9,7/10)

O `@architect` fechou os três findings do Round 2 e aprovou AC1-AC5. O
benchmark padrão e 1.005, o lint de banco estrito, o relato de `EXPLAIN`, 53/53
testes focados, 607 testes da suíte e 77/77 pgTAP passaram. Não restou finding
bloqueante; a story foi encerrada como `Done`.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-14 | @po | Contrato enriquecido e validado para execução na APP-18 W1. |
| 2026-07-15 | @dev | Congelou o contrato de escala, implementou projeções agregadas e detalhe sob demanda. |
| 2026-07-15 | @dev | Endureceu invalidação/concorrência após self-review e moveu a story para InReview. |
| 2026-07-15 | @architect | QG Round 1 FAIL 5,4 — seis findings bloqueantes devolvidos para remediação. |
| 2026-07-15 | @dev | Remediou os seis findings, manteve `InReview` e devolveu o pacote ao QG Round 2 independente. |
| 2026-07-15 | @architect | QG Round 2 FAIL 8,6 — runtime fechado; três correções de evidência/gate devolvidas. |
| 2026-07-15 | @dev | Corrigiu contagem física, lint estrito e relato do planner; devolveu ao QG Round 3. |
| 2026-07-15 | @architect | QG Round 3 PASS 9,7/10 — AC1-AC5 aprovados, zero findings bloqueantes e story encerrada como Done. |
