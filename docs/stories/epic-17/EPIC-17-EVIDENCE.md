# EPIC-17 - Plano de evidências

## Veredito

NO_GO.

## Matriz

| Story | Evidência |
|---|---|
| 17.W1.1 | contract tests, revisão e round-trip persistente |
| 17.W1.2 | fixture pública com mesmo readiness em CLI/painel |
| 17.W2.1 | timeline mixed-state e redaction |
| 17.W2.2 | reload, retry, cancel, restart e conflito |
| 17.W2.3 | semantic queries, teclado e desktop/mobile |
| 17.W3.1 | Playwright integrado em build de produção |
| 17.W3.2 | readiness QG4 `PASS 99/100`; sessão `not-completed` por blocker; decisão PO `NO_GO` |
| 17.W4.1 | provisionamento persistente e validação de archive |
| 17.W4.2 | requisitos públicos amigáveis, agrupamento `anyOf` e labels do briefing |
| 17.W4.3 | arquivamento seguro com cadeia de artefatos preservada |
| 17.W4.4 | selects escuros, execução observável e preenchimento inline; suíte focada verde |

## Gates

- [x] Nenhuma capability loss dos Epics 8-16.
- [x] Contratos públicos versionados e rastreáveis.
- [x] Estado autoritativo após reload/restart.
- [x] Evidência sem PII, segredo ou path absoluto.
- [x] Fluxo sem publicação automática.
- [x] Sign-offs de Architect e QA registrados; PO decidiu `no-go` para o piloto atual.

## Preparação W3.2

- Pacote fail-closed com dois schemas, dois JSONs `pending`, runbook, checklist,
  consentimento, manifesto e validador.
- `35/35` testes do pacote, QG4 `PASS 99/100` e regressões W3.1/W2 verdes.
- Vitest `89` arquivos/`797` testes, typecheck, lint e builds verdes.
- Sessão humana registrada com referências opacas e outcome `not-completed`;
  a Jornada bloqueou no passo 2 por raiz física de artefatos ausente.
- Decisão PO `no-go` registrada com remediação e repetição do piloto obrigatórias.
- O veredito da epic é `NO_GO`; APP-19 e release permanecem bloqueadas.
