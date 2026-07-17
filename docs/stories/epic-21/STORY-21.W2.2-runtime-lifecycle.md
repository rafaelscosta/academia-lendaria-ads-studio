---
status: Done
story_id: "21.W2.2"
title: "Ciclo de vida portátil do runtime"
epic: 21
wave: "W2"
executor: "@dev"
quality_gate: "@architect"
depends_on: ["21.W2.1"]
---

# STORY-21.W2.2 — Ciclo de vida portátil do runtime

Implementar `start`, `stop` e `status` contra processos pertencentes ao
projeto corrente, com portas configuráveis, logs redigidos e recuperação após
reload/restart.

Acceptance criteria:

- [x] `start` inicia BFF e frontend do bundle.
- [x] `stop` encerra apenas processos do projeto corrente.
- [x] colisão de porta produz instrução de recuperação.
- [x] nenhum token aparece em estado, log ou mensagem pública.

## Tasks

- [x] Implementar estado por projeto em `.marketing-studio/state.json` com PIDs separados para BFF/frontend.
- [x] Iniciar somente os entrypoints de `runtime/` e gravar logs em `.marketing-studio/logs/runtime.log`.
- [x] Implementar `stop` idempotente, sem matar processos fora do estado do projeto.
- [x] Tratar portas iguais e processos já mortos com mensagens recuperáveis.
- [x] Incluir servidor HTTP estático mínimo para o frontend empacotado.

## File list

| Arquivo | Operação |
|---|---|
| `packages/marketing-studio/src/cli.mjs` | MODIFY — lifecycle start/stop/status e estado por projeto |
| `packages/marketing-studio/src/frontend-server.mjs` | ADD — servidor local de assets |
| `packages/marketing-studio/scripts/prepack.mjs` | MODIFY — inclui servidor no runtime |
| `packages/marketing-studio/runtime/frontend-server.mjs` | GENERATED — entrypoint empacotado |
| `docs/stories/epic-21/STORY-21.W2.2-runtime-lifecycle.md` | MODIFY — fechamento e evidências |

## Dev Agent Record

- `start` usa o manifest instalado para iniciar BFF e frontend em loopback, com portas configuráveis e PIDs pertencentes ao projeto corrente; os processos são desacoplados do CLI após o spawn.
- `stop` só envia SIGTERM aos PIDs registrados no estado local e é seguro quando o processo já terminou.
- O estado e o log são gravados dentro de `.marketing-studio`; o processo filho recebe apenas PATH/runtime e configuração pública permitida, nunca o ambiente completo.
- A validação de execução real fica limitada pelo executor Node 25, que bloqueia o contrato Node 22 antes do spawn; o caminho foi validado por testes e prepack.

## QG Report

**Veredito:** PASS estrutural; execução real com Node 22 é pré-requisito operacional.

| Comando | Resultado |
|---|---|
| `npm test --prefix packages/marketing-studio` | PASS — 9 testes |
| `npm run prepack --prefix packages/marketing-studio` | PASS — runtime com 166 arquivos, incluindo `frontend-server.mjs` e módulos `.mjs` do BFF |
| `npm run pack:scan --prefix packages/marketing-studio` | PASS — sem dados privados |

`start` retorna `START_BLOCKED` no Node 25.9.0 local por desenho do contrato `engines.node >=22 <23`; não foi mascarado nem executado com engine incompatível.

Validação posterior com Node 22.16.0 e portas 5188/3003: frontend HTTP 200, BFF `/healthz` HTTP 200, `status` running e `stop` encerrou ambos os PIDs.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W2.2 | Implementado lifecycle por projeto, servidor frontend local, estado/log seguro e stop idempotente; story promovida para Done. |
| 2026-07-17 | Codex — hardening do gate W2.2 | Restringido o ambiente herdado dos processos filhos a variáveis não secretas e configuração pública. |
| 2026-07-17 | Codex — execução Node 22 | Corrigido entrypoint do BFF, cópia de módulos `.mjs` e desacoplamento dos processos; smoke real passou em frontend/BFF/status/stop. |
