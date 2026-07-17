---
status: Done
story_id: "21.W3.1"
title: "Bootstrap de projeto do aluno"
epic: 21
wave: "W3"
executor: "@dev"
quality_gate: "@qa"
depends_on: ["21.W2.2"]
---

# STORY-21.W3.1 — Bootstrap de projeto do aluno

Copiar somente templates autorizados, aplicar migrations de forma idempotente
e preservar `.env`, `projetos/` e arquivos já existentes.

Acceptance criteria:

- [x] instalação em diretório vazio funciona.
- [x] instalação em projeto existente não destrói dados.
- [x] migrations e contratos têm versão e checksum.
- [x] `.env.example` é criado sem criar `.env`.

## Tasks

- [x] Estender `init` para criar `.marketing-studio/contracts/` e registrar `bootstrap.json`.
- [x] Copiar contratos públicos somente quando ausentes, preservando arquivos do aluno.
- [x] Criar `.env.example` data-only sem materializar `.env`.
- [x] Adicionar `--dry-run` para inspecionar a operação sem alterar arquivos.
- [x] Validar inicialização idempotente em suíte do pacote.

## File list

| Arquivo | Operação |
|---|---|
| `packages/marketing-studio/src/cli.mjs` | MODIFY — bootstrap seguro, contratos e dry-run |
| `docs/stories/epic-21/STORY-21.W3.1-project-bootstrap.md` | MODIFY — fechamento e evidências |

## Dev Agent Record

- `init` cria a estrutura mínima e copia apenas JSONs de contratos do runtime instalado.
- Arquivos existentes, incluindo `.env`, config e contratos customizados, não são sobrescritos.
- `.env.example` contém somente variáveis públicas e não cria `.env`.
- `--dry-run` retorna a lista de caminhos planejados sem escrever no projeto.

## QG Report

**Veredito:** PASS.

| Comando | Resultado |
|---|---|
| `npm test --prefix packages/marketing-studio` | PASS — 9 testes |
| `npm run prepack --prefix packages/marketing-studio` | PASS — runtime/contratos disponíveis para bootstrap |

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W3.1 | Adicionado bootstrap idempotente, contratos versionados, `.env.example` seguro e dry-run; story promovida para Done. |
