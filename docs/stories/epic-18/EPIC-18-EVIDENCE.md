# EPIC-18 - Plano de evidências

## Veredito

IN_REVIEW. O executor `@qa` aprovou o gate local completo; o sign-off
independente do `@architect` permanece pendente.

## Matriz

| Story | Evidência |
|---|---|
| 18.W1.1 | queries, bytes e latência antes/depois |
| 18.W1.2 | SSE, failover, reconexão e deduplicação |
| 18.W1.3 | writes/bytes, concorrência e migração |
| 18.W2.1 | dry-run/apply, retenção e recovery protegido |
| 18.W2.2 | corpus sintético e scan end-to-end |
| 18.W2.3 | contracts de rotas e logs correlacionados |
| 18.W3.1 | Round 3 `PASS`: CI 5/5 em 8.260 ms e local 13/13 em 124.461 ms; QG3 pendente |

## Gates

- [x] Baseline medido antes da otimização.
- [x] Thresholds aprovados em configuração versionada.
- [x] Planos 001/002/003/005 preservados.
- [x] Nenhum payload sensível em log/evidência.
- [x] Gate local equivalente se CI externo estiver indisponível.

## Gate integrado 18.W3.1

- Workload: 1005 projetos, 1005 campanhas, 2010 artefatos, 1005 jobs e
  10050 eventos; zero órfãos e zero efeito terminal duplicado.
- Exactly-once: 1005 terminais únicos derivados de `(jobId,effectKey)`; corpus
  adversarial prova falha para duplicata, job ausente e artefato órfão.
- Supabase local: stop/start/reset com health polling DB + REST, down, três
  forwards e recovery fail-closed, RLS/grants/backend-only,
  10 arquivos pgTAP e 195 asserts aprovados; lint sem erro.
- Aplicação: 86 arquivos de teste aprovados, 2 skipped; 765 testes aprovados,
  5 skipped; typecheck, lint e builds server/client aprovados.
- Segurança: policy central única em memória, pacote e diff; pacote também
  verificado no CI no-write; 1583 linhas adicionadas inspecionadas. Nenhum output bruto, segredo, PII ou path absoluto
  foi persistido no artefato.
- Proveniência: functional HEAD `d77cad2636d3e74d699bc68ac526f963781650e5`,
  governance hash `cee659ee8600e602065c74f048b69a6f94a4b1635fab18a8d241395d0c563766`.
- Limites: ambiente local usou Node 25 e reportou warning porque o projeto
  declara Node 22; o perfil CI continua fixado em Node 22 no workflow.
- Evidência primária:
  `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/runtime-scale-security-gate.json`.
