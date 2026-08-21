# Plano 003: Vincular o manifesto criativo ao projeto autoritativo

> **Instrucoes ao executor**: execute somente depois do plano 002. Pare se o contrato de promocao tiver divergido do descrito. Atualize a linha 003 ao concluir.
>
> **Drift check**: `git diff --stat 0d03692..HEAD -- apps/academia-lendaria-ads-studio/server/app.ts apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts`

## Status

- **Prioridade**: P1
- **Esforco**: S
- **Risco**: LOW
- **Depende de**: `plans/002-atomic-creative-promotion-bundle.md`
- **Categoria**: bug/security
- **Planejado em**: commit `0d03692`, 2026-07-13
- **Reconciliacao**: o Plano 002 substituiu as escritas sequenciais por `materializeArtifactBundle`, mas nao adicionou autoridade de projeto. A verificacao deste plano deve ocorrer logo apos `readCreativeFactoryManifest()` e antes de selecionar assets ou montar/chamar o bundle.

## Por que isso importa

A rota confirma `job.projectId === body.projectId`, mas o servico de promocao reemite `manifest.projectId` sem comparacao. Um manifesto mal vinculado pode ser materializado no slug de outro projeto. A verificacao deve morar no servico, antes de qualquer mutacao, usando o projeto do journal como autoridade.

## Estado atual

- `server/app.ts:931-946`: busca o job, compara apenas body e job e chama a promocao sem project id autoritativo.
- `creative-factory/storage.ts:119`: le o manifesto; `:156` ainda grava seu `projectId` no artefato aprovado; `:180-183` publica o bundle atomico.
- `server/app.ts:906-912`: a rota de download ja rejeita `manifest.projectId !== job.projectId`; esta e a invariavel a replicar.
- Testes HTTP da factory usam `buildApp()` e `app.inject()` em `creative-factory.test.ts:297-310`.

## Comandos

| Objetivo | Comando | Esperado |
|---|---|---|
| Teste focado | `npm --prefix apps/academia-lendaria-ads-studio test -- server/creative-factory/creative-factory.test.ts` | exit 0 |
| Typecheck | `npm --prefix apps/academia-lendaria-ads-studio run typecheck` | exit 0 |
| Lint | `npm --prefix apps/academia-lendaria-ads-studio run lint` | exit 0 |
| Suite | `npm --prefix apps/academia-lendaria-ads-studio test` | todos passam |

## Escopo

**Pode alterar**: `server/app.ts`, `server/creative-factory/storage.ts`, `server/creative-factory/creative-factory.test.ts` sob a app e o status no indice.

**Fora de escopo**: autorizacao Supabase, formato do manifest, geracao, UI, renomear IDs e modificar o body publico.

## Git

- Branch: `advisor/003-bind-creative-manifest-project`
- Commit: `fix: bind creative manifest to authoritative project [Plan 003]`
- Sem push/PR automatico.

## Etapas

### 1. Escrever regressao direta e HTTP

Crie um manifesto cujo `projectId` difere do job e do body. A chamada direta ao servico e o POST `/promote` devem falhar; confirme que nenhum diretorio final foi criado. Preserve caso positivo e idempotente.

**Verifique**: o novo teste falha no codigo anterior.

### 2. Exigir autoridade no servico

Adicione `authoritativeProjectId: string` ao input de `promoteCreativeFactoryBatch`. Imediatamente depois de ler o manifesto e antes de montar/escrever o bundle, compare igualdade estrita. Em mismatch, lance erro de dominio sem revelar paths ou conteudo do manifesto.

Na rota, passe `job.projectId`; nao passe o valor do body como autoridade. Mantenha o check body/job para erro HTTP antecipado.

**Verifique**: teste focado passa, incluindo nenhuma escrita no mismatch.

### 3. Fechar gates

Rode typecheck, lint e a suite completa. Use `rg -n "promoteCreativeFactoryBatch\(" apps/academia-lendaria-ads-studio` e confirme que todo call site fornece o project id autoritativo.

## Plano de testes

- Manifest/job iguais: promocao normal.
- Body/job diferentes: 403 existente.
- Body/job iguais e manifest diferente: rejeicao 409, zero artefato final.
- Chamada direta ao servico sem autoridade nao compila.

## Criterios de pronto

- [ ] Servico exige e valida `authoritativeProjectId` antes de mutar.
- [ ] Rota usa `job.projectId` como autoridade.
- [ ] Regressao direta e HTTP passa.
- [ ] Typecheck, lint e suite passam; somente arquivos de escopo mudaram.
- [ ] Linha 003 atualizada.

## STOP conditions

- O plano 002 mudou/removou o servico ou passou a validar essa invariavel de forma equivalente.
- Ha manifests historicos validos sem `projectId`; nao invente migracao.
- A verificacao exigir consultar tenant remoto adicional.

## Manutencao

Qualquer novo consumidor de promocao deve fornecer identidade derivada do journal/store, nunca de request body ou do proprio manifesto.
