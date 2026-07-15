# Recovery da jornada operacional

## Objetivo

O recovery recompõe a jornada a partir das fontes duráveis já existentes. O
Zustand, a timeline visual e o transporte SSE são projeções; nenhum deles pode
confirmar uma ação, reabrir um terminal ou autorizar retry/cancelamento sozinho.

## Fontes de autoridade

| Dado | Autoridade | Projeção local |
|---|---|---|
| ProjectBrief, artefatos e ponteiros de runs | repository tenant-scoped | Zustand |
| estado, tentativa, lease, proposta e erro do job | journal `skill_run_jobs` | `SkillRunView` |
| sequência de progresso | journal + cursor SSE | `runViews` |
| decisão humana | saga/outbox de aprovação | timeline de revisão |

Esta story não cria schema, tabela, policy, grant ou fonte de estado. A projeção
de detalhe passa a ler `status`, `attempt` e `attempts` de `skill_run_jobs` pela
policy SELECT tenant-scoped já existente; mutações continuam backend-only e o
`service_role` permanece restrito ao backend.

## Fluxo de reload

1. O workspace lê overview e detalhe pelo repository com `workspaceId` e
   `projectId` correntes.
2. `reconcileProjectRecoveryDetail` rejeita entidade estrangeira, `id` ou
   `jobId` duplicado, snapshot mais antigo e transição fora da matriz explícita.
   As únicas saídas posteriores aceitas são decisão humana
   `needs_review -> done/cancelled` na mesma tentativa `succeeded`, ou retry
   `failed -> running` em tentativa imediatamente seguinte à falha auditada.
3. Somente após a validação o detalhe substitui as projeções daquele projeto.
4. Runs `queued/running` com `jobId` durável reatam ao mesmo journal.
5. O primeiro snapshot SSE passa pelo mesmo parser do polling. Terminal é
   refletido uma única vez pelos callbacks `onDone`/`onError`.

Uma falha em qualquer passo preserva a última projeção apenas como cache visual
e apresenta erro de recovery; ela não é promovida a estado confirmado.

## Retry, cancelamento e restart

- Retry real relê o journal, exige terminal, recebe uma tentativa maior do mesmo
  `jobId` e preserva a proposta/artefatos anteriores. O array `attempts` é o
  vínculo auditável com a tentativa anterior.
- Cancelamento real relê o journal antes da ação e novamente depois. A UI só
  espelha `cancelled` quando a leitura pós-ação confirma esse terminal.
- O contrato do store devolve `{ record, transitioned }`. O worker publica
  cancelamento somente quando este executor realizou o CAS
  (`transitioned=true`); replay já cancelado e perda para outro terminal não
  geram um segundo evento.
- Restart continua usando `findRecoverable`, lease expirado e claim cercado por
  owner+attempt. Jobs terminais nunca entram no conjunto recuperável.
- O cliente mantém cursor monotônico, ignora replay e usa polling da mesma
  projeção ao degradar. Um payload estrangeiro/malformado encerra o observer.

## Invariantes fail-closed

1. `jobId` recebido deve ser exatamente o solicitado.
2. Tentativas são inteiras, únicas, ordenadas e coerentes com o estado atual.
3. `succeeded` exige proposta válida, `skillHash` e modelo.
4. Timestamp de recovery deve ser RFC 3339 civil válido.
5. `done` e `cancelled` nunca são reabertos; `needs_review` e `failed` só seguem
   as duas transições pós-execução cercadas por job, tentativa, proposta e
   artefatos ligados ao run.
6. Retry/cancelamento em modo persistente nunca dependem apenas do cache.
7. Backend indisponível, conflito ou resposta inválida permanecem erro visível.

## Fronteiras

- Sem deploy e sem alteração de banco nesta story.
- Sem segunda fonte de readiness ou timeline.
- Sem reexecução de side effect a partir do browser.
- Aprovação concorrente continua sob OCC da saga existente; conflito exige nova
  leitura/revisão e não usa last-write-wins.
