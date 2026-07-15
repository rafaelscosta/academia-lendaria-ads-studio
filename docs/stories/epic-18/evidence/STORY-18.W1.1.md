# Evidência — Story 18.W1.1

## Escopo e proveniência

- Story: `18.W1.1 — Hidratação por projeções e consultas agregadas`
- Branch isolada: `wave/18-w1/story-18.W1.1`
- Baseline: `4b9192c3fc5ab5bb447044ce21b7f85b72abaf9e`
- PR coverage: nenhuma PR concorrente; a PR #6 já estava absorvida no baseline local do Gate 0.
- Nenhum dado de cliente, secret, URL privada ou payload real foi usado nesta evidência.
- Status: remediação do QG Round 1 concluída; QG Round 2 independente ainda pendente.

## Benchmark executável e sanitizado

Comando:

```bash
cd apps/academia-lendaria-ads-studio
npm run benchmark:workspace-hydration
```

O benchmark chama o repository real contra um cliente Supabase controlado e escalável. A fixture sintética usa, por projeto, 512 bytes no briefing, 4 KiB em `artifact.content` e 8 KiB em `skillRun.proposal`. Bytes são medidos por `Buffer.byteLength(JSON.stringify(value), 'utf8')`; duração é medida por `performance.now()`.

| Projetos | Requests antes (`1+5N`) | Requests overview | Bytes antes | Bytes overview | Duração antes | Duração overview | Detalhe sob demanda |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 6 | 6 | 14.417 | 2.090 | 0,562 ms | 0,203 ms | 2 req / 13.070 bytes / 0,069 ms |
| 10 | 51 | 6 | 143.309 | 20.039 | 8,325 ms | 0,218 ms | 2 req / 13.070 bytes / 0,021 ms |
| 50 | 251 | 6 | 716.269 | 99.919 | 1,952 ms | 0,505 ms | 2 req / 13.070 bytes / 0,026 ms |
| 250 | 1.251 | 6 | 3.581.522 | 499.772 | 19,876 ms | 2,633 ms | 2 req / 13.070 bytes / 0,097 ms |

As durações são medidas locais de uma fixture controlada, não estimativas nem latência de produção. Elas podem variar de forma não monotônica pelo scheduler; a prova de escala é o número de requests e os bytes serializados. O overview permanece em seis consultas lógicas, enquanto o detalhe adiciona duas somente para o projeto aberto.

## Contratos verificados

1. `ProjectRepository.listProjectSummaries()` explicita a projeção de lista.
2. `ProjectRepository.getWorkspaceOverview()` executa seis consultas lógicas por workspace, todas filtradas por `workspace_id` e protegidas pela RLS.
3. Cada projeção pagina por keyset usando `id` único e imutável, em lotes de 1.000, sem elevar o limite global do Data API.
4. O teste com 1.005 linhas em cada uma das seis entidades recupera 1.005 IDs distintos por entidade em duas páginas, sem perda ou duplicação.
5. `ProjectArtifactOverview` e `SkillRunOverview` excluem `content` e `proposal` também no tipo; `getProjectDetail()` carrega esses campos por `workspace_id + project_id`.
6. `loadProjectDetail()` substitui a fatia do projeto no Zustand a partir da resposta autoritativa, removendo registros ausentes.
7. Toda mutation persistida de projeto, briefing, artefato, skill run, plano de campanha ou painel semanal incrementa a geração do detalhe afetado.
8. Testes executam `request detail → persist artifact/run → stale response` e provam que a resposta obsoleta não sobrescreve o estado novo.
9. Falha não-rede no detalhe preserva o overview; indisponibilidade de rede mantém a semântica offline.

## Smoke controlado do repository

Comando:

```bash
cd apps/academia-lendaria-ads-studio
npm run test:integration:workspace-hydration
```

Resultado: PASS. O teste executa `createSupabaseProjectRepository()` contra um cliente controlado e registra:

- overview: seis execuções, uma por entidade;
- overview de artefatos sem a coluna/campo exato `content`;
- overview de skill runs sem a coluna/campo exato `proposal`;
- detalhe: exatamente duas execuções (`project_artifacts` e `skill_runs`);
- detalhe com 4 KiB de conteúdo e proposal materializada.

Esse smoke prova o caminho do repository e o shape das consultas. Ele não substitui uma sessão autenticada real nem é apresentado como teste live de RLS.

## Supabase, índices e segurança

A migration `20260715033022_workspace_hydration_indexes.sql` cria oito índices B-tree aditivos:

- seis índices `(workspace_id, id)` para as projeções agregadas;
- dois índices `(workspace_id, project_id, id)` para o detalhe pesado.

O arquivo pgTAP `workspace_hydration_indexes.sql` verifica as oito definições, confirma RLS habilitada nas seis tabelas e preservação dos grants de leitura de `authenticated`. Nenhuma policy, grant, função, tabela ou limite do Data API foi alterado.

Gates:

```text
npm run test:db  -> PASS, Files=7, Tests=77
npm run lint:db  -> PASS, No schema errors found
```

`EXPLAIN (COSTS OFF)` no Postgres local confirmou `Index Only Scan` pelos oito índices para os predicados keyset. Como a tabela local de briefings estava vazia, o planner preferiu inicialmente o PK via bitmap; com bitmap desabilitado para demonstrar elegibilidade, selecionou `project_brief_revisions_workspace_id_keyset_idx`. Isso é prova de elegibilidade, não uma afirmação de que o planner sempre escolherá o mesmo plano em produção.

## Renderer Chromium

Comando sanitizado da repetição serial pós-fix:

```bash
for run in $(seq 1 20); do
  npx vitest run server/carousel-production/renderer.test.ts --pool=forks --maxWorkers=1
done
```

Diagnóstico:

- o smoke real do renderer tinha envelope externo de 20 s;
- `request.timeoutMs` limitava etapas posteriores, mas não era propagado a `chromium.launch()`;
- 10/10 repetições seriais pré-fix passaram, porém variaram entre 0,865 s e 10,27 s, confirmando inicialização de alta variância perto do envelope da suíte;
- a correção passa `request.timeoutMs` ao launch e ajusta o envelope do smoke real para comportar a infraestrutura sem alterar a semântica de renderização;
- 20/20 repetições seriais pós-fix passaram, cada uma com 13 testes verdes e 2 skipped;
- duas suítes completas pós-fix passaram com 607 testes verdes, 5 skipped e zero falhas.

## Testes e gates locais

| Gate | Resultado |
|---|---|
| Baseline focado pré-mudança | PASS — 47/47 |
| Freeze red inicial | EXPECTED FAIL — 6 contratos falharam antes da implementação |
| Regressões do QG Round 1 | PASS — paginação >1.000 e mutation race cobertas |
| Benchmark executável | PASS — tamanhos 1, 10, 50 e 250 |
| Smoke controlado do repository | PASS — 6 leves + 2 pesadas |
| TypeScript | PASS — `npm run typecheck` |
| ESLint | PASS — `npm run lint` |
| Build frontend | PASS — `npm run build` |
| Build server | PASS — `npm run build:server` |
| Suíte completa pós-fix #1 | PASS — 607 passed, 5 skipped, 0 failed |
| Suíte completa pós-fix #2 | PASS — 607 passed, 5 skipped, 0 failed |
| Renderer serial pós-fix | PASS — 20/20 rodadas |
| pgTAP | PASS — 77/77 |
| Supabase DB lint | PASS — sem erros |
| Catálogo de skills | PASS — 31 skills, 41 edges, 31 full-parity |
| CodeRabbit pós-remediação | BLOCKED EXTERNO — rate limit temporário; nenhuma aprovação inferida |

## Smoke de interface — demonstração local

Este smoke é uma demonstração visual do fluxo e não uma prova do repository autenticado/RLS:

- lista: `/projects` exibiu `Seus projetos` e o projeto demo;
- overview: `/projects/demo-project-academia-lendaria/overview` exibiu `Projeto ativo` e a próxima ação;
- detalhe: `/projects/demo-project-academia-lendaria/artifacts` exibiu `Artefatos do projeto` e `Offerbook`;
- ambiente: Vite demo com valores sintéticos para a configuração pública do Supabase;
- três chamadas auxiliares retornaram 401 porque não havia sessão/backend autenticado nesse smoke. Por isso a prova funcional do repository está separada no smoke controlado acima.

## Conformidade de escopo

- Implementação restrita à allow-list expandida da story, incluindo migration, pgTAP, benchmark e smoke controlado.
- `campaigns.router.ts` permaneceu inalterado porque as projeções pertencem ao repository cliente RLS-aware.
- Houve apenas migration aditiva de índices; nenhum contrato de tabela, policy, grant ou função mudou.
- `epic-18-state.json` permanece sob autoridade do fan-in da wave.
- A story permanece `InReview`; o QG Round 2 pertence a `@architect`.
- Não houve push, PR, merge ou deploy (`deploy_type: none`).
