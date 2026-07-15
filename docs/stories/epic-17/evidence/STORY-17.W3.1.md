# Evidência - STORY-17.W3.1

## Resultado

`PASS` para o slice integrado e `InReview` para gate independente. A prova usa
somente dados sintéticos e executa a aplicação real em build de produção com
Chromium desktop e mobile. Nenhum endpoint Meta, dado de operador, fan-in, push,
PR, deploy ou alteração do estado do épico foi usado.

## Baseline e cobertura

- Baseline integrado: `443abf8560bb2f2d98f8d6f889cc2a143d571eff`.
- Branch isolada: `wave/17-w3/story-17.W3.1`.
- PR aberta `#6`: arquivos inspecionados; cobre CI/runtime hardening, não esta
  fixture, suíte, comando ou evidência.
- Dependências consumidas: APP-17 W2.1/W2.2/W2.3 e APP-18 W1.2/W2.2/W3.1.

## RED / GREEN

| Marco | Commit | Prova |
|---|---|---|
| Materialização | `7be80e4` | Story completa em `InProgress` antes do teste. |
| RED | `796f3bb` | `0/1`; build falhou com `UNRESOLVED_ENTRY` porque a fixture W3 não existia. |
| GREEN | `e2a75c2` | `1/1`; produção real, desktop/mobile e recovery concluídos. |
| Contrato v1 | `fb5d117` | Envelope público v1 importado pela UI com adapter sintético restrito à fixture. |

O GREEN importou um ProjectBrief sintético pela UI, consumiu o snapshot público
pinado, executou `offerbook`, revisou e confirmou o artefato, criou campanha e
semana, confirmou métricas literais, executou `diagnosticador` e registrou a
decisão humana. O runtime sintético permaneceu vivo durante um restart real do
frontend.

## Fault injection e fronteiras

- Tentativa 1: `failed`.
- Tentativa 2: `cancelled` após retry.
- Tentativa 3: `succeeded` após novo retry.
- Stream: indisponível de propósito; polling fallback observado.
- Restart do frontend: 1; terminal revivido: 0; efeito terminal duplicado: 0.
- Mutações Meta: 0.
- Mudanças em migration, RLS, grant ou policy: 0.
- `service_role` no cliente: 0.
- Dados reais ou identidade de operador: 0.

Artefato estruturado: `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json`.

## Gates

| Comando/prova | Resultado |
|---|---|
| `TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx --test e2e/epic-17-student-journey.spec.ts` | PASS; 1/1 |
| Chromium produção 1440x1000 e 390x844 | PASS; jornada e estado preservados, sem overflow horizontal |
| `node e2e/story-17-w2-human-review-timeline.mjs` | PASS; desktop/mobile, zero runtime errors |
| `EPIC_17_RECOVERY_PORT=5231 TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx e2e/epic-17-recovery.spec.ts` | PASS; 6 assertions |
| `TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx --test e2e/epic-17-accessibility.spec.ts` | PASS; 7/7 |
| `npm test` | PASS; 89 arquivos + 2 ignorados; 797 testes + 5 ignorados |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; zero erros, um warning preexistente |
| `npm run build` | PASS |
| `npm run build:server` | PASS |
| `scanEvidencePrivacy` no diff completo | PASS; zero findings |
| `git diff --check` | PASS |

### Gate agregado preexistente

`npm run test:e2e` contém a nova suíte, porém para antes dela porque
`e2e/story-8-w3-2.mjs:163` aguarda `unified-cutover-bridge` por 30 segundos. O
mesmo comando e o mesmo erro foram reproduzidos no baseline limpo `443abf8`, sem
nenhum commit desta story. A falha não foi ocultada e o script legado, fora da
allowlist exclusiva, não foi editado. A suíte nova foi executada diretamente e
passou.

## File List

- `apps/academia-lendaria-ads-studio/e2e/epic-17-student-journey.spec.ts`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/index.html`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/main.tsx`
- `apps/academia-lendaria-ads-studio/e2e/fixtures/story-17-w3/vite.config.mjs`
- `apps/academia-lendaria-ads-studio/package.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/integrated-student-journey.json`
- `docs/stories/epic-17/STORY-17.W3.1-integrated-student-journey-e2e.md`
- `docs/stories/epic-17/evidence/STORY-17.W3.1.md`

## Handoff

- Status: `InProgress` após QG1.
- QG1: `FAIL 88/100`, confiança `0.99`.
- Finding bloqueante: o timeout legado somado ao short-circuit do comando padrão
  impede que `npm run test:e2e` execute também a suíte nova, contrariando o AC7.
- Allowlist de remediação expandida antes do código para
  `e2e/story-8-w3-2.mjs` e `e2e/run-standard-e2e.mjs`, preservando `package.json`
  e os paths já aprovados.
- Hipótese RED: corrida entre restauração de auth/render e o `isVisible()`
  imediato de `signInIfNeeded()` deixa a página no login antes da espera por
  `unified-cutover-bridge`.
- QG2: pendente de reprodução, correção mínima e matriz integral verde.
- Próxima story com operador real: `17.W3.2`; explicitamente fora deste escopo.
