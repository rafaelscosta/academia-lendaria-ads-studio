# Evidência - STORY-17.W4.3

## Achado do piloto

- A lista de projetos só oferecia abrir; não havia arquivar/remover.
- Hard delete foi rejeitado: o banco cascateia relações, mas o worker não possui
  uma operação governada equivalente para a raiz física.
- Captura inicial: `design-qa-evidence/epic-17/w4-pilot-findings/02-project-list-no-delete.png`.

## Gates

- Implementação: concluída como soft archive (`status='archived'`), sem hard
  delete e sem chamada de filesystem.
- UI: confirmação, cancelamento, retry, `Tab`, `Shift+Tab`, `Escape`, fundo
  inerte e restauração de foco cobertos por teste; runtime real conferido sem
  arquivar nenhum projeto do operador.
- Controller/store: archive serializado por projeto; briefing, planos, painéis
  e artefatos aceitos são drenados antes do status final. Falhas são isoladas
  por chave, somente a unidade falha é reagendada e nenhuma revisão irmã é
  duplicada. Corridas local-id -> durable-id também estão cobertas.
- pgTAP: 5/5 PASS para privilégios e preservação do domínio.
- E2E: `npx tsx --tsconfig tsconfig.app.json e2e/story-17-w4-3-project-archival.mjs`
  PASS em Supabase local real: archive -> reload, fallback do seletor, raiz e
  arquivo preservados, `DELETE` negado ao JWT comum.
- Suíte completa: 826 testes passando, 5 skips declarados. Typecheck, build
  client e build server: PASS.
- Capturas finais: `04-project-archive-action.png` e
  `05-project-archive-confirmation.png`.
