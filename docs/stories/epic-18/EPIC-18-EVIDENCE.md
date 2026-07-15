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
| 18.W3.1 | gate local `PASS`: 13/13 comandos, 77.729 ms, evidência sanitizada; architect pendente |

## Gates

- [x] Baseline medido antes da otimização.
- [x] Thresholds aprovados em configuração versionada.
- [x] Planos 001/002/003/005 preservados.
- [x] Nenhum payload sensível em log/evidência.
- [x] Gate local equivalente se CI externo estiver indisponível.

## Gate integrado 18.W3.1

- Workload: 1005 projetos, 1005 campanhas, 2010 artefatos, 1005 jobs e
  10050 eventos; zero órfãos e zero efeito terminal duplicado.
- Hidratação 1005: 5027 requests antes e 12 requests na projeção integrada;
  14.398.425 bytes antes e 2.009.790 bytes depois no run registrado.
- Supabase local: reset, down/forward de retenção, RLS/grants/backend-only,
  10 arquivos pgTAP e 195 asserts aprovados; lint sem erro.
- Aplicação: 86 arquivos de teste aprovados, 2 skipped; 763 testes aprovados,
  5 skipped; typecheck, lint e builds server/client aprovados.
- Segurança: privacy gate e gitleaks sem findings. Nenhum output bruto,
  segredo, PII ou path absoluto foi persistido no artefato.
- Limites: ambiente local usou Node 25 e reportou warning porque o projeto
  declara Node 22; o perfil CI continua fixado em Node 22 no workflow.
- Evidência primária:
  `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-18/runtime-scale-security-gate.json`.
