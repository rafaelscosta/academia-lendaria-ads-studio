# Evidência — Story 18.W2.1

## Resultado

Implementação pronta para Quality Gate independente (`@architect`). Nenhum
push, PR, merge, deploy remoto ou alteração no checkout canônico foi realizado.

## Preflight

- Dependência `18.W1.3`: `Done` no baseline `6b5c099`.
- PR aberto: `#6`, restrito ao quality gate privado; não cobre retenção.
- Supabase CLI: `2.84.2`; comandos descobertos com `--help`.
- Migration criada por `supabase migration new evidence_retention_policy`:
  `20260715053147_evidence_retention_policy.sql`.
- Baseline após reset local: zero registros reais; toda evidência funcional usa
  fixtures sintéticas e transações revertidas.

## Prova dos critérios

| AC | Evidência |
|---|---|
| 1 | YAML/schema possuem as sete categorias, prazo, ação, owner, razão e override auditável. |
| 2 | Loader fail-closed e testes do YAML versionado; modo padrão `dry-run`. |
| 3 | pgTAP prova lease ativo e hold; SQL exclui estados ativos, retry grace e revisão pendente. |
| 4 | Adapter exige dry-run primeiro por default e retorna somente agregados. |
| 5 | Reapply resulta em zero mutações; audit usa hash opaco de 64 caracteres e nenhum path/payload. |
| 6 | RPC `SECURITY INVOKER`, grants só para `service_role`, rollback documentado, pgTAP e db lint verdes. |

## Validações

- `npm test -- --run server/evidence-retention.test.ts`: 9/9 PASS.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm test`: suíte completa PASS.
- `supabase db reset --local`: migrations aplicadas; restart teve um 502
  transitório, banco permaneceu saudável e os checks subsequentes passaram.
- `supabase test db supabase/tests/evidence_retention.sql`: 24/24 PASS.
- `supabase test db`: 8 arquivos, 139 testes PASS.
- `npm run lint:db`: nenhum erro em `public,private`.

## Medição sanitizada

Benchmark transacional com 10.000 jobs sintéticos antigos, dois campos
elegíveis por job (`input` e `failure`) e rollback ao final:

- inserção das fixtures: 276,963 ms;
- dry-run completo, incluindo 20.000 candidatos auditados: 451,042 ms;
- saída: 7 linhas agregadas, sem payload;
- rollback: 0,239 ms.

## Riscos residuais e handoff

- `deploy_type: none`: nenhuma migration foi enviada a ambiente remoto.
- Apply é irreversível para conteúdo redigido ou artefato deletado; backup e
  autorização externa continuam obrigatórios em produção.
- Quality Gate deve revisar especialmente a matriz categoria/ação, exclusões de
  recovery e grants do RPC.
