# Evidência - STORY-17.W4.4

## Escopo validado

- Selects do Briefing, incluindo `field-project.startingPoint`, computam
  `color-scheme: dark`; as opções computam fundo `rgb(18, 18, 18)` e texto
  claro no runtime local.
- A Jornada agora expõe loader, transporte (`Conectando`, `Transmissão ao
  vivo`, `Conexão degradada`), percentual, etapas concluídas/total, etapa atual,
  ETA e barra `progressbar` com `aria-valuenow` quando há dados.
- Requisitos de campo deixam de ser links de rota e abrem `FieldControl` dentro
  do item selecionado. A atualização usa `updateBriefField` e exibe
  `Salvo automaticamente.`; requisitos de artefato continuam usando a rota de
  Artefatos.

## Gates automatizados

Veredito da story neste momento: `FAIL` para fechamento. A implementação e a
suíte estão verdes, mas o piloto visual continua bloqueado pelo snapshot
inválido do projeto usado no comentário.

- Testes focados: `npx vitest run
  src/components/project-journey.test.tsx
  src/components/project-briefing.test.tsx
  src/components/project-hydration-boundary.test.tsx
  src/hooks/use-project-workspace.test.ts --config vitest.config.ts`
  — PASS, 4 arquivos, 75 testes.
- Typecheck: `npm run typecheck` — PASS.
- Lint: `npm run lint` — PASS, somente 2 avisos preexistentes de variáveis não
  usadas em `server/project-provisioning.test.ts` e
  `src/lib/human-review-timeline.test.ts`.
- Build: `npm run build` — PASS (cliente e servidor).
- `git diff --check` — PASS.

## Suíte completa

`npm test -- --reporter=dot` — PASS, 92 arquivos, 831 testes aprovados e 5
skips. O timeout transitório do catálogo de document-pack não se reproduziu
na execução final; a rodada final não deve ser usada para mascarar o bloqueio
visual do piloto.

## QA visual e bloqueio conhecido

- O Briefing foi hidratado no runtime em `http://127.0.0.1:5187` e a captura de
  viewport confirmou a superfície escura e controles legíveis. Evidência:
  `design-qa-evidence/epic-17/w4-pilot-findings/04-briefing-dark-selects.jpg`.
- A Jornada do projeto usado no comentário (`2c5addc5-3e38-4ae2-af39-526060a24214`)
  continua retornando `invalid-artifact-index` no BFF. Por isso, o painel de
  execução e o editor inline não puderam ser exercitados visualmente nessa
  instância sem adulterar o snapshot/dados públicos. O bloqueio é de dados do
  projeto piloto, não do contrato de UI testado nesta story.
