# Evidência - STORY-17.W3.2

## Resultado

QG1 independente: `FAIL 85/100`, confiança `0.99`; remediação automatizável em
andamento. O último pacote validado permanece sem dados humanos, mas não retorna
ao handoff até ampliar a detecção de paths absolutos.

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

Os REDs rejeitam participante, consentimento, sessão, tempos, achados ou outcome
em `pending`; `completed` incompleto; decisão PO antecipada; email, telefone,
segredo e path absoluto; hash divergente, material ausente, autorreferência e
fuga do pacote.

## Gates

| Comando/prova | Resultado |
|---|---|
| `node validate-operator-pilot.mjs` | `READY_FOR_HUMAN_PILOT`; sessão false, PO false |
| `node --test validate-operator-pilot.test.mjs` | PASS; 16/16 |
| `npm run test:e2e` | PASS; legado e W3.1 integrado desktop/mobile/recovery |
| W2.1 human review | PASS; desktop/mobile, zero runtime errors |
| W2.2 recovery | PASS; 6 assertions |
| W2.3 acessibilidade | PASS; 7/7 |
| `npm test` | PASS; 89 arquivos + 2 ignorados, 797 testes + 5 ignorados |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS; zero erros, um warning preexistente |
| `npm run build` / `npm run build:server` | PASS / PASS |
| privacy gate nos JSONs e manifesto | PASS; 3 arquivos, zero findings |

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

- Status: `InProgress` após QG1.
- QG1: `FAIL 85/100`, confiança `0.99`.
- Finding: privacy gate incompleto para POSIX genérico, Windows drive e UNC.
- Remediação: REDs de paths absolutos e controles negativos antes do código;
  depois focal, privacy central, diff, File List, W3.1 e gates proporcionais.
- Readiness durante a remediação: `REMEDIATING_QG1`.
- Sessão humana: `NOT_RUN`.
- Decisão PO: `NOT_RUN`.
- QG2: pendente da matriz verde e novo handoff.
