# Plano 002: Promover lotes criativos como bundle atomico

> **Instrucoes ao executor**: siga as etapas, rode cada gate e pare nas STOP conditions. Ao concluir, atualize a linha 002 de `plans/README.md`.
>
> **Drift check**: `git diff --stat 5de1b85..HEAD -- apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts apps/academia-lendaria-ads-studio/server/artifact-materializer.ts apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts apps/academia-lendaria-ads-studio/server/artifact-fs-worker-client.ts apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts`

## Status

- **Prioridade**: P1
- **Esforco**: M
- **Risco**: MED
- **Depende de**: `plans/001-linearizable-skill-job-terminals.md`
- **Categoria**: bug
- **Planejado em**: commit `5de1b85`, 2026-07-13
- **Reconciliacao**: Plano 001 alterou somente a assinatura de um fixture em `creative-factory.test.ts` para fornecer o owner; o comportamento e os demais arquivos deste plano nao mudaram.

## Por que isso importa

`promoteCreativeFactoryBatch()` publica cada PNG, depois o manifesto e por ultimo as legendas. Um conflito ou crash no meio deixa arquivos em `final/` sem o conjunto autoritativo completo. A promocao deve aparecer de uma vez como um bundle imutavel, continuando idempotente quando o mesmo lote for promovido novamente.

## Estado atual

- `creative-factory/storage.ts:136-150`: materializa assets um por um diretamente em `final/`.
- `creative-factory/storage.ts:171-191`: manifesto e legendas sao commits separados posteriores.
- `creative-factory/creative-factory.test.ts:24-32`: testes ja usam raiz temporaria e limpeza por caso; copie esse padrao.
- `artifact-materializer.ts` e `artifact-fs-worker.ts` concentram confinamento, symlink defense e escrita atomica por arquivo. Preserve essa autoridade; nao escreva direto no filesystem a partir da rota Fastify.

Forma alvo: uma operacao de materializacao de bundle recebe `basePath` e uma lista de arquivos texto/binario com hash esperado. O worker prepara tudo em diretorio temporario irmao no mesmo filesystem e publica o diretorio final com um unico rename. Se o destino existir, conjunto e hashes identicos retornam `idempotent`; qualquer diferenca retorna `conflict` sem alterar bytes existentes.

## Comandos

| Objetivo | Comando | Esperado |
|---|---|---|
| Testes | `npm --prefix apps/academia-lendaria-ads-studio test -- server/__tests__/artifact-materializer.test.ts server/creative-factory/creative-factory.test.ts` | exit 0 |
| Typecheck | `npm --prefix apps/academia-lendaria-ads-studio run typecheck` | exit 0 |
| Lint | `npm --prefix apps/academia-lendaria-ads-studio run lint` | exit 0 |
| Suite | `npm --prefix apps/academia-lendaria-ads-studio test` | todos passam |

## Escopo

**Pode alterar somente**:

- `apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/creative-factory.test.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-materializer.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker-client.ts`
- `apps/academia-lendaria-ads-studio/server/__tests__/artifact-materializer.test.ts`
- `plans/README.md` para status

**Fora de escopo**: UI, selecao de finalists, geracao Python, schema do manifesto, paths publicos, aprovacao generica de artefatos e exclusao de bundles ja promovidos.

## Git

- Branch: `advisor/002-atomic-creative-promotion-bundle`
- Commit: `fix: promote creative batches atomically [Plan 002]`
- Nao fazer push/PR sem instrucao.

## Etapas

### 1. Criar regressao de estado parcial

Adicione casos que precriam conflito no segundo asset e em `legendas.md`. No comportamento correto, a tentativa deve retornar conflito e o diretorio final deve permanecer ausente ou byte a byte igual ao estado anterior; nenhum primeiro asset novo pode sobrar. Mantenha o caso idempotente existente.

**Verifique**: os novos testes devem falhar antes da implementacao.

### 2. Adicionar operacao confinada de bundle

Estenda o protocolo client/worker com uma unica operacao de bundle. Reuse os validadores existentes para slug, path relativo, symlink e hash. Regras obrigatorias:

1. validar todos os caminhos antes da primeira escrita;
2. exigir que todos estejam abaixo do mesmo `basePath` final;
3. criar staging irmao ao destino, nunca dentro do diretorio final;
4. escrever/verificar todos os arquivos no staging;
5. fazer rename atomico staging -> final;
6. se final ja existir, comparar exatamente paths e hashes: igual = idempotent, diferente = conflict;
7. limpar staging em `finally`, sem remover destino existente;
8. em corrida de rename, o perdedor relê o destino e aplica a mesma regra idempotent/conflict.

Nao aceite caminhos absolutos, `..`, symlink intermediario ou arquivo extra no destino como idempotente.

**Verifique**: testes do materializador cobrem sucesso, idempotencia, conflito, path traversal, symlink e corrida simulada.

### 3. Montar e publicar um unico bundle criativo

Em `storage.ts`, leia e valide todos os assets primeiro. Monte em memoria a lista completa: PNGs, `manifest.json` e `legendas.md`, com hashes. Chame o materializador de bundle uma vez. Converta o resultado para o contrato `CreativePromotionResult` existente, sem mudar a resposta HTTP.

**Verifique**: testes da Creative Factory passam e o caso de conflito nao deixa bytes parciais.

### 4. Fechar gates

Rode testes focados, typecheck, lint e suite. Confira que a implementacao nao usa `writeFile`, `rename` ou `rm` diretamente em `storage.ts`; a mutacao deve ficar no worker confinado.

**Verifique**: `rg -n "writeFile|rename|rm\(" apps/academia-lendaria-ads-studio/server/creative-factory/storage.ts` nao encontra chamadas de filesystem.

## Plano de testes

- Bundle novo aparece completo.
- Repeticao identica e idempotente.
- Asset, manifesto ou legenda divergente rejeita sem alteracao parcial.
- Path traversal, symlink e arquivo extra falham fechado.
- Corrida de duas promocoes identicas termina em created + idempotent.
- Corrida divergente produz um vencedor e um conflict, sem mistura.

## Criterios de pronto

- [ ] Uma promocao usa uma unica operacao de bundle.
- [ ] O diretorio final nunca fica parcialmente novo.
- [ ] Idempotencia exige conjunto e hashes exatos.
- [ ] Testes focados, typecheck, lint e suite passam.
- [ ] Nenhum arquivo fora do escopo foi alterado.
- [ ] Linha 002 atualizada.

## STOP conditions

- O worker roda em filesystem diferente do projeto, impossibilitando rename atomico no mesmo mount.
- A promocao precisa mesclar arquivos em diretorio final compartilhado por outro lote.
- O protocolo IPC nao suporta o tamanho do bundle dentro dos limites atuais; reporte medicoes em vez de aumentar limites.
- A solucao exigir apagar ou sobrescrever artefatos finais existentes.

## Manutencao

Novos arquivos finais da Creative Factory devem entrar na mesma lista de bundle. O reviewer deve rejeitar qualquer retorno a writes sequenciais no diretorio final.
