# Retenção de evidências do runtime

## Contrato

A política canônica está em `data/runtime-governance.yaml`; o schema versionado
correspondente é `data/runtime-governance.schema.json`. O loader falha fechado
quando encontra versão, categoria, ação, owner, razão, prazo ou campo extra fora
do contrato. O modo padrão é sempre `dry-run`.

| Categoria | Ação | Proteção adicional |
|---|---|---|
| `input` | redact | job ativo, retry grace e hold |
| `log` | compact | preserva sequência do journal |
| `proposal` | redact | revisão pendente, aprovação e hold |
| `failure` | compact | mantém razão normalizada para recovery |
| `artifact` | delete | somente `example`, `proposal` ou `stale` |
| `decision` | compact | mantém a decisão e remove só a rationale antiga |
| `approved_evidence` | retain | nunca recebe ação destrutiva |

## Fluxo operacional

1. O backend carrega e valida a política.
2. `run({ asOf })` chama `run_evidence_retention` com `p_apply=false`.
3. O operador revisa contagens agregadas por categoria, razão e ação.
4. Apply exige `confirmApply=true` e uma razão auditável explícita.
5. O banco recalcula os candidatos sob a mesma transação, aplica a ação e grava
   audit trail com IDs SHA-256 opacos.
6. Repetir a mesma janela não reencontra campos já redigidos/compactados.

Não existe scheduler nesta story. Cron remoto ou aplicação em produção exige
autorização e handoff separados; `deploy_type: none` limita a entrega ao runtime
e ao Supabase local.

## Barreiras de segurança e recovery

- `anon` e `authenticated` não possuem `EXECUTE` no RPC nem grants nas tabelas
  privadas de retenção.
- A função é `SECURITY INVOKER`; não há função privilegiada em schema exposto.
- Jobs `queued`/`running`, leases ativos, jobs dentro de `retryGraceDays`,
  propostas `needs_review` e entidades em `runtime_retention_holds` são excluídos.
- Compactação de logs substitui conteúdo por marcador mínimo sem apagar
  `job_id`/`sequence`; a hidratação e o recovery continuam gap-free.
- O audit trail não possui colunas de payload, segredo ou PII; `absolute_path`
  é constrangido a `NULL`.
- Evidência aprovada é `retain` por contrato e também pode receber hold sem
  expiração por obrigação legal.

As decisões seguem a documentação atual do Supabase para RLS, funções
backend-only e pgTAP:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/local-development/testing/overview

## Rollback

O bloco de rollback está documentado ao final da migration. Execute apenas em
ambiente autorizado e dentro de uma transação. A ordem segura é:

1. interromper novas execuções de retenção;
2. preservar/exportar o audit trail quando houver obrigação de compliance;
3. remover o RPC e índices específicos;
4. remover staging, audit, holds e runs, nessa ordem de dependência.

Rollback remove o mecanismo, mas não tenta reconstruir payload já redigido ou
artefato já descartado. Por isso apply exige dry-run anterior, razão explícita e
backup conforme a política do ambiente.
