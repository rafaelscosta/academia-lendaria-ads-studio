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

- [x] `npm install` + `init` + `doctor` passam em instalação limpa; `doctor` bloqueia corretamente no Node 25 do executor.
- [ ] `start` e reload/restart passam em Node 22.
- [ ] Pedro valida o onboarding e registra evidência.
- [x] nenhum dado real ou token entra no pacote publicado.

## Tasks

- [x] Empacotar `marketing-studio@0.1.0-alpha.2` e instalar o tarball em projeto temporário sem checkout do monorepo.
- [x] Executar `init --json`, `status --json` e `doctor --json` após instalação limpa.
- [x] Confirmar que contratos e `.env.example` são criados, sem `.env` ou secrets.
- [x] Reexecutar o pack scan e verificar que o tarball não contém caminhos privados.
- [ ] Repetir start/stop/reload com Node 22 LTS e portas livres.
- [ ] Operador Pedro Valério executar o onboarding e anexar evidência humana.

## File list

| Arquivo | Operação |
|---|---|
| `docs/stories/epic-21/STORY-21.W5.1-clean-install-pilot.md` | MODIFY — registro do piloto e bloqueios |

## Dev Agent Record

- A instalação online do tarball terminou com exit 0; `init` criou config, contratos e `.env.example`, e `status` permaneceu parado sem efeitos colaterais.
- `doctor --json` retornou exit 1 por Node 25.9.0, runtime/diagnóstico coerentes; não foi forçado start em engine incompatível.
- O pacote foi instalado fora do monorepo e o prepack/pack scan já comprovou ausência de dados privados.
- O piloto humano de Pedro e a validação real em Node 22 permanecem pendentes; não há evidência para fechá-los automaticamente.

## QG Report

**Veredito:** BLOCKED por pré-requisitos externos explícitos; automação local PASS.

| Comando | Resultado |
|---|---|
| `npm run release:check --prefix packages/marketing-studio` | PASS — 11 testes, prepack, pack scan e dry-run |
| clean install do tarball com `npm install --ignore-scripts` | PASS — projeto temporário sem monorepo |
| `npx --no-install marketing-studio init --json` | PASS |
| `npx --no-install marketing-studio status --json` | PASS — `stopped` |
| `npx --no-install marketing-studio doctor --json` | PASS como gate — exit 1 esperado por Node 25; diagnóstico redigido |
| `start/stop` em Node 22 | PENDENTE — executor atual usa Node 25.9.0 |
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
