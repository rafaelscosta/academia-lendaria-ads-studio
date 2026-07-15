# Evidência - STORY-18.W1.3

## Escopo validado

Execução local sobre `9689271`, em worktree isolado, sem push, PR, merge ou
deploy. O PR #6 aberto trata do gate de qualidade geral e não cobre esta story.
Todos os dados usados abaixo são sintéticos e agregados.

## Arquitetura validada

- `skill_run_job_journal` é append-only, possui chave `(job_id, sequence)` e
  índice de projeção por job, tentativa e sequência.
- `append_skill_run_job_journal` aloca a sequência atualizando um contador
  constante no parent sob row lock e insere a entrada na mesma transação.
- A função é `security invoker`; `anon` e `authenticated` não possuem acesso à
  tabela nem `EXECUTE`. Somente o backend `service_role` recebe acesso.
- `get`, `view` e recovery derivam logs em ordem e o último estado de cada step
  na tentativa corrente. Transições de estado não reescrevem steps/logs.
- Retry terminal->queued grava o evento de auditoria por trigger na mesma
  transação do CAS. Ownership, lease e guards terminais existentes não mudaram.

## Baseline e comparação

Medição local no PostgreSQL do Supabase com 1.000 logs sintéticos de tamanho
constante:

| Métrica | Array legado | Journal append-only | Resultado |
|---|---:|---:|---:|
| Chamadas do adapter por log | 2 (read + update) | 1 RPC | 50% menos round-trips |
| Escritas de linha no banco | 1 parent crescente | 1 counter + 1 entrada | 2 escritas constantes |
| Tempo SQL de 1.000 logs | 458,064 ms | 69,491 ms | 6,59x mais rápido |
| Bytes cumulativos reescritos | 80.086.893 | 190.893 | 419,5x menor |
| Sequência final | não aplicável | 1..1000 | sem gaps e sem duplicatas |

O valor do journal soma o tamanho de cada entrada com 32 bytes conservadores de
overhead por linha. O legado soma `pg_column_size(logs)` após cada reescrita do
array completo. A transação de benchmark foi revertida ao final.

## Concorrência e recovery

- O teste unitário dispara 100 appends concorrentes e observa sequência única e
  monotônica.
- O teste no PostgreSQL local disparou 8 writers paralelos com 125 appends cada.
  Todos concluíram; o mais lento levou 0,725 s.
- A projeção final continha exatamente 1.000 linhas, `min=1`, `max=1000` e 1.000
  sequências distintas.
- A limpeza do job sintético removeu todas as entradas por `ON DELETE CASCADE`.
- Snapshot com duas tentativas ignora steps obsoletos da tentativa anterior,
  seleciona o último estado do step corrente e preserva os logs na ordem global.

## Migração e rollback

- A migration foi criada pelo Supabase CLI e aplicada no banco local.
- O backfill usa os arrays legados sem apagá-los, inclusive para jobs em voo.
- pgTAP cobre tabela, coluna, função, privilégios, append em job `running`,
  preservação dos arrays, ordem monotônica, lease/owner e retry transacional.
- O rollback documentado foi executado dentro de uma transação: trigger, funções,
  tabela e coluna foram removidos e a transação revertida. Após o `ROLLBACK`,
  tabela e coluna continuaram presentes, provando que a sequência de reversão é
  executável sem perda dos arrays legados.

## Gates executados

- Test-first: 3 falhas esperadas antes da implementação; 13/13 no recorte final.
- Suíte Vitest integral: 619 testes passaram e 5 foram ignorados.
- pgTAP `skill_run_jobs.sql`: 18/18.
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
