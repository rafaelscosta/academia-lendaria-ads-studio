# EPIC-17 - Plano de evidências

## Veredito

PENDING / NOT_RUN.

## Matriz

| Story | Evidência |
|---|---|
| 17.W1.1 | contract tests, revisão e round-trip persistente |
| 17.W1.2 | fixture pública com mesmo readiness em CLI/painel |
| 17.W2.1 | timeline mixed-state e redaction |
| 17.W2.2 | reload, retry, cancel, restart e conflito |
| 17.W2.3 | semantic queries, teclado e desktop/mobile |
| 17.W3.1 | Playwright integrado em build de produção |
| 17.W3.2 | pacote `READY_FOR_HUMAN_PILOT` com QG4 `PASS 99/100`; sessão e decisão PO `NOT_RUN` |

## Gates

- [x] Nenhuma capability loss dos Epics 8-16.
- [x] Contratos públicos versionados e rastreáveis.
- [x] Estado autoritativo após reload/restart.
- [x] Evidência sem PII, segredo ou path absoluto.
- [x] Fluxo sem publicação automática.
- [ ] Sign-offs de Architect, QA e PO.

## Preparação W3.2

- Pacote fail-closed com dois schemas, dois JSONs `pending`, runbook, checklist,
  consentimento, manifesto e validador.
- `35/35` testes do pacote, QG4 `PASS 99/100` e regressões W3.1/W2 verdes.
- Vitest `89` arquivos/`797` testes, typecheck, lint e builds verdes.
- Sessão humana e decisão PO não foram executadas ou simuladas.
- O veredito da epic permanece `PENDING / NOT_RUN` até os dois gates humanos.
