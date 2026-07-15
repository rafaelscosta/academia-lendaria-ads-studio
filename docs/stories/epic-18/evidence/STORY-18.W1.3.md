# Evidência - STORY-18.W1.3

## Escopo validado

Execução local sobre `9689271`, em worktree isolado, sem push, PR, merge ou
deploy. O PR #6 aberto trata do gate de qualidade geral e não cobre esta story.
Todos os dados usados abaixo são sintéticos e agregados.

## Arquitetura validada

- `skill_run_job_journal` é append-only, possui chave `(job_id, sequence)` e
  índice de projeção por job, tentativa e sequência.
- `append_skill_run_job_journal` aloca a sequência atualizando um contador
  constante no parent sob row lock e insere a entrada na mesma transação. O
  `UPDATE` exige job `running`, owner atual, tentativa esperada e lease não
  expirado; callback stale recebe `NULL` e não grava.
- A função é `security invoker`; `anon` e `authenticated` não possuem acesso à
  tabela nem `EXECUTE`. Somente o backend `service_role` recebe acesso.
- `get`, `view` e recovery capturam `journal_sequence` e paginam em blocos de 500
  ordenados, inclusive acima do `max_rows=1000` do PostgREST. A projeção exige
  exatamente `1..journal_sequence`; gap, duplicata ou truncamento gera erro.
- Entradas são objetos de até 256 KiB. O journal não trunca linhas: retém a
  sequência integral até a exclusão do job pai, quando o FK aplica cascade.
- Retry terminal->queued grava o evento de auditoria por trigger na mesma
  transação do CAS. `complete` e `fail` chamam `finalize_skill_run_job`, que
  persiste success/failure e fecha a tentativa em um único UPDATE. O WHERE exige
  job `running`, owner atual, tentativa esperada e `lease_expires_at > now()` no
  relógio do PostgreSQL; nenhum timestamp da aplicação participa do fence. O
  adapter valida antes o snapshot até `journal_sequence` e envia esse watermark
  ao RPC, que exige que o contador ainda seja o mesmo.
- Writers antigos são capturados por trigger. Um watermark separa o backfill das
  escritas live e a migration reconcilia a janela entre o primeiro backfill e a
  instalação do trigger.
- Todas as funções usam `security invoker` e `search_path=''`; execução foi
  revogada de `PUBLIC`, `anon` e `authenticated`, incluindo funções de trigger.

## Baseline e comparação

Medição local no PostgreSQL do Supabase pelo fixture versionado
`supabase/benchmarks/skill_run_job_journal.sql`, com 1.000 logs sintéticos de
tamanho constante:

| Métrica | Array legado | Journal append-only | Resultado |
|---|---:|---:|---:|
| Invocações medidas | 1.000 updates | 1.000 RPCs | mesma carga |
| Escritas de linha no banco | 1.000 parent crescentes | 1.000 counters + 1.000 entradas | 2 escritas constantes |
| Tempo SQL | 448,919 ms | 106,235 ms | 4,23x mais rápido |
| WAL efetivamente gerado | 3.104.104 bytes | 785.800 bytes | 3,95x menor |
| Payload lógico processado | 80.086.893 bytes | 158.893 bytes | 504x menor |
| Sequência final | não aplicável | 1..1000 | sem gaps e sem duplicatas |

O fixture separa explicitamente WAL real (`pg_wal_lsn_diff`) de payload lógico.
No legado, o payload soma `pg_column_size(logs)` após cada rewrite; no journal,
soma cada entrada imutável uma vez. O benchmark não afirma medir latência de rede
nem produção e sempre executa `ROLLBACK`.

## Concorrência e recovery

- O teste unitário dispara 100 appends concorrentes e observa sequência única e
  monotônica.
- O teste no PostgreSQL local disparou 8 writers paralelos com 125 appends cada.
  Todos concluíram; o mais lento levou 0,703 s.
- A projeção final continha exatamente 1.000 linhas, `min=1`, `max=1000` e 1.000
  sequências distintas.
- A limpeza do job sintético removeu todas as entradas por `ON DELETE CASCADE`.
- Snapshot com duas tentativas ignora steps obsoletos da tentativa anterior,
  seleciona o último estado do step corrente e preserva os logs na ordem global.
- Snapshot com 1.205 linhas foi recuperado em três ranges (`0..499`, `500..999`,
  `1000..1204`); um fixture com a sequência 2 ausente falhou fechado.
- Stale owner, tentativa antiga, job terminal e lease expirado foram rejeitados
  no adapter e no PostgreSQL sem avançar a sequência.
- O teste de boundary do worker avança o relógio além do lease antes de um
  callback real. O append retorna `false`; não há progress do journal, `done` ou
  erro terminal, a proposal permanece nula e o job `running` aparece em
  `findRecoverable()` para uma nova claim.
- O teste de clock skew mantém o relógio da aplicação anos atrasado enquanto o
  DB considera o lease expirado. Tanto complete quanto fail retornam sem linha;
  status permanece `running`, proposal/error ficam nulos e a lease expirada
  mantém o job elegível à recuperação.
- Um fixture com `journal_sequence=2` e apenas a sequência 1 retida lança gap
  antes do RPC: nenhum terminal é chamado, proposal permanece nula, owner/lease e
  status `running` são preservados, e nenhum evento terminal é publicado.
- Outro fixture avança o journal de 1 para 2 depois da hidratação. O RPC recebe o
  watermark 1, casa zero linhas e deixa o append concorrente no job `running`.
  Após vitória nominal, o adapter usa o snapshot já validado no retorno e não
  executa hidratação pós-commit.

## Migração e rollback

- As três migrations foram criadas pelo Supabase CLI e aplicadas no banco local.
- O backfill usa os arrays legados sem apagá-los, inclusive para jobs em voo. Um
  teste de rollout simulou writer antigo na janela pré-trigger; a reconciliação
  materializou a entrada e avançou cutover e sequência para 1.
- Um segundo teste gravou via RPC depois do cutover e via writer legado. Antes do
  downgrade, a entrada RPC não existia nos arrays. A projeção de rollback reuniu
  ambas; após dropar triggers, funções, tabela e colunas, log e step permaneceram
  nos arrays legados.
- pgTAP cobre tabela, colunas, RPCs, privilégios, append em job `running`,
  preservação dos arrays, ordem monotônica, lease/owner, retry transacional,
  complete/fail nominais e rejeição terminal por `now()` do DB.
- O rollback completo foi executado dentro de uma transação e depois revertido;
  tabela e RPC reapareceram, provando a sequência executável sem perda.

## Gates executados

- Test-first inicial: 3 falhas esperadas. QG Round 1: 10 falhas esperadas. QG
  Round 2: 4 falhas esperadas no recorte. QG Round 3: 2 falhas esperadas no
  adapter e ausência esperada do novo RPC no pgTAP. QG Round 4: 3 falhas
  esperadas no adapter e ausência esperada da assinatura com watermark no pgTAP.
- Recorte final adapter + worker: 43/43.
- Suíte Vitest integral: 634 testes passaram e 5 foram ignorados.
- pgTAP `skill_run_jobs.sql`: 46/46.
- pgTAP integral após reset local: 105/105 em 6 arquivos.
- Catálogo: 31 skills, 41 arestas, 31 full parity; espelho canônico verificado.
- Typecheck: passou.
- ESLint: passou.
- Build do servidor: passou.
- Build do frontend: passou.
- Supabase DB lint: nenhum erro de schema.
- Supabase DB advisors: nenhum finding da story; warning preexistente de índices
  duplicados em `marketing_projects`, fora da allow-list.
- `npm audit`: zero vulnerabilidades.

## Observações de ambiente

- Supabase CLI local: 2.84.2; a ferramenta informou versão mais recente, sem
  impacto nos gates executados.
- O host executou Node 25.9.0, enquanto o pacote declara Node 22.x; o aviso de
  engine não impediu testes, lint, typecheck ou builds.
- `deploy_type: none`; publicação permanece fora do escopo desta story.

## Referências técnicas verificadas

- Supabase JavaScript `range()`: offsets inclusivos e dependência de ordenação
  determinística — <https://supabase.com/docs/reference/javascript/using-modifiers-range>.
- Supabase Database Functions: `security invoker`, `search_path` e revogação de
  privilégios — <https://supabase.com/docs/guides/database/functions>.
- Supabase JavaScript `rpc()`: chamada de funções PostgreSQL com argumentos
  nomeados — <https://supabase.com/docs/reference/javascript/rpc>.
- Supabase API security: RLS para tabelas expostas e `EXECUTE` explícito para
  funções — <https://supabase.com/docs/guides/api/securing-your-api>.
