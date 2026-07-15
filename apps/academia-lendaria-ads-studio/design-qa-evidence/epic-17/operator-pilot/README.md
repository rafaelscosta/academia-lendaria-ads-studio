# Pacote do piloto humano da APP-17

Status do pacote: `READY_FOR_HUMAN_PILOT`.

Esse status significa apenas que contratos, materiais e validações automáticas
estão preparados. A sessão humana e a decisão do Product Owner continuam
`NOT_RUN`; este diretório não contém participante, consentimento assinado,
sessão, horários, tempos, achados ou decisão preenchidos.

## Ordem humana

1. O responsável humano seleciona um operador-alvo sem registrar sua identidade
   pessoal no repositório.
2. O observador lê [consent-script.md](consent-script.md) e obtém consentimento
   fora do Git.
3. O observador segue [observer-checklist.md](observer-checklist.md) e o operador
   usa somente [session-runbook.md](session-runbook.md).
4. Depois da sessão, uma pessoa autorizada sanitiza e preenche
   [operator-pilot.json](operator-pilot.json), validando-o contra
   [operator-pilot.schema.json](operator-pilot.schema.json).
5. Somente após uma sessão `completed`, o PO humano preenche
   [po-decision.json](po-decision.json) conforme
   [po-decision.schema.json](po-decision.schema.json).
6. Execute `node validate-operator-pilot.mjs`. O validador só retorna
   `HUMAN_DECISION_RECORDED` quando ambos os registros humanos forem válidos.

## Limites

- Não versionar nomes, contatos, gravações, prints com dados reais, segredos,
  payloads privados ou paths absolutos.
- Não orientar o operador durante a tentativa. Qualquer ajuda invalida a
  independência e deve ser registrada literalmente no campo próprio.
- Não publicar nem mutar campanhas na Meta.
- Não alterar o epic state nesta branch; essa operação pertence ao fan-in após
  QG humano.
