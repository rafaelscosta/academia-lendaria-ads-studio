# Evidência — STORY-17.W4.5

## Execução realizada

- Fonte: `/Users/rafaelcosta/Projects/cohort-de-marketing-main/projetos/academia-lendaria`.
- Checkout e banco: descartáveis, com Supabase, BFF e Vite em portas isoladas
  (`5204`/`3324`); o runtime do usuário em `5187` não foi interrompido.
- Operador criado pela interface: `Pedro Valério` (identidade sintética de
  teste, sem dados reais).
- Execução headed reproduzível:

  ```bash
  E2E_PROJECT_ROOT=/Users/rafaelcosta/Projects/cohort-de-marketing-main/projetos/academia-lendaria \
  E2E_HEADLESS=0 E2E_SLOW_MO_MS=20 \
  npm run test:e2e:academia-lendaria-headed
  ```

- A mesma suíte também passou em Chromium headless para a verificação de CI.

## Gates atendidos

- 63 arquivos permitidos foram lidos somente para hash; a fonte original não
  foi escrita e a cópia temporária de intake foi removida no cleanup.
- Primeiro acesso, operador, workspace e projeto foram criados pela UI; não
  houve seed de usuário, projeto ou briefing antes da jornada.
- O ProjectBrief derivado preservou nome, oferta, materiais e lacunas, com
  proveniência portátil e sem caminho absoluto na evidência.
- O provisionamento de um novo slug passou pelo mesmo saga transacional da
  criação de projeto, deixando a raiz física confinada e o commit marker
  prontos antes da navegação.
- O intake reconciliou `63/63` arquivos por SHA-256, rejeitando segredos,
  symlinks e extensões fora do escopo.
- A Jornada respondeu `200`, expôs `readOnly: true`, não mostrou
  `Jornada indisponível` e preservou a próxima skill depois de reload.
- A campanha criada pela UI permaneceu `draft`; não houve request ou log de
  publicação para Meta/Facebook.
- Logout/login, novo BrowserContext e restart do launcher preservaram projeto,
  briefing, intake e campanha.
- Desktop `1440x1000` e mobile `390x844` passaram sem erro de console, page
  error, falha de rede, resposta ruim, overflow horizontal ou sobreposição
  visível. O detector considera o recorte real dos contêineres com scroll, sem
  confundir conteúdo horizontalmente rolável com colisão do painel fixo.
- A evidência sanitizada não contém e-mail, senha, entrada bruta do operador,
  caminho absoluto, `@e2e.local` ou senha sintética.

## Verificações do repositório

- `npm test`: `92` arquivos passaram, `836` testes passaram e `5` foram
  pulados por contratos já marcados como skip.
- `npm run typecheck`: passou, incluindo geração e validação do catálogo de
  `31` skills.
- `npm run lint`: passou com dois warnings de variáveis não usadas em testes
  preexistentes; nenhum erro.
- Testes focados do provisionamento/status: `50/50` passaram.

## Resultado

`PASS` — `63/63` arquivos, Jornada `200`, `readOnly: true`, campanha `draft`,
headed e headless verdes, sem falhas de UI/rede/privacidade/layout.

O relatório sanitizado está em
`apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-5-academia-lendaria/evidence.json`.
As capturas estão em `desktop.png` e `mobile.png` no mesmo diretório.

## Decisão e próximo passo

`STORY-17.W4.5` fica `ReadyForHumanPilot`. A execução sintética reproduziu o
fluxo que Pedro Valério faria e fechou o gate técnico; ainda não declara um
piloto humano concluído. O próximo passo autorizado é uma sessão independente,
com consentimento já registrado, observando o mesmo roteiro sem assistência.
