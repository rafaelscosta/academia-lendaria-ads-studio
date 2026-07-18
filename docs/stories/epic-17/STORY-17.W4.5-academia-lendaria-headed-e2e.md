---
status: ReadyForHumanPilot
story_id: "17.W4.5"
title: "Replay headed do projeto Academia Lendária pela interface"
epic: 17
wave: "W4"
parent_epic: "docs/stories/epic-17/EPIC-17-STUDENT-OPERATIONAL-JOURNEY.md"
effort: 1d
deploy_type: none
task_mode: EXECUTAR
executor: "@qa"
quality_gate: "@po"
depends_on: ["17.W4.1", "17.W4.4"]
involves_ui: true
accountable: "Rafael Costa"
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/story-17-w4-5-academia-lendaria-headed.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "apps/academia-lendaria-ads-studio/index.html"
  - "apps/academia-lendaria-ads-studio/public/favicon.svg"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.ts"
  - "apps/academia-lendaria-ads-studio/server/project-status/service.test.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts"
  - "apps/academia-lendaria-ads-studio/src/index.css"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/"
  - "docs/stories/epic-17/STORY-17.W4.5-academia-lendaria-headed-e2e.md"
  - "docs/stories/epic-17/evidence/STORY-17.W4.5.md"
---

# STORY-17.W4.5 - Replay headed do projeto Academia Lendária pela interface

## Story

**Como** operador Pedro Valério
**Quero** acompanhar a importação e abertura do projeto Academia Lendária em
um navegador visível
**Para** provar o fluxo que eu faria sem alterar a fonte original, mascarar
lacunas ou publicar em uma plataforma de anúncios.

## Escopo

O runner parte de um banco local descartável, cria o primeiro operador pela
interface, importa um ProjectBrief derivado dos artefatos de
`projetos/academia-lendaria`, copia esses artefatos para uma raiz temporária
somente para intake, abre a Jornada e cria uma campanha `draft`. O navegador
headed é o mesmo fluxo de UI usado pelo E2E automatizado; consultas de banco
servem apenas para asserções pós-condição.

## Acceptance Criteria

1. A fonte fornecida por `E2E_PROJECT_ROOT` é lida somente para gerar hashes;
   nenhum arquivo da fonte original é removido ou alterado.
2. O operador e o workspace são criados pela UI; não há seed de usuário,
   projeto ou briefing no banco antes da jornada.
3. O briefing importado preserva o nome, oferta, materiais e lacunas do
   projeto, com proveniência portátil e sem path absoluto na evidência.
4. O intake pela UI reconcilia todos os arquivos permitidos da cópia
   temporária por SHA-256 e não aceita segredo, symlink ou extensão proibida.
5. A Jornada responde `200`, expõe `readOnly: true`, não mostra
   `Jornada indisponível` e mantém a próxima skill após reload.
6. A campanha criada pela interface permanece `draft`; nenhuma request ou log
   de publicação para Meta/Facebook é observado.
7. Logout/login, novo BrowserContext e restart do launcher preservam projeto,
   briefing, intake e campanha.
8. Desktop `1440x1000` e mobile `390x844` passam sem erro de console, page
   error, falha de rede, overflow horizontal ou sobreposição visível.
9. O relatório sanitizado registra fonte, hashes, projectId opaco, viewports e
   resultado; não registra e-mail, senha, conteúdo bruto do operador ou path
   absoluto.

## Tasks

- [x] Materializar a story e os gates do cenário adicional.
- [x] Implementar o runner headed com fonte configurável e cópia descartável.
- [x] Gerar/importar o ProjectBrief e reconciliar o intake pela UI.
- [x] Provar Jornada, campanha draft, reload, logout/login, novo contexto e
  restart do launcher.
- [x] Validar segurança, privacidade, layout e evidência em desktop e mobile.
- [x] Registrar o resultado da sessão e liberar a story para piloto humano.

## Stop Conditions

- Fonte ausente, symlink, segredo ou hash divergente.
- Runtime compartilhado ou sessão ativa fora da posse do runner.
- Qualquer escrita na fonte original ou mutação Meta/Facebook.
- Projeto ativo sem raiz física/ProjectBrief válido.
- Evidência com PII, segredo ou path absoluto.
- Falha de UI que exija intervenção manual para fazer o teste passar.

## Operação

```bash
E2E_PROJECT_ROOT=/Users/rafaelcosta/Projects/cohort-de-marketing-main/projetos/academia-lendaria \
E2E_HEADLESS=0 \
npm run test:e2e:academia-lendaria-headed
```

`E2E_HEADLESS=0` deixa o navegador visível; omitir a variável usa Chromium
headless para CI. O runtime e a cópia de intake são sempre descartáveis.

## Resultado atual

O replay isolado passou em modo headed (`E2E_HEADLESS=0`, `slowMo=20`) e em
modo headless: criação pela UI, importação, intake de `63/63` arquivos por
hash, Jornada `200` com `readOnly: true`, campanha `draft`, reload,
logout/login, novo BrowserContext, restart do launcher e capturas desktop/mobile.
Console, page errors, falhas de rede, respostas ruins, requests Meta/Facebook,
overflow e sobreposição ficaram vazios. A fonte original permaneceu somente
leitura e a evidência foi sanitizada. A story está `ReadyForHumanPilot`; o único
passo restante é a sessão independente de piloto humano com Pedro Valério.
Detalhes e evidência estão em `docs/stories/epic-17/evidence/STORY-17.W4.5.md`.

## File List

- `apps/academia-lendaria-ads-studio/e2e/story-17-w4-5-academia-lendaria-headed.mjs`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/`
- `apps/academia-lendaria-ads-studio/index.html`
- `apps/academia-lendaria-ads-studio/public/favicon.svg`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `docs/stories/epic-17/STORY-17.W4.5-academia-lendaria-headed-e2e.md`
- `docs/stories/epic-17/evidence/STORY-17.W4.5.md`
