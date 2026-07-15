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
| 3 | pgTAP adversarial prova lease, retry autoritativo, link `input_snapshot.jobId`, hold pós-preview, review e sinais de aprovação. |
| 4 | Preview persiste `run_id + policy_hash + as_of`; aprovação separada é obrigatória antes de consumir o conjunto exato. |
| 5 | Replay e duas sessões concorrentes retornam o resultado persistido; audit aplicado nasce somente de DML `RETURNING`. |
| 6 | RPCs `SECURITY INVOKER`, `service_role` com `USAGE` privado e grants mínimos, reset, pgTAP, db lint e rollback verdes. |

## Validações

- `npm test -- --run server/evidence-retention.test.ts server/evidence-retention.qg.test.ts server/jobs/supabase-skill-job-store.test.ts`: 39/39 PASS.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm test`: 80 arquivos PASS, 2 skipped; 659 testes PASS, 5 skipped.
- `supabase db reset --local`: todas as migrations reaplicadas do zero, PASS.
- `supabase test db`: 9 arquivos, 175 testes PASS.
- `npm run lint:db`: nenhum erro em `public,private`.

## Medição sanitizada

Benchmark transacional com 10.000 jobs sintéticos antigos, dois campos
elegíveis por job (`input` e `failure`) e rollback ao final:

- inserção das fixtures: 288,618 ms;
- dry-run completo, incluindo 20.000 candidatos auditados: 452,540 ms;
- saída: 7 linhas agregadas, sem payload;
- rollback: 0,364 ms; residual de jobs: zero.

Harness concorrente versionado executou dois `apply_evidence_retention` em
sessões independentes contra o mesmo preview aprovado: resultados idênticos,
run `consumed` e exatamente uma linha de auditoria aplicada.

## Riscos residuais e handoff

- `deploy_type: none`: nenhuma migration foi enviada a ambiente remoto.
- Apply é irreversível para conteúdo redigido ou artefato deletado; backup e
  autorização externa continuam obrigatórios em produção.
- QG Round 1 foi remediado, mas não substituído por autoaprovação. QG Round 2
  independente ainda deve revisar a entrega e manter a story em `InReview` até
  decisão explícita.
