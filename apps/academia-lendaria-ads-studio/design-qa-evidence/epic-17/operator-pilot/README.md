# Pacote do piloto humano da APP-17

Status atual: `AWAITING_HUMAN_PO_DECISION`.

A sessão humana consentida foi registrada de forma sanitizada e terminou como
`not-completed` após um blocker na Jornada. O registro usa apenas referências
opacas; não contém nome, contato, gravação, screenshot ou conteúdo privado. A
decisão do Product Owner continua `pending` e não pode ser inferida.

## Ordem humana

1. O registro sanitizado da sessão está em
   [operator-pilot.json](operator-pilot.json) e valida contra
   [operator-pilot.schema.json](operator-pilot.schema.json).
2. O PO humano revisa o blocker e preenche
   [po-decision.json](po-decision.json) conforme
   [po-decision.schema.json](po-decision.schema.json).
3. Execute `node validate-operator-pilot.mjs`. Enquanto a decisão estiver
   pendente, o resultado deve ser `AWAITING_HUMAN_PO_DECISION`; o validador só retorna
   `HUMAN_DECISION_RECORDED` quando ambos os registros humanos forem válidos.

## Limites

- Não versionar nomes, contatos, gravações, prints com dados reais, segredos,
  payloads privados ou paths absolutos.
- Não orientar o operador durante a tentativa. Qualquer ajuda invalida a
  independência e deve ser registrada literalmente no campo próprio.
- Não publicar nem mutar campanhas na Meta.
- Não alterar o epic state nesta branch; essa operação pertence ao fan-in após
  QG humano.
