# Planos de Implementacao

Gerados pela skill `improve` em 2026-07-12 contra o commit privado `f5622a4` e o commit publico `d831ea3`. Execute na ordem abaixo, salvo quando as dependencias indicarem o contrario. Cada executor deve ler o plano inteiro, respeitar os STOP conditions e atualizar sua linha ao terminar.

## Ordem de execucao e status

| Plano | Titulo | Repositorio | Prioridade | Esforco | Depende de | Status |
|---|---|---|---|---|---|---|
| 001 | Tornar cancelamento e conclusao de jobs linearizaveis | privado | P1 | M | - | DONE |
| 002 | Promover lotes criativos como bundle atomico | privado | P1 | M | 001 | DONE |
| 003 | Vincular manifesto criativo ao projeto autoritativo | privado | P1 | S | 002 | DONE |
| 004 | Fechar o adapter Meta publico em read-only | `marketingLendario/cohort-de-marketing` | P1 | M | - | DONE (ver `plans/004-enforce-meta-read-only-boundary.md` no repo publico) |
| 005 | Retirar tRPC e jobs SSE legados da superficie HTTP | privado | P1 | M | 001 | DONE |
| 006 | Instalar quality gate continuo no repositorio privado | privado | P1 | M | 001, 002, 003, 005 | BLOCKED: GitHub Actions billing |

Status permitidos: `TODO`, `IN PROGRESS`, `DONE`, `BLOCKED: <motivo>` ou `REJECTED: <motivo>`.

## Dependencias

- O plano 001 vem primeiro porque define as transicoes terminais usadas por todos os jobs duraveis.
- O plano 002 precede o 003 porque ambos alteram o contrato de promocao e os mesmos testes da Creative Factory.
- O plano 004 pertence ao repositorio publico e pode ser executado em paralelo com 001-003.
- O plano 005 depende apenas do contrato de jobs estabilizado por 001; ele remove uma familia HTTP legada, sem apagar seus modulos internos.
- O plano 006 deve ser o ultimo no repo privado para que o primeiro baseline de CI ja contenha todas as regressoes novas.

## Achados considerados e nao planejados nesta rodada

- Hidratar o workspace em consultas por projeto: valido, mas ficou para uma rodada de performance posterior.
- Reescrita crescente do journal de logs/steps: valido, mas deve ser planejado depois da corretude terminal do plano 001.
- Polling simultaneo ao SSE: valido e de baixo risco, adiado por ter impacto menor.
- Drift das duas copias do briefing e documentacao ONLINE/local-first: validos, mas fora da selecao 1-6 aprovada.
- Token local recuperavel por processos do mesmo usuario: rejeitado como vulnerabilidade isolada neste modelo local-first; o token nao pretende ser sandbox contra processos locais com a mesma identidade do operador.
- Persistencia de input/proposal no journal: comportamento deliberado para recuperacao e auditoria; requer politica de retencao antes de qualquer reducao.
