---
status: Done
story_id: "21.W1.1"
title: "Manifesto npm e CLI de bootstrap"
epic: 21
wave: "W1"
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
accountable: "Pedro Valério"
repo_target: "packages/marketing-studio"
depends_on: []
file_scope: exclusive
touched_paths:
  - "packages/marketing-studio/package.json"
  - "packages/marketing-studio/bin/marketing-studio.mjs"
  - "packages/marketing-studio/src/cli.mjs"
  - "packages/marketing-studio/src/cli.test.mjs"
  - "packages/marketing-studio/README.md"
  - "docs/architecture/marketing-studio-npm-distribution.md"
  - "docs/stories/epic-21/EPIC-21-NPM-MARKETING-STUDIO.md"
---

# STORY-21.W1.1 — Manifesto npm e CLI de bootstrap

## User story

Como aluno, quero instalar o Marketing Studio como uma dependência npm e
inicializar meu projeto com um comando explícito, para não precisar clonar o
monorepo nem copiar arquivos manualmente.

## Acceptance criteria

- [x] O pacote possui nome, versão, `bin` e `engines.node` declarados.
- [x] `init` cria `.marketing-studio/config.json` e `projetos/` sem sobrescrever arquivos.
- [x] `doctor` retorna diagnóstico legível e código de saída não-zero quando o projeto não está pronto.
- [x] `status` é somente leitura e funciona antes e depois de `init`.
- [x] O pacote não executa `postinstall` destrutivo.
- [x] Testes cobrem projeto vazio, configuração existente, `--json` e Node incompatível.

## Tasks

- [x] Inspecionar o manifesto, o binário, o CLI e a suíte de testes do pacote.
- [x] Executar `npm test --prefix packages/marketing-studio`.
- [x] Executar o pack em modo dry-run e conferir o conteúdo do artefato.
- [x] Repetir o smoke test em instalação limpa, sem rede e sem scripts de instalação.
- [x] Registrar o resultado do quality gate e os limites conhecidos sem ampliar o escopo para W2+.

## Residual explícito

O runtime compilado e o comando `start` portátil pertencem às stories W2. O
CLI desta story falha de forma explícita quando o bundle ainda não foi
materializado; ele não inicia um servidor falso nem recorre ao monorepo por
acidente.

## File list

| Arquivo | Operação |
|---|---|
| `packages/marketing-studio/package.json` | ADD — manifesto verificado |
| `packages/marketing-studio/bin/marketing-studio.mjs` | ADD — launcher verificado |
| `packages/marketing-studio/src/cli.mjs` | ADD — contrato do CLI verificado |
| `packages/marketing-studio/src/cli.test.mjs` | ADD — cobertura verificada |
| `packages/marketing-studio/README.md` | ADD — uso e limites documentados |
| `docs/architecture/marketing-studio-npm-distribution.md` | ADD — arquitetura verificada |
| `docs/stories/epic-21/EPIC-21-NPM-MARKETING-STUDIO.md` | ADD — plano do epic verificado |
| `docs/stories/epic-21/STORY-21.W1.1-npm-cli-bootstrap.md` | MODIFY — fechamento e evidências desta validação |

## Dev Agent Record

### Validação de fechamento W1

- O pacote foi inspecionado sem alterações de implementação nesta rodada. O
  contrato observado mantém `init`, `doctor`, `status` e `stop` idempotentes;
  `start` falha explicitamente enquanto o runtime, reservado à W2, não existe.
- A suíte passou com 5 testes, incluindo projeto vazio, configuração existente,
  saída `--json`, Node incompatível e bloqueio explícito de `start`.
- O pack local não contém `postinstall`, `node_modules`, `runtime/` ou arquivos
  de projeto. O dry-run listou somente `README.md`, `bin/marketing-studio.mjs`,
  `package.json`, `src/cli.mjs` e `src/cli.test.mjs`.
- O smoke test em diretório temporário instalou o tarball com
  `--offline --ignore-scripts`; `status` funcionou antes/depois de `init`, e o
  `doctor` retornou código 1 pelos bloqueios esperados de Node 25 e runtime
  ausente. O aviso `EBADENGINE` é esperado porque o ambiente da validação usa
  Node 25.9.0 e o pacote exige Node 22.x.

## QG Report

**Veredito:** PASS para a W1, com uma observação de invocação do npm registrada
abaixo.

| Comando | Resultado |
|---|---|
| `npm test --prefix packages/marketing-studio` | PASS — 5 testes, 5 aprovados, 0 falhas |
| `npm pack --dry-run --prefix packages/marketing-studio` | A invocação exata retornou `ENOENT` no npm 11.12.1 porque a raiz do checkout não possui `package.json` e essa forma de `pack` não aplicou o `--prefix` |
| `cd packages/marketing-studio && npm pack --dry-run` | PASS — 5 arquivos, 4.6 kB compactados, 14.0 kB descompactados |
| Smoke de instalação limpa sem rede (`npm install --offline --ignore-scripts`) | PASS — tarball instalado em diretório temporário; `status` antes/depois de `init` e `init` passaram; `doctor` saiu 1 conforme o contrato |

A falha da variante com `--prefix` é uma limitação da invocação do npm no
ambiente, não uma falha do pacote: o mesmo `npm pack --dry-run` executado no
diretório do pacote passou e o tarball foi instalado offline com sucesso.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W1 | Executados testes, pack dry-run, inspeção de conteúdo e smoke de instalação limpa sem rede; registrados os resultados e a observação de `--prefix`. Story promovida de `In progress` para `Done`. |
