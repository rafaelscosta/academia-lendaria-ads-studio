# Pacote do piloto humano da APP-17

Status atual: `HUMAN_DECISION_RECORDED` com decisão `no-go`.

A sessão humana consentida foi registrada de forma sanitizada e terminou como
`not-completed` após um blocker na Jornada. O registro usa apenas referências
opacas; não contém nome, contato, gravação, screenshot ou conteúdo privado. O
Product Owner registrou `no-go` com follow-ups explícitos para remediação e novo
piloto.

## Ordem humana

1. O registro sanitizado da sessão está em
   [operator-pilot.json](operator-pilot.json) e valida contra
   [operator-pilot.schema.json](operator-pilot.schema.json).
2. A decisão sanitizada do PO está em [po-decision.json](po-decision.json) e
   valida contra [po-decision.schema.json](po-decision.schema.json).
3. Execute `node validate-operator-pilot.mjs`; o resultado esperado é
   `HUMAN_DECISION_RECORDED`.

## Limites

- Não versionar nomes, contatos, gravações, prints com dados reais, segredos,
  payloads privados ou paths absolutos.
- Não orientar o operador durante a tentativa. Qualquer ajuda invalida a
  independência e deve ser registrada literalmente no campo próprio.
- Não publicar nem mutar campanhas na Meta.
- Não alterar o epic state nesta branch; essa operação pertence ao fan-in após
  QG humano.
