# Evidence - STORY-17.W2.3

## Executor verdict

`@ux-design-expert`: `PASS Round 2`, zero executor blockers. Os dois blockers
do QG1 foram remediados, os seis acceptance criteria e as cinco tasks estão
completos; a story permanece `InReview` até o QG2 independente do `@qa`.

## Proveniência

- Baseline de integração: `1bd61dcb4cf67cc17e2e7163bc86b5900fd7c27b`.
- Materialização `InProgress`: `e591aff24466f7d583950d3b77eb3c74444da4b4`.
- RED: `64ca4065dd271cf722ff37bad4bc2784c51b879a`.
- Functional GREEN: `4d26d874290de376ea1dad52182c458746a50afb`.
- Prova final de teclado: `92ef92495cba1d9f9be7224039b2402763133a64`.
- QG1 independente: `ac5cd9c`, `FAIL 78/100`, 2 blockers visuais.
- Rematerialização Round 2: `2b4dc6457740806f61151a81242a65e8b44e1315`.
- RED visual/geométrico: `1040b6c888e0d7d33ac2bcc4b4abbfe67322292a`.
- Functional GREEN Round 2: `f2f60e97eaa6bd23869aeed7d6ef82f4373c2dfd`.
- Dependências `17.W1.2` e `17.W2.1`: `Done` no dispatch.
- PR #6: escopo de CI/runtime privado, sem cobertura desta story.
- Nenhum fan-in, push, PR, deploy, dado real ou alteração de epic state.

## TDD e contratos congelados

O RED executável falhou 5/5 antes da implementação:

1. revisão sem região nomeada consultável por role/name;
2. editor sem foco inicial, Escape e restauração;
3. loading/erro sem live regions únicas;
4. jornada desktop sem nome acessível para busca e estado dos toggles;
5. jornada mobile com os mesmos gaps semânticos.

O GREEN preservou conteúdo e ações existentes e adicionou somente semântica,
foco e feedback necessários. O spec final cobre ainda progressbar do briefing,
nomes dos seletores semanais, ordem de Tab, Enter nos toggles, alvos críticos e
ausência de overflow horizontal.

O RED Round 2 manteve os 5 checks originais verdes e acrescentou 2 falhas
desktop/mobile que exigem texto visível dentro do alvo e geometria legível da
timeline. O GREEN fecha 7/7 medindo gaps estado/revisão, data/ação e entre
eventos, alvo mínimo, contenção do rótulo e ausência de overflow.

## Auditoria equivalente a axe

O repo não possui `axe-core` instalado e `package.json` está fora da allowlist.
O gate usa o equivalente permitido pelo contrato da story, combinando:

- Testing Library por role/name para a revisão crítica;
- auditoria DOM em Chromium para IDs duplicados, labels órfãos, controles
  interativos sem nome e `tabindex` positivo;
- checks explícitos de `status`, `alert`, `progressbar`, `aria-pressed` e foco;
- comportamento real por teclado e viewport, sem seletor de classe ou
  screenshot como fonte de verdade.

## Roteiro de teclado executado

| Fluxo | Ação | Resultado |
|---|---|---|
| Jornada | Foco em “Buscar skill”, Tab para “Filtrar por fase” | Ordem visual preservada. |
| Jornada | Foco em “Grade”, Enter | `aria-pressed` muda para `true`; “Fluxo” vira `false`. |
| Revisão | “Editar”, digitação, Escape | Textarea recebe foco; fecha e devolve foco a “Editar”. |
| Briefing | Foco em importar, Tab | Foco segue para exportar; input de arquivo auxiliar não intercepta Tab. |
| Semana | Foco em “Campanha”, Tab | Foco segue para “Semana”. |

O roteiro foi repetido em Chromium headless real nos viewports 1440x1000 e
390x844. Ambos preservaram nomes, ações, alvo mínimo de 24x24 nos controles
críticos e reflow sem scroll horizontal.

Na Round 2, jornada, briefing e semana foram recapturados em ambos os viewports.
As seis imagens foram inspecionadas visualmente: rótulos “Importar”/“Exportar”
permanecem perceptíveis e a timeline refluí em duas linhas por evento no mobile.

## Validação

| Comando/prova | Resultado |
|---|---|
| `TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx --test e2e/epic-17-accessibility.spec.ts` | PASS, 7/7 |
| Testes focais briefing/journey/review/activity | PASS, 4 arquivos e 33 testes |
| E2E W2.1 timeline desktop/mobile | PASS, zero runtime errors |
| `npm test` | PASS, 89 arquivos + 2 skipped; 785 testes + 5 skipped |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS, zero erros; um warning preexistente fora da allowlist |
| `npm run build` | PASS |
| `scanEvidencePrivacy` no diff completo | PASS, zero findings |

## Mudanças por fluxo

- Briefing: progresso semântico, status/alert, input auxiliar fora do Tab e
  validação ligada ao controle por `aria-invalid`/`aria-describedby`.
- Jornada: busca nomeada, toggles e skills com estado `aria-pressed`, progresso
  em `status` e falhas em `alert`.
- Revisão: região nomeada, live feedback único e ciclo completo de foco.
- Timeline: loading, indisponibilidade e seleção com live status atômico; lista
  nomeada e layout responsivo separam estado, revisão, data e ação.
- Semana: métricas nomeadas, erros/diagnóstico/decisão anunciados, input de
  importação fora do Tab e rótulos visíveis nas ações importar/exportar.
- Briefing e semana: texto perceptível permanece dentro do alvo em desktop e
  mobile sem substituir os nomes acessíveis específicos.

## File List

- `apps/academia-lendaria-ads-studio/e2e/epic-17-accessibility.spec.ts`
- `apps/academia-lendaria-ads-studio/src/components/artifact-approval-review.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-activity.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-journey.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `docs/stories/epic-17/STORY-17.W2.3-critical-flow-accessibility.md`
- `docs/stories/epic-17/evidence/STORY-17.W2.3.md`

## Handoff

- `@ux-design-expert`: ACK Round 2 — remediação, testes, recaptura e evidência completos.
- `@qa` QG1: `FAIL 78/100`, confiança alta, 2 blockers, ambos remediados.
- `@qa` QG2: `PASS 98/100`, confiança alta, zero blockers.
- A prova atual combina semântica, teclado, geometria executável, ausência de
  overflow e inspeção das seis capturas, sem usar screenshot como fonte única.
- O revisor reexecutou `7/7` e recapturou timeline, briefing e semana no mobile;
  labels visíveis, gaps e reflow foram confirmados. O gate não declara
  conformidade WCAG total além do escopo testado.
- Status: `Done`; epic state permanece inalterado até o fan-in.
- Nenhuma operação exclusiva de `@devops` foi executada.
