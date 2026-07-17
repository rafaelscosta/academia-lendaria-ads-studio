---
status: Blocked
story_id: "21.W5.1"
title: "E2E de instalação limpa e piloto Pedro"
epic: 21
wave: "W5"
executor: "@qa"
quality_gate: "@devops"
depends_on: ["21.W4.1"]
---

# STORY-21.W5.1 — E2E de instalação limpa e piloto Pedro

Provar o fluxo completo com projeto vazio e com um projeto real autorizado,
incluindo upgrade, recuperação de falha e rollback.

Acceptance criteria:

- [x] `npm install` + `init` + `doctor` passam em instalação limpa.
- [x] `start`/`status`/`stop` passam em Node 22 com portas livres; reload/restart do processo humano ainda não foi observado.
- [ ] Pedro valida o onboarding e registra evidência.
- [x] nenhum dado real ou token entra no pacote publicado.

## Tasks

- [x] Empacotar `marketing-studio@0.1.0-alpha.2` e instalar o tarball em projeto temporário sem checkout do monorepo.
- [x] Executar `init --json`, `status --json` e `doctor --json` após instalação limpa.
- [x] Confirmar que contratos e `.env.example` são criados, sem `.env` ou secrets.
- [x] Reexecutar o pack scan e verificar que o tarball não contém caminhos privados.
- [x] Repetir start/stop com Node 22 LTS e portas livres.
- [ ] Operador Pedro Valério executar o onboarding e anexar evidência humana.

## File list

| Arquivo | Operação |
|---|---|
| `docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md` | MODIFY — registro do piloto e bloqueios |

## Dev Agent Record

- A instalação online do tarball terminou com exit 0; `init` criou config, contratos e `.env.example`, e `status` permaneceu parado sem efeitos colaterais.
- `doctor --json` retornou exit 1 por Node 25.9.0 no primeiro executor; a mesma instalação foi revalidada com Node 22.16.0 e portas livres.
- O smoke Node 22 retornou frontend HTTP 200, BFF `/healthz` HTTP 200, estado running e stop dos dois PIDs.
- O pacote foi instalado fora do monorepo e o prepack/pack scan já comprovou ausência de dados privados.
- O piloto humano de Pedro e a validação real em Node 22 permanecem pendentes; não há evidência para fechá-los automaticamente.

## QG Report

**Veredito:** BLOCKED somente pelo piloto humano de Pedro; automação Node 22 PASS.

| Comando | Resultado |
|---|---|
| `npm run release:check --prefix packages/marketing-studio` | PASS — 11 testes, prepack, pack scan e dry-run |
| clean install do tarball com `npm install --ignore-scripts` | PASS — projeto temporário sem monorepo |
| `npx --no-install marketing-studio init --json` | PASS |
| `npx --no-install marketing-studio status --json` | PASS — `stopped` |
| `npx --no-install marketing-studio doctor --json` | PASS — Node 22, runtime e portas livres prontos |
| `start/status/stop` em Node 22 | PASS — frontend 200, BFF `/healthz` 200, ambos os PIDs encerrados |
| onboarding de Pedro Valério | PENDENTE — requer operador e evidência humana |

### Próxima ação segura

Executar em uma máquina com Node 22 LTS:

```bash
npx marketing-studio init
npx marketing-studio doctor
npx marketing-studio start --no-browser
npx marketing-studio status
npx marketing-studio stop
```

Depois, Pedro deve registrar a evidência do onboarding e liberar o gate W5.

## Change Log

| Data | Agente | Mudança |
|---|---|---|
| 2026-07-17 | Codex — executor do gate W5 | Executado clean install E2E do tarball e gates de segurança; story marcada Blocked somente pelos pré-requisitos Node 22 e validação humana de Pedro. |
