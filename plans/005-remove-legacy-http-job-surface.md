# Plano 005: Retirar tRPC e jobs SSE legados da superficie HTTP

> **Instrucoes ao executor**: remova apenas a exposicao HTTP nao utilizada; preserve os modulos internos ate uma decisao de delecao separada. Atualize a linha 005 ao concluir.
>
> **Drift check**: `git diff --stat f5622a4..HEAD -- apps/academia-lendaria-ads-studio/server/app.ts apps/academia-lendaria-ads-studio/server/start.ts apps/academia-lendaria-ads-studio/server/__tests__/orchestration.test.ts`

## Status

- **Prioridade**: P1
- **Esforco**: M
- **Risco**: MED
- **Depende de**: `plans/001-linearizable-skill-job-terminals.md`
- **Categoria**: security/tech-debt
- **Planejado em**: commit `f5622a4`, 2026-07-12

## Por que isso importa

O BFF monta `/trpc` com `publicProcedure` e `/jobs/:jobId/stream` sem o boundary loopback/token aplicado em `/api/local/*`. A busca no frontend e E2E nao encontrou consumidores dessas rotas; elas pertencem ao esqueleto antigo de AdsJob, enquanto a aplicacao real usa `/api/local/skill-runs/*`. Retirar a exposicao reduz o ataque sem inventar um segundo sistema de autenticacao.

## Estado atual

- `server/app.ts:27-29` importa plugin/router/context tRPC.
- `server/app.ts:337-345` registra `/trpc` sem guard.
- `server/app.ts:1086-1105` publica snapshot SSE de AdsJob sem guard.
- `server/start.ts:20` anuncia o endpoint tRPC.
- `server/trpc/context.ts:38-47` deriva apenas headers fornecidos pelo caller.
- `server/__tests__/orchestration.test.ts` exercita `appRouter.createCaller()` diretamente; isso pode continuar como caracterizacao interna.

## Comandos

| Objetivo | Comando | Esperado |
|---|---|---|
| Teste | `npm --prefix apps/academia-lendaria-ads-studio test -- server/__tests__/orchestration.test.ts` | exit 0 |
| Typecheck | `npm --prefix apps/academia-lendaria-ads-studio run typecheck` | exit 0 |
| Lint | `npm --prefix apps/academia-lendaria-ads-studio run lint` | exit 0 |
| Suite | `npm --prefix apps/academia-lendaria-ads-studio test` | todos passam |

## Escopo

**Pode alterar**:

- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/start.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/orchestration.test.ts`
- opcionalmente criar `apps/academia-lendaria-ads-studio/server/__tests__/legacy-http-surface.test.ts`
- `plans/README.md` para status

**Fora de escopo**: apagar `server/trpc/`, `server/orchestration/`, `server/worker/` ou AdsJob types; mudar `/api/local/*`; adicionar login cloud; alterar Supabase; atualizar docs ONLINE/local-first (achado separado).

## Git

- Branch: `advisor/005-remove-legacy-http-job-surface`
- Commit: `fix: remove legacy public job endpoints [Plan 005]`
- Sem push/PR automatico.

## Etapas

### 1. Provar ausencia de consumidores

Rode:

```bash
rg -n "(/trpc|/jobs/|jobs\.(enqueue|get|retryItem)|campaign\.advanceToStep)" apps/academia-lendaria-ads-studio/src apps/academia-lendaria-ads-studio/e2e
```

Esperado: zero consumidores de runtime. Referencias em testes internos do servidor nao contam. Se houver consumidor real, pare.

### 2. Caracterizar 404 e preservar contrato local

Adicione teste Fastify com `buildApp()` provando que um request em `/trpc/jobs.get` e `/jobs/nonexistent/stream` responde 404, enquanto `/health` e uma rota `/api/local/*` representativa continuam com seus contratos atuais.

**Verifique**: no codigo anterior, pelo menos a rota tRPC nao retorna 404; depois da remocao, ambas retornam.

### 3. Desmontar a superficie

Remova do composition root o plugin, router, context, registro `/trpc`, rota SSE AdsJob e timer associado. Remova o log tRPC de `start.ts` e atualize o comentario de endpoints no topo de `app.ts`. Elimine apenas imports/locals que ficarem mortos; mantenha campos de `BuildAppOptions` usados por testes internos se remove-los exigir churn fora do escopo.

Nao substitua por redirect, 410, auth opcional ou feature flag: a superficie deve simplesmente nao existir.

**Verifique**: `rg -n "fastifyTRPCPlugin|prefix: '/trpc'|app\.get\('/jobs/|tRPC endpoint" apps/academia-lendaria-ads-studio/server/app.ts apps/academia-lendaria-ads-studio/server/start.ts` retorna zero.

### 4. Fechar gates

Rode teste focado, typecheck, lint e suite completa. Confirme que os testes internos de Gate#1 continuam verdes.

## Plano de testes

- `/trpc/*` responde 404.
- `/jobs/:id/stream` responde 404.
- `/health` continua 200.
- `/api/local/skill-runs/*` nao muda.
- `appRouter.createCaller()` interno continua caracterizado, sem exposicao HTTP.

## Criterios de pronto

- [ ] Nenhuma rota tRPC ou AdsJob SSE e montada.
- [ ] Nenhum consumidor real foi quebrado.
- [ ] Testes, typecheck e lint passam.
- [ ] Modulos legados internos nao foram apagados nesta mudanca.
- [ ] Linha 005 atualizada.

## STOP conditions

- Encontrar consumidor no frontend, CLI ou E2E fora dos testes internos.
- Algum cliente externo documentado depender dessas rotas.
- A remocao exigir mudar `/api/local/skill-runs/*`.
- O composition root tiver mudado desde `f5622a4` de forma equivalente.

## Manutencao

Uma delecao completa dos modulos AdsJob pode ser planejada depois de uma janela sem consumidores. Nao reintroduzir endpoint sem identidade autoritativa, tenant authorization e threat model explicito.

