# GATE-0 - Companion privado de consolidação

## Status

Conditional Pass local em 2026-07-14. O documento e a evidência canônicos estão
no repositório público em `docs/stories/gate-0/`. A baseline privada integrada
é `wave/gate-0/private-baseline` em `4c4f865`; publicação segue bloqueada.

## Baseline observado em 2026-07-14

- `main` local em `44b8548`, com Story 16.W1.1.
- `origin/main` em `90a4897`, com catálogo dinâmico e Creative Factory 2.2.1.
- PR #6 aberto com planos 001, 002, 003, 005 e quality gate 006.
- `plans/README.md` marca 001-005 como concluídos e 006 bloqueado por billing.
- Checkout contém mudanças não rastreadas que pertencem ao operador.

## Checklist privado

- [x] Atualizar refs e confirmar cobertura de PR antes de editar.
- [x] Criar worktree segura a partir do baseline aprovado.
- [x] Reconciliar Story 16.W1.1 com os três commits remotos sem perder capacidade.
- [x] Atualizar a base do PR #6 em branch local e reexecutar gates locais equivalentes.
- [x] Registrar exceção explícita para o blocker externo de CI.
- [x] Confirmar estados e evidências dos Epics 8-16.
- [x] Registrar SHA integrado no `gate-0-state.json` do repositório público.

## Stop conditions

- Necessidade de reset destrutivo do checkout canônico.
- Novo PR cobrindo integralmente a reconciliação.
- Regressão de paridade CLI/Painel, catálogo dinâmico ou login local.
- Push, merge, alteração de billing ou fechamento de PR sem autoridade DevOps.

## Gate de saída

APP-17 e APP-18 estão liberadas somente para execução local sobre `4c4f865`, pela
exceção escrita do Gate 0. APP-19 depende ainda do contrato público da Aula 4.
Push, PR, merge e release permanecem fora desta exceção.
