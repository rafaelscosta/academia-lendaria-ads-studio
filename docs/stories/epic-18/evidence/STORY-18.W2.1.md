# Evidência — Story 18.W2.1

## Resultado

Implementação aprovada no Quality Gate independente Round 3 (`@architect`) com
score 98/100 e alta confiança. A story foi encerrada como `Done`; nenhum push,
PR, merge, deploy remoto ou alteração no checkout canônico foi realizado.

## Preflight

- Dependência `18.W1.3`: `Done` no baseline `6b5c099`.
- PR aberto: `#6`, restrito ao quality gate privado; não cobre retenção.
- Supabase CLI: `2.84.2`; comandos descobertos com `--help`.
- Migration criada por `supabase migration new evidence_retention_policy`:
  `20260715053147_evidence_retention_policy.sql`.
- Correções append-only criadas via CLI:
  `20260715060237_evidence_retention_qg_hardening.sql` e
  `20260715064215_evidence_retention_qg2_hardening.sql`.
- Baseline após reset local: zero registros reais; toda evidência funcional usa
  fixtures sintéticas e transações revertidas.

## Prova dos critérios

| AC | Evidência |
|---|---|
| 1 | YAML/schema possuem as sete categorias, prazo, ação, owner, razão e override auditável. |
| 2 | Loader fail-closed e testes do YAML versionado; modo padrão `dry-run`. |
| 3 | pgTAP e corrida em duas sessões provam lease, retry DB-clock, link `input_snapshot.jobId`, hold/review concorrentes e sinais de aprovação. |
| 4 | Preview persiste `run_id + policy_hash + as_of`; aprovação separada é obrigatória antes de consumir o conjunto exato. |
| 5 | Replay e duas sessões concorrentes retornam o resultado persistido; audit aplicado nasce somente de DML `RETURNING`. |
| 6 | `SET ROLE service_role` executa o fluxo completo; down remove API/triggers/funções/coluna na ordem correta e valida o estado pré-feature. |

## Validações

- `npm test -- --run server/evidence-retention.test.ts server/evidence-retention.qg.test.ts server/jobs/supabase-skill-job-store.test.ts`: 40/40 PASS.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS.
- `npm test`: 80 arquivos PASS, 2 skipped; 660 testes PASS, 5 skipped.
- `supabase db reset --local`: todas as migrations reaplicadas do zero, PASS.
- `supabase test db`: 10 arquivos, 195 testes PASS.
- `npm run lint:db`: nenhum erro em `public,private`.
- Observação operacional: duas tentativas intermediárias de reset aplicaram as
  migrations, mas receberam 502 transitório ao reiniciar containers. Um
  `supabase stop/start` explícito normalizou o stack; o reset completo e as
  validações pós-reset passaram, tornando o evento não bloqueante.

## Medição sanitizada

Benchmark transacional com 10.000 jobs sintéticos antigos, dois campos
elegíveis por job (`input` e `failure`) e rollback ao final:

- inserção das fixtures: 259,442 ms;
- dry-run completo, incluindo 20.000 candidatos auditados: 424,759 ms;
- saída: 7 linhas agregadas, sem payload;
- rollback: 0,456 ms; residual de jobs: zero.

Harness concorrente versionado executou dois `apply_evidence_retention` em
sessões independentes contra o mesmo preview aprovado: resultados idênticos,
run `consumed` e exatamente uma linha de auditoria aplicada.

Harness lifecycle concorrente fez hold e link `needs_review` vencerem row locks
enquanto apply aguardava: run `consumed`, `applied_count=0` e ambos os inputs
intactos. O down executável retornou `api_removed`, `private_state_removed`,
`retry_column_removed` e `feature_grant_removed` como verdadeiros; o reset
subsequente restaurou todas as migrations forward.

## Riscos residuais e handoff

- `deploy_type: none`: nenhuma migration foi enviada a ambiente remoto.
- Apply é irreversível para conteúdo redigido ou artefato deletado; backup e
  autorização externa continuam obrigatórios em produção.
- QG Rounds 1 e 2 foram remediados; o Round 3 independente aprovou todos os
  critérios com 98/100, alta confiança e nenhum blocker.
- Story `Done`; próximo passo é o fan-in da wave por `@devops`. Push, merge e
  deploy continuam fora da autorização deste worktree.
