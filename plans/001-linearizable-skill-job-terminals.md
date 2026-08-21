# Plano 001: Tornar cancelamento e conclusao de jobs linearizaveis

> **Instrucoes ao executor**: siga cada etapa e rode cada verificacao. Se ocorrer uma STOP condition, pare e reporte; nao improvise. Ao concluir, atualize a linha 001 de `plans/README.md`, salvo se o revisor disser que ele mantem o indice.
>
> **Drift check (rode primeiro)**: `git diff --stat f5622a4..HEAD -- apps/academia-lendaria-ads-studio/server/jobs/store.ts apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts`
> Se algum arquivo mudou, compare os trechos abaixo com o codigo vivo. Divergencia semantica e STOP condition.

## Status

- **Prioridade**: P1
- **Esforco**: M
- **Risco**: HIGH
- **Depende de**: nenhum
- **Categoria**: bug
- **Planejado em**: commit `f5622a4`, 2026-07-12

## Por que isso importa

Hoje `worker.cancel()` apenas aborta o `AbortController` e retorna sucesso. Se um runner ignorar o signal e resolver, o worker chama `store.complete()` e pode transformar um job cancelado ou com lease perdido em `succeeded`, persistindo uma proposta que o operador rejeitou. A correcao precisa tornar a transicao terminal condicional ao owner e ao status vivos, tanto no store em memoria quanto no Supabase.

## Estado atual

- `server/jobs/skill-run-worker.ts:108-121`: aguarda `runner.run()` e conclui sem revalidar `signal.aborted`, lease ou status.
- `server/jobs/skill-run-worker.ts:162-167`: no cancelamento em voo, apenas chama `controller.abort()`.
- `server/jobs/store.ts:158-178`: `complete` e `fail` nao recebem owner e retornam `void`.
- `server/jobs/supabase-skill-job-store.ts:220-229`: le a linha e persiste a transicao sem CAS por `status`/`lease_owner`.
- O padrao de concorrencia a copiar esta em `server/jobs/supabase-skill-job-store.test.ts:6-19`: fake Supabase que avalia filtros contra o estado vivo.

Contrato alvo:

```ts
complete(jobId: string, owner: string, completion: SkillRunCompletion): Promise<SkillRunJobRecord | undefined>
fail(jobId: string, owner: string, error: SkillRunJobError): Promise<SkillRunJobRecord | undefined>
```

`undefined` significa que o executor perdeu o direito de fechar o job; nesse caso nenhum evento `done`/`failed` deve ser publicado.

## Comandos

| Objetivo | Comando | Esperado |
|---|---|---|
| Teste focado | `npm --prefix apps/academia-lendaria-ads-studio test -- server/jobs/skill-run-worker.test.ts server/jobs/supabase-skill-job-store.test.ts` | exit 0 |
| Typecheck | `npm --prefix apps/academia-lendaria-ads-studio run typecheck` | exit 0, sem erros |
| Lint | `npm --prefix apps/academia-lendaria-ads-studio run lint` | exit 0 |
| Suite | `npm --prefix apps/academia-lendaria-ads-studio test` | todos passam |

## Escopo

**Pode alterar somente**:

- `apps/academia-lendaria-ads-studio/server/jobs/store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/skill-run-worker.test.ts`
- `apps/academia-lendaria-ads-studio/server/jobs/supabase-skill-job-store.test.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts` somente para adaptar o fixture que chama `store.complete()` ao novo argumento `owner`; nao alterar comportamento da Creative Factory
- `plans/README.md` apenas para status

**Fora de escopo**: mudar payload HTTP/SSE, retry, schema SQL, formato de proposal, timeout do Codex ou publicacao de anuncios.

## Git

- Branch: `advisor/001-linearizable-skill-job-terminals`
- Commits convencionais; exemplo: `fix: guard skill job terminal transitions [Plan 001]`
- Nao fazer push nem abrir PR sem instrucao do operador.

## Etapas

### 1. Caracterizar a corrida

Adicione em `skill-run-worker.test.ts` um runner que recebe abort, ignora-o e resolve depois. Inicie o job, cancele em voo, libere o runner e prove: status final `cancelled`, proposal nula, nenhum evento `done`. Adicione caso de lease perdido em que outro owner reivindica a execucao antes da resolucao tardia.

**Verifique**: teste focado deve falhar pelo comportamento atual antes da implementacao e passar depois.

### 2. Tornar stores owner-aware

Altere a interface e ambos os stores. O in-memory so fecha quando `status === 'running'` e `leaseOwner === owner`. O Supabase deve manter a leitura necessaria para montar attempts, mas o `UPDATE` final deve incluir `.eq('status', 'running').eq('lease_owner', owner).select(...).maybeSingle()`. Retorne a linha vencedora ou `undefined`; nunca sobrescreva estado terminal nem lease de outro owner.

Atualize o fake Supabase e acrescente testes para: owner correto vence; owner errado perde; job cancelado nao volta a succeeded; duas finalizacoes concorrentes produzem um vencedor.

**Verifique**: `npm --prefix apps/academia-lendaria-ads-studio test -- server/jobs/supabase-skill-job-store.test.ts` -> todos passam.

### 3. Fazer cancelamento duravel antes de responder

No worker, quando houver controller em voo, persista `store.cancel(jobId, CANCEL_REASON)` antes de retornar, aborte o controller e publique um unico evento de cancelamento. Depois de `runner.run()` resolver, trate `controller.signal.aborted` como cancelamento e nao tente completar. Passe `ownerId` para `complete`/`fail` e so publique evento terminal se o store retornar a transicao vencedora.

Evite eventos terminais duplicados entre `cancel()` e o bloco `catch`; os testes devem contar eventos, nao apenas procurar pelo menos um.

**Verifique**: teste focado -> todos passam, incluindo os novos casos.

### 4. Fechar regressao geral

Atualize os poucos call sites de teste para o novo contrato owner-aware sem criar overload permissivo. Rode typecheck, lint e suite completa.

**Verifique**: os quatro comandos da tabela saem com codigo 0.

## Plano de testes

- Runner cooperativo existente continua cancelando.
- Runner que ignora abort nunca conclui como sucesso.
- Cancelamento em voo esta persistido antes de `cancel()` retornar.
- Owner incorreto e lease perdido nao conseguem `complete` nem `fail`.
- Concorrencia terminal tem exatamente um vencedor.
- Retry e recovery existentes continuam passando.

## Criterios de pronto

- [ ] `complete` e `fail` exigem owner e retornam vencedor/`undefined`.
- [ ] Supabase usa CAS por `running + lease_owner`.
- [ ] Job cancelado nunca recebe proposal tardia nem evento `done`.
- [ ] Testes focados, typecheck, lint e suite completa passam.
- [ ] `git diff --check` passa e nenhum arquivo fora do escopo foi alterado.
- [ ] Linha 001 do indice atualizada.

## STOP conditions

- A migracao SQL vigente nao possui `lease_owner` ou `status` compativeis com o CAS descrito.
- O fix exigir mudar schema SQL ou protocolo publico HTTP/SSE.
- O runner possuir side effect externo nao idempotente apos perder o lease; isso exige desenho de idempotencia separado.
- Qualquer verificacao falhar duas vezes apos uma correcao razoavel.

## Manutencao

Todo novo estado terminal deve preservar o mesmo CAS. Na revisao, procure especialmente por publicacao de eventos sem confirmacao do store e por overloads que permitam concluir sem owner.
