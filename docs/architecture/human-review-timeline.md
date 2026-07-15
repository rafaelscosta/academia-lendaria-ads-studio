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
| `failed` que exige nova revisão (`superseded`, `stale`, `hash-mismatch`) | `review.changes_requested` | `system/approval-saga` |
| outro `failed` | `review.failed` | `system/approval-saga` |

`changes_requested` não atribui uma nova decisão a uma pessoa: é a projeção
sistêmica, já comprovada pelo código seguro da saga, de que a revisão anterior
não pode prosseguir. Estados não terminais não viram eventos. Replays idênticos
são colapsados por `eventId`; a mesma identidade com conteúdo divergente invalida
o snapshot. A ordenação é `timestamp`, depois `eventId`.

## Autorização e isolamento

- O endpoint mantém o gate independente de loopback e token local.
- O cliente informa apenas `projectId`; `workspaceId` é derivado do projeto no
  backend.
- O adapter aplica obrigatoriamente `workspace_id = ...` e `project_id = ...`
  em cada página da consulta.
- `service_role` fica somente no processo backend. Nenhuma migration, grant ou
  policy RLS é alterada.
- Registro retornado fora do tenant/projeto, projeto inexistente, store
  indisponível ou contrato divergente falha fechado.

## Minimização e privacidade

A consulta seleciona apenas a identidade, estado, revisão e timestamps
necessários. O erro bruto nunca sai do adapter: somente um prefixo pertencente à
allowlist de códigos pode orientar a classificação. Planos, conteúdo da
proposta/artefato, audit event, hashes, idempotency keys, tokens, paths e logs
não fazem parte do contrato.

Antes da resposta, cada evento atravessa `central-evidence-redaction.v1`. Como
os campos restantes são identidades opacas e enums, qualquer redaction detectada
é tratada como violação da fonte e invalida o snapshot, em vez de publicar um
evento parcialmente alterado.

## Cliente e UX

O parser exige chaves exatas, enums, relações entre tipo/estado/ator, RFC 3339,
link relativo canônico, proveniência, unicidade e ordenação. A UI monta a
timeline somente depois de validar que o `journeyRef` coincide com o snapshot
W1.2 ativo. Loading, vazio e indisponibilidade são explícitos; erro nunca usa
cache nem eventos locais como fallback.

## Limites conhecidos

- Não há nome, e-mail ou identidade pessoal do revisor; o contrato preserva
  apenas a fronteira opaca que registrou a decisão.
- Não há deep link para conteúdo privado de proposta. A única referência
  autorizada aponta para a execução na jornada.
- Evolução para novos tipos exige uma fonte durável explícita e versionamento do
  contrato; inferência a partir de texto livre não é permitida.
