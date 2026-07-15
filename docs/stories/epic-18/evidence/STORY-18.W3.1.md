# Evidence - STORY-18.W3.1

## Executor verdict

`@qa` Round 2: `PASS`, zero executor blockers. A story permanece `InReview`
até o QG2 independente do `@architect` avaliar o review target limpo.

## Proveniência

- Baseline: `39e2eeb2cdf92dccc60067f7c01bf0394baf185c`.
- QG1: `FAIL 52/100` sobre `2d2c31a`, com quatro blockers.
- PO reapproval anterior à implementação: `cf1c7cd`.
- Functional HEAD: `8a5d7cf7c537a5dd1c1c923cbc76153b8d5970a0`.
- Functional tree: `e28ba86599035873d9885a9ba5f67c92d5d12316`.
- Evidence HEAD: `f3f6e35a3c6dd550c13c3c26b4a92279ce7ddf9d`.
- Governance hash: `eacbe1a89bfc3fade51d6ae460702c12bc6c93d12460e402d90ae9a4d9505458`.
- Command manifest hash: `9f8ad2fd02eb2b15e26e0868eeb2e2b111c1875e97255e5c870fa15e073ca9eb`.
- Branch: `wave/18-w3/story-18.W3.1`.
- Nenhum push, merge, deploy ou uso de dados reais foi realizado.

## Remediação dos blockers QG1

| Blocker | Prova Round 2 |
|---|---|
| Governança desconectada | `runtime-governance.yaml.scaleGate` contém referência exata validada pelo schema, parser rolling e runner; volumes, budgets e 13 boundaries são validados fail-closed. |
| Exactly-once literal | Terminal é derivado do multiset por `(jobId,effectKey)`; injeções de duplicata, job ausente e artefato órfão falham. |
| Privacy contornável | Dois scanners normalizam case e separadores; artefato em memória é sempre escaneado, inclusive no perfil CI sem escrita; pacote e diff têm gates próprios. |
| Evidência/budgets permissivos | Budgets globais têm igualdade estrita, as 13 fronteiras exigem bytes/resultados/work units positivos e o artefato registra HEAD/tree/hashes e métricas derivadas. |

## Escala e exatamente uma vez

| Medida | Resultado |
|---|---:|
| Projetos | 1005 |
| Campanhas | 1005 |
| Artefatos | 2010 |
| Jobs | 1005 |
| Eventos reproduzidos | 10050 |
| Jobs com efeito terminal único | 1005 |
| Efeitos terminais duplicados | 0 |
| Artefatos órfãos | 0 |
| Carga sintética | 3 ms / 250 ms |
| Gate local completo | 127.372 ms / 180.000 ms |

## Banco, recovery e segurança

O gate descartou o estado prévio com `supabase stop`, iniciou um stack limpo,
validou saúde, executou reset, aplicou a down migration e reaplicou as três
migrations forward. Consultas SQL reais provaram:

- RPCs de retenção restauradas;
- `anon` e `authenticated` sem execução indevida;
- `service_role` com a superfície backend-only necessária;
- RLS ativo nas tabelas privadas e ausência de `SELECT` público;
- estado final forward e stack saudável.

Depois da restauração, pgTAP passou `195/195` asserts em 10 arquivos. O lint
dos schemas `public,private` não encontrou erro.

## Privacidade e evidência

- O artefato armazena somente identificadores relativos, contagens, durações,
  hashes e vereditos; `payloadsRecorded` é falso.
- Chaves com case e separadores alternativos, credenciais, PII, paths absolutos
  e raw/business payload são rejeitados pelo scanner independente e pelo
  redactor central.
- O perfil CI executou os dois scanners em memória com escrita desabilitada.
- O scan de diff inspecionou 1242 linhas adicionadas sem exceção textual capaz
  de mascarar uma credencial.
- O privacy CLI aprovou o pacote JSON final.

## Matriz sanitizada do gate local

| Fronteira | Resultado | Duração | Resultados | Work units |
|---|---|---:|---:|---:|
| hydration-1005 | PASS | 1.436 ms | 1 | 1005 |
| stream-fallback | PASS | 3.240 ms | 74 | 2 |
| journal-recovery | PASS | 4.882 ms | 51 | 2 |
| retention-redaction | PASS | 1.052 ms | 31 | 3 |
| composition-lifecycle-observability | PASS | 2.059 ms | 18 | 4 |
| retention-down-forward | PASS | 72.049 ms | 3 | 6 |
| supabase-db-tests | PASS | 1.836 ms | 195 | 10 |
| supabase-db-lint | PASS | 130 ms | 2 | 2 |
| quality-suite | PASS | 17.007 ms | 764 | 86 |
| typecheck | PASS | 9.237 ms | 31 | 41 |
| lint | PASS | 7.229 ms | 1 | 1 |
| server-build | PASS | 3.287 ms | 1 | 1 |
| client-build | PASS | 3.920 ms | 433 | 433 |

O perfil CI passou cinco fronteiras portáveis em 6.705 ms. A suíte completa
passou 86 arquivos e 764 testes, com 2 arquivos e 5 testes skipped; typecheck,
ESLint e builds server/client passaram.

## Limitações observadas

- A execução local usou Node 25 e emitiu o warning conhecido de versão; o
  workflow CI permanece fixado em Node 22.
- O QG2 independente ainda não foi executado. Nenhum fechamento, fan-in ou
  publicação está autorizado antes desse veredito.

## Handoff

- Executor: `@qa` `PASS`, zero blockers.
- Quality gate: `@architect` QG2 pendente.
- Status: `InReview`.
- O revisor deve validar o review target limpo, o JSON primário, os hashes, os
  testes adversariais e a garantia de estado final forward antes do fechamento.
