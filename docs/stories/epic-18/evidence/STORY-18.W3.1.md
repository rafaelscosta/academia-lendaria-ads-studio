# Evidence - STORY-18.W3.1

## Resultado final

QG3 independente: `PASS`, score `98/100`, confiança alta e zero blockers no
HEAD limpo `c3deba67886c09180c926d404ba926825c66beeb`. Os oito acceptance
criteria, as cinco tasks e a File List foram reconciliados; a story está `Done`.

## Proveniência

- Baseline: `39e2eeb2cdf92dccc60067f7c01bf0394baf185c`.
- QG1: `FAIL 52/100`, quatro blockers.
- QG2: `FAIL 68/100`, três blockers.
- Round 3 RED: `a303625`.
- Functional HEAD: `d77cad2636d3e74d699bc68ac526f963781650e5`.
- Functional tree: `038c2737c161b6b8a4172a8f79983477e6d3640b`.
- Evidence HEAD: `718119aa3784109914c24ec92c30dd2eddb6c92a`.
- QG3 review HEAD: `c3deba67886c09180c926d404ba926825c66beeb`.
- Governance hash: `cee659ee8600e602065c74f048b69a6f94a4b1635fab18a8d241395d0c563766`.
- Command manifest hash: `9f8ad2fd02eb2b15e26e0868eeb2e2b111c1875e97255e5c870fa15e073ca9eb`.
- Nenhum push, merge, deploy ou uso de dados reais foi realizado.

## Quality gates

| Round | Veredito | Score | Confiança | Blockers |
|---|---|---:|---|---:|
| QG1 | FAIL | 52/100 | — | 4 |
| QG2 | FAIL | 68/100 | — | 3 |
| QG3 | PASS | 98/100 | alta | 0 |

## Remediação dos blockers QG2

| Blocker | Prova Round 3 |
|---|---|
| Constância incompleta | Todos os volumes, budgets e valores das 13 fronteiras são `const`; AJV rejeita `1006` projetos e a mutação de qualquer scalar. |
| Privacy divergente | In-memory, diff e pacote chamam a mesma `scanEvidencePrivacy`; email, path absoluto, `PAYLOAD raw` e chave de service role falham. O pacote é escaneado no CI mesmo sem escrita. |
| Reset/recovery frágil | Polling com deadline exige DB + REST saudáveis; erro após a fase destrutiva dispara reset forward, security verification e novo health check antes de propagar a falha. |

## Gate final

| Medida | Resultado |
|---|---:|
| Projetos/campanhas/artefatos/jobs/eventos | 1005 / 1005 / 2010 / 1005 / 10050 |
| Jobs terminais únicos / duplicações / órfãos | 1005 / 0 / 0 |
| Carga sintética | 3 ms / 250 ms |
| Gate CI | 5/5 em 8.260 ms |
| Gate local | 13/13 em 124.461 ms |
| Diff central | 1583 linhas, zero finding |

O primeiro run local Round 3 encontrou o caso real que motivou o blocker: o
endpoint de auth permaneceu em `502` depois do reset. O polling expirou, o
recovery reaplicou todas as migrations e confirmou o schema forward, mas o gate
continuou fail-closed porque a mesma saúde incorreta não se recuperou. O probe
foi corrigido para medir DB + REST real; o run final passou de ponta a ponta.

## Banco e qualidade

- Stop/start/reset, down e três forward migrations concluídos.
- `forward_restored`, RLS e backend-only comprovados por SQL real.
- pgTAP: 195/195 em 10 arquivos; DB lint `public,private` sem erro.
- Full suite: 86 arquivos e 765 testes aprovados; 2 arquivos e 5 testes skipped.
- Typecheck, ESLint, server build e client build aprovados.
- Supabase permaneceu saudável e no estado forward.

## Matriz sanitizada do gate local

| Fronteira | Duração | Resultados | Work units |
|---|---:|---:|---:|
| hydration-1005 | 2.685 ms | 1 | 1005 |
| stream-fallback | 3.177 ms | 74 | 2 |
| journal-recovery | 1.448 ms | 51 | 2 |
| retention-redaction | 816 ms | 32 | 3 |
| composition-lifecycle-observability | 2.718 ms | 18 | 4 |
| retention-down-forward | 71.316 ms | 3 | 6 |
| supabase-db-tests | 1.240 ms | 195 | 10 |
| supabase-db-lint | 91 ms | 2 | 2 |
| quality-suite | 19.212 ms | 765 | 86 |
| typecheck | 7.519 ms | 31 | 41 |
| lint | 6.705 ms | 1 | 1 |
| server-build | 3.013 ms | 1 | 1 |
| client-build | 4.513 ms | 433 | 433 |

## Handoff

- Executor: `@qa` Round 3 `PASS`, zero blockers.
- Quality gate: `@architect` QG3 `PASS 98/100`, confiança alta, zero blockers.
- Status: `Done`; W3 e Epic 18 concluídos no estado versionado.
- `@qa`: ACK — três rounds, comandos, ACs, tasks, File List e evidências completos.
- `@architect`: ACK — review target limpo, JSON primário, RED Round 3, policy
  central e recovery forward aprovados.
- `@devops`: fan-in pronto; nenhum push, merge ou deploy foi executado.
