# Retenção de evidências do runtime

## Contrato

A política canônica está em `data/runtime-governance.yaml`; o schema versionado
correspondente é `data/runtime-governance.schema.json`. O loader falha fechado
quando encontra versão, categoria, ação, owner, razão, prazo ou campo extra fora
do contrato. O modo padrão é sempre `dry-run`.

| Categoria | Ação | Proteção adicional |
|---|---|---|
| `input` | redact | lease, retry grace, revisão e hold |
| `log` | compact | proteção por `job_id + sequence`, lease, retry e revisão |
| `proposal` | redact | lease, retry, revisão e hold |
| `failure` | compact | lease, retry, revisão e razão normalizada para recovery |
| `artifact` | delete | exclui verificação confirmada, revisão e qualquer sinal de aprovação |
| `decision` | compact | mantém a decisão e remove só a rationale antiga |
| `approved_evidence` | retain | nunca recebe ação destrutiva |

## Fluxo operacional

1. O backend carrega e valida a política.
2. `run({ asOf })` chama `preview_evidence_retention` e persiste o conjunto
   exato de candidatos, `run_id`, `policy_hash` e relógio `as_of`.
3. O operador revisa contagens agregadas por categoria, razão e ação.
4. Apply exige `confirmApply=true`, razão auditável e a identidade devolvida pelo
   preview; `approve_evidence_retention_run` persiste essa autorização.
5. `apply_evidence_retention` consome somente o preview aprovado. Cada DML
   adquire o target por categoria/ID, repete proteções e cutoffs em uma nova
   instrução e contabiliza apenas `RETURNING`.
6. Repetir ou concorrer pelo mesmo `run_id` devolve o resultado persistido sem
   duplicar mutação ou auditoria.

Não existe scheduler nesta story. Cron remoto ou aplicação em produção exige
autorização e handoff separados; `deploy_type: none` limita a entrega ao runtime
e ao Supabase local.

## Barreiras de segurança e recovery

- `anon` e `authenticated` não possuem `EXECUTE` no RPC nem grants nas tabelas
  privadas de retenção.
- A função é `SECURITY INVOKER`; não há função privilegiada em schema exposto.
- Jobs `queued`/`running`, leases ativos, jobs dentro da coluna autoritativa
  `retry_eligible_until`, runs `needs_review`/`done` ligados por
  `input_snapshot.jobId` e entidades em `runtime_retention_holds` são excluídos.
- Compactação de logs substitui conteúdo por marcador mínimo sem apagar
  `job_id`/`sequence`; a hidratação e o recovery continuam gap-free.
- O audit trail não possui colunas de payload, segredo ou PII; `absolute_path`
  é constrangido a `NULL`.
- Evidência aprovada é `retain` por contrato; artefatos com
  `verification='confirmed'` ou approval outbox também são preservados.
- Não existe lock advisory global. Holds, links de review e approval outbox
  bloqueiam primeiro o mesmo target; apply percorre jobs, journal, artefatos e
  decisões em ordem determinística. Quem vence o row lock define a ordem real.
- Lease, status, verificação, timestamps e rationale usam o row lock natural do
  próprio target; o DML final revalida todos os cutoffs contra `as_of` e policy.
- Retry usa `retry_skill_run_job(job_id)`: status, tentativa e
  `retry_eligible_until > now()` são decididos no mesmo UPDATE pelo relógio do
  PostgreSQL. Nenhum timestamp da aplicação participa do fence.

As decisões seguem a documentação atual do Supabase para RLS, funções
backend-only e pgTAP:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/local-development/testing/overview

## Rollback

O down migration executável vive em
`supabase/rollbacks/20260715053147_evidence_retention.down.sql`; benchmark e
concorrência vivem em `supabase/benchmarks/evidence_retention*.sql`. Execute
apenas em ambiente autorizado. A ordem segura é:

1. interromper novas execuções de retenção;
2. preservar/exportar o audit trail quando houver obrigação de compliance;
3. remover triggers antes das funções e da coluna de retry;
4. remover API, índices, audit, resultados, staging, holds e runs na ordem de FK;
5. restaurar grants anteriores e executar as assertions de schema do próprio down.

Rollback remove o mecanismo, mas não tenta reconstruir payload já redigido ou
artefato já descartado. Por isso apply exige dry-run anterior, razão explícita e
backup conforme a política do ambiente.
