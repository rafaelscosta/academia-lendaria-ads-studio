# Evidência - STORY-17.W3.2

## Resultado

QG4 independente: `PASS 99/100`, confiança `0.99`, zero findings bloqueantes.
A preparação automatizável está aprovada como `READY_FOR_HUMAN_PILOT`, ainda
sem qualquer dado humano.

Isso não é `PASS`, `Done` nem autorização de release. Não houve operador,
consentimento, sessão, horários, tempos, achados ou decisão PO. Os dois registros
humanos continuam `pending` e fail-closed.

## Baseline e cobertura

- Integration target: `577a9432191773c80c37ea937a648ccc3d95baa2`.
- Branch: `wave/17-w3/story-17.W3.2`.
- Dependência: W3.1 `Done`, QG2 `PASS 97/100`, confiança `0.99`.
- PR aberta `#6`: sem qualquer dos 14 paths desta story.
- Epic state: intocado e reservado ao fan-in.

## Pacote

- Schemas Draft 2020-12: observação do operador e decisão PO.
- JSONs canônicos: ambos `pending`, sem campos humanos preenchidos.
- Materiais: README, runbook, checklist do observador e script de consentimento.
- Manifesto: dez materiais e uma âncora W3.1, todos com SHA-256.
- Validador Node puro: schemas, invariantes cruzadas, links, contenção de path,
  privacy e hashes.

## RED / GREEN

| Marco | Commit | Evidência |
|---|---|---|
| Materialização | `54b72cc` | Story completa em `InProgress` antes dos artefatos. |
| RED | `bae2716` | Teste falhou porque o validador ainda não existia. |
| GREEN | `bd19dc4` | 16/16 testes; pacote retorna `READY_FOR_HUMAN_PILOT`. |
| QG1 registrado | `2938b16` | `FAIL 85/100`, confiança `0.99`, antes do código. |
| RED paths genéricos | `5646a07` | 20/24; quatro falhas esperadas: POSIX `/etc`, POSIX `/tmp`, drive e UNC. |
| GREEN paths genéricos | `cb2a054` | 24/24; quatro absolutos rejeitados e quatro controles aceitos. |
| QG2 registrado | `c15f5af` | `FAIL 87/100`, confiança `0.99`, antes do código. |
| RED lexer `.mjs` | `be76515` | 26/28; um bypass literal reproduzido em cada `.mjs`. |
| GREEN lexer `.mjs` | `0c83a5e` | 28/28; dois bypasses rejeitados e controles preservados. |
| QG3 registrado | `1c7b0d0` | `FAIL 89/100`, confiança `0.99`, antes do código. |
| RED strings semânticas | `626be1d` | 29/35; seis bypasses de UNC e escapes reproduzidos. |
| GREEN strings semânticas | `ecf1865` | 35/35; matriz decodificada e escape inválido fail-closed. |

Os REDs rejeitam participante, consentimento, sessão, tempos, achados ou outcome
em `pending`; `completed` incompleto; decisão PO antecipada; email, telefone,
segredo e path absoluto; hash divergente, material ausente, autorreferência e
fuga do pacote.

A remediação amplia o fail-closed para paths POSIX genéricos, Windows drive e
UNC. URLs HTTPS, URL HTTP local, paths relativos e texto comum `desktop/mobile`
permanecem aceitos para evitar falsos positivos.

## Gates

| Comando/prova | Resultado |
|---|---|
| `node validate-operator-pilot.mjs` | `READY_FOR_HUMAN_PILOT`; sessão false, PO false |
| `node --test validate-operator-pilot.test.mjs` | PASS; 35/35 |
| `npm run test:e2e` | PASS; legado e W3.1 integrado desktop/mobile/recovery |
| W2.1 human review | PASS; desktop/mobile, zero runtime errors |
| W2.2 recovery | PASS; 6 assertions |
| W2.3 acessibilidade | PASS; 7/7 |
| `npm test` | PASS; 89 arquivos + 2 ignorados, 797 testes + 5 ignorados |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; zero erros, um warning preexistente |
| `npm run build` / `npm run build:server` | PASS / PASS |
| privacy gate nos JSONs e manifesto | PASS; 3 arquivos, zero findings |
| privacy gate no diff integral | PASS; zero findings |

## Fronteira humana

Ainda são necessários, sem inferência automática:

1. operador-alvo escolhido por humano e `participantRef` opaco;
2. consentimento afirmativo e `consentRef` opaco;
3. referência e horários reais da sessão, desktop/mobile;
4. sete durações, conclusões, pedidos de ajuda e notas literais sanitizadas;
5. findings e outcome reais, sem converter assistência em sucesso independente;
6. decisão, racional, horário e follow-ups registrados pelo PO humano.

## File List

- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/README.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/operator-pilot.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.schema.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/po-decision.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/session-runbook.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/observer-checklist.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/consent-script.md`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/validate-operator-pilot.test.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/operator-pilot/evidence-manifest.json`
- `docs/stories/epic-17/STORY-17.W3.2-real-operator-pilot.md`
- `docs/stories/epic-17/evidence/STORY-17.W3.2.md`
- `docs/stories/epic-17/EPIC-17-EVIDENCE.md`

## Handoff

- Status: `InReview`, aguardando sessão humana e decisão PO.
- QG1 preservado: `FAIL 85/100`, confiança `0.99`.
- QG2 preservado: `FAIL 87/100`, confiança `0.99`.
- QG3 preservado: `FAIL 89/100`, confiança `0.99`.
- Matriz de remediação: RED `29/35`; GREEN `35/35`; UNC serializado nos dois
  `.mjs`, escapes de barra, hexadecimal e Unicode e escape inválido cobertos.
- Implementação: decoder manual emite valores semânticos sem execução; mantém
  comentários visíveis, regex mascaradas e tokens independentes delimitados.
- Readiness: `READY_FOR_HUMAN_PILOT`.
- Sessão humana: `NOT_RUN`.
- Decisão PO: `NOT_RUN`.
- QG4 readiness: `PASS 99/100`, confiança `0.99`, zero findings no HEAD `ca34fb5cbbee81435ce7c3fee33ec76adb1d307c`.
- Este PASS não equivale a sessão concluída, decisão PO, `Done`, go-live ou release.
