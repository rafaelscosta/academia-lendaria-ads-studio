# EPIC-18 - Plano de evidências

## Veredito

PENDING / NOT_RUN.

## Matriz

| Story | Evidência |
|---|---|
| 18.W1.1 | queries, bytes e latência antes/depois |
| 18.W1.2 | SSE, failover, reconexão e deduplicação |
| 18.W1.3 | writes/bytes, concorrência e migração |
| 18.W2.1 | dry-run/apply, retenção e recovery protegido |
| 18.W2.2 | corpus sintético e scan end-to-end |
| 18.W2.3 | contracts de rotas e logs correlacionados |
| 18.W3.1 | load, fault injection, suites e sign-offs |

## Gates

- [ ] Baseline medido antes da otimização.
- [ ] Thresholds aprovados em configuração versionada.
- [ ] Planos 001/002/003/005 preservados.
- [ ] Nenhum payload sensível em log/evidência.
- [ ] Gate local equivalente se CI externo estiver indisponível.

