# Evidência - STORY-17.W4.1

## Estado inicial

- Piloto 17.W3.2: `not-completed`.
- Decisão PO: `NO_GO`.
- Causa reproduzida: `400 invalid-artifact-index` para projeto recém-criado sem
  raiz física.
- APP-17: `FAIL`; APP-19: `Draft`, não autorizada.

## Gate arquitetural

- Architect e QA/PO revisaram a fronteira independentemente.
- Opção escolhida: provisionamento mutável no BFF com prepare, raiz confinada e
  commit marker.
- Opção rejeitada: mutar o GET ou aceitar raiz ausente silenciosamente.
- Documento: `docs/architecture/project-provisioning.md`.

## Gates de implementação

### RED

- `project-provisioning.test.ts`: suíte não carrega porque o serviço ainda não
  existe.
- `project-root-provisioning.test.ts`: 2/2 falham porque a primitiva confinada
  ainda não foi exportada.
- Nenhum resultado será promovido antes dos GREENs, regressões e E2E real.
