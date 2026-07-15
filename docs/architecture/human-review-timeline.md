# Timeline de revisão humana

## Decisão

`HumanReviewTimeline` é uma projeção de leitura, não um novo journal. A fonte
durável continua sendo `artifact_approval_outbox`; a jornada e o readiness
continuam sendo o snapshot público imutável de `17.W1.2`.

```text
projeto resolvido no backend
  -> artifact_approval_outbox (workspace_id + project_id)
  -> projeção terminal mínima + policy central de privacidade
  -> GET /api/local/projects/:projectId/review-timeline
  -> parser cliente estrito
  -> ProjectActivity dentro da jornada W1.2
```

## Contrato público

O envelope `human-review-timeline-v1` é `readOnly: true`, referencia
`project-journey-v1` na release `cohort-de-marketing@ff1e014` e contém somente
eventos terminais. Cada evento expõe identidade determinística, tipo, estado,
ator opaco, timestamp RFC 3339, revisão, IDs do projeto e da execução, link
relativo para a execução e proveniência mínima.

| Condição durável | Tipo projetado | Ator opaco |
|---|---|---|
| `approve` + `done` | `review.approved` | `human/local-review-boundary` |
| `reject` + `rejected` | `review.rejected` | `human/local-review-boundary` |
| decisão terminal `failed` | `review.failed` | `system/approval-saga` |

A fonte atual não possui um evento estruturado de `changes_requested` nem um
estado estruturado de `superseded`. Portanto, falhas, inclusive supersessão ou
staleness registradas internamente, permanecem no tipo neutro `review.failed`.
Texto de erro não é consultado nem usado para inventar ação ou ator. Um novo tipo
só poderá existir quando houver um evento autoritativo versionado na fonte.

A matriz terminal é fechada: aprovação concluída exige outcome de materialização,
rejeição exige `outcome: rejected`, e falha aceita somente outcomes compatíveis
com o ramo da decisão. Combinação incoerente invalida o snapshot inteiro, sem
omitir silenciosamente o registro. Estados não terminais válidos não viram
eventos. Replays idênticos são colapsados por `eventId`; a mesma identidade com
conteúdo divergente invalida o snapshot. Um parser compartilhado valida o
calendário gregoriano, anos bissextos, hora e offset do RFC 3339, preserva o
léxico recebido e calcula o instante exato em nanossegundos sem normalização por
`Date`. A ordenação usa esse instante exato e depois `eventId`, inclusive para
frações submilissegundo e offsets equivalentes.

## Autorização e isolamento

- O endpoint mantém o gate independente de loopback e token local.
- O cliente informa `projectId` e pode informar a seleção opcional `run`;
  `workspaceId` é sempre derivado do projeto no backend.
- O adapter aplica obrigatoriamente `workspace_id = ...` e `project_id = ...`
  em cada página da consulta.
- `service_role` fica somente no processo backend. Nenhuma migration, grant ou
  policy RLS é alterada.
- Registro retornado fora do tenant/projeto, projeto inexistente, store
  indisponível ou contrato divergente falha fechado.
- Quando `run` está presente, o backend exige que a execução pertença aos eventos
  terminais projetados e visíveis para o projeto/workspace correntes. Execução
  desconhecida ou estrangeira não produz contexto parcial.

## Minimização e privacidade

A consulta seleciona apenas identidade, decisão, estado, outcome, revisão e
`updated_at`. Nem `error` nem `created_at` são consultados. Planos, conteúdo da
proposta/artefato, audit event, hashes, idempotency keys, tokens, paths e logs
não fazem parte do contrato.

Antes da resposta, cada evento atravessa `central-evidence-redaction.v1`. Como
os campos restantes são identidades opacas e enums, qualquer redaction detectada
é tratada como violação da fonte e invalida o snapshot, em vez de publicar um
evento parcialmente alterado.

## Cliente e UX

O parser recebe o `projectId` esperado e exige chaves exatas, enums, projeto,
relações entre tipo/estado/ator, coerência entre `eventId` e proveniência, RFC
3339 civil estrito, link relativo canônico, unicidade e ordenação pelo instante
exato. A UI monta a
timeline somente depois de validar que o `journeyRef` coincide com o snapshot
W1.2 ativo. Uma jornada válida e concluída (`nextSkill: null`) continua exibindo
mapa e timeline; somente falha do contrato torna a área indisponível. Loading,
vazio e indisponibilidade são explícitos; erro nunca usa cache nem eventos locais
como fallback.

O deep link `?run=...` seleciona somente a revisão correspondente na timeline
autorizada e mostra estado, revisão e ID da execução. Ele não altera a skill da
jornada. Uma seleção que não pertença à projeção corrente exibe indisponibilidade
explícita, preservando o mapa autoritativo.

## Limites conhecidos

- Não há nome, e-mail ou identidade pessoal do revisor; o contrato preserva
  apenas a fronteira opaca que registrou a decisão.
- Não há deep link para conteúdo privado de proposta. A única referência
  autorizada aponta para a execução na jornada.
- Evolução para novos tipos exige uma fonte durável explícita e versionamento do
  contrato; inferência a partir de texto livre não é permitida.
