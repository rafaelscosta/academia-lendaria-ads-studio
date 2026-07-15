# Evidência — Story 18.W1.1

## Escopo e proveniência

- Story: `18.W1.1 — Hidratação por projeções e consultas agregadas`
- Branch isolada: `wave/18-w1/story-18.W1.1`
- Baseline: `4b9192c3fc5ab5bb447044ce21b7f85b72abaf9e`
- PR coverage: nenhuma PR concorrente; a PR #6 já estava absorvida no baseline local do Gate 0.
- Nenhum dado de cliente, secret, URL privada ou payload real foi usado nesta evidência.

## Benchmark sanitizado

A comparação usa uma fixture sintética escalável. Cada projeto contém 512 bytes de briefing, 4 KiB de conteúdo de artefato e 8 KiB de proposal. O orçamento de latência usa 4 ms por request e limite sintético de seis requests concorrentes; portanto é um indicador reproduzível de pressão de transporte, não uma medição de produção.

| Projetos | Queries antes (`1+5N`) | Queries depois | Bytes antes | Bytes overview depois | Orçamento de latência antes | Depois |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 6 | 6 | 13.283 | 949 | 8 ms | 4 ms |
| 10 | 51 | 6 | 131.948 | 8.608 | 40 ms | 4 ms |
| 50 | 251 | 6 | 659.788 | 43.088 | 172 ms | 4 ms |

Conclusão: o número de consultas deixa de crescer com `N`; o overview não transfere conteúdo de artefato nem proposal. A projeção de detalhe adiciona duas consultas somente para o projeto aberto.

## Contratos verificados

1. `ProjectRepository.listProjectSummaries()` explicita a projeção de lista.
2. `ProjectRepository.getWorkspaceOverview()` executa seis consultas por workspace, todas filtradas por `workspace_id` e protegidas pela RLS.
3. `ProjectRepository.getProjectDetail()` carrega `content` e `proposal` sob demanda, filtrando `workspace_id + project_id`.
4. `loadProjectDetail()` substitui a fatia do projeto no Zustand a partir da resposta autoritativa, removendo registros ausentes.
5. Uma geração por projeto impede resposta antiga de sobrescrever detalhe mais novo.
6. Falha não-rede no detalhe preserva o overview; indisponibilidade de rede mantém a semântica offline.

## Testes e gates locais

| Gate | Resultado |
|---|---|
| Baseline focado pré-mudança | PASS — 47/47 |
| Freeze red | EXPECTED FAIL — 6 novos contratos falharam antes da implementação |
| Testes focados finais | PASS — 54/54 |
| TypeScript | PASS — `npm run typecheck` |
| ESLint | PASS — `npm run lint` |
| Build frontend | PASS — `npm run build` |
| Build server | PASS — `npm run build:server` |
| Suíte completa final | PASS — 602 passed, 5 skipped |
| Reexecução do renderer isolado | PASS — 13 passed, 2 skipped |
| Browser smoke | PASS — lista, overview e detalhe visíveis; zero page errors |
| CodeRabbit round 1 | 3 `potential_issue`, todos remediados |
| CodeRabbit round 2 | PASS — sem findings |

A primeira execução completa registrou um timeout no renderer Chromium; o teste passou isoladamente e a execução completa final passou sem falhas.

## Smoke de interface

- Lista: `/projects` exibiu `Seus projetos` e o projeto demo.
- Overview: `/projects/demo-project-academia-lendaria/overview` exibiu `Projeto ativo` e a próxima ação.
- Detalhe: `/projects/demo-project-academia-lendaria/artifacts` exibiu `Artefatos do projeto` e `Offerbook`.
- Ambiente: Vite demo com valores sintéticos para a configuração pública do Supabase.
- Observação: três chamadas auxiliares ao backend local retornaram 401 porque o backend autenticado não fazia parte do smoke; nenhuma delas gerou page error ou impediu a jornada demo.

## Conformidade de escopo

- Implementação restrita à allow-list da story.
- `campaigns.router.ts` permaneceu inalterado porque as projeções pertencem ao repository cliente RLS-aware; não foi necessária expansão de escopo.
- Nenhum schema/migration foi criado.
- `epic-18-state.json` permanece sob autoridade do fan-in da wave.
- Não houve push, PR, merge ou deploy (`deploy_type: none`).
