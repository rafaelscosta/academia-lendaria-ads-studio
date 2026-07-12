# Epic 13 - Evidencia de direitos das fontes

## Resultado

- Story: `13.W1.1` concluida.
- Verifier: `HOLD_RIGHTS`, sem falha tecnica.
- Blockers antes: 36.
- Blockers depois: 32.
- Blockers de fontes: 0.
- Blockers do arquivo de licenca: 0.
- Motivo remanescente: autorizacao e licenca do codigo.

## Provenance

| Familia | Copyright embutido | Versao | Upstream | Commit da OFL |
|---|---|---|---|---|
| Instrument Serif | Copyright 2022 The Instrument Serif Project Authors | 1.000 | https://github.com/Instrument/instrument-serif | `40e3baa2b74836077f1fe1430089143f5b4dba1c` |
| Inter Tight | Copyright 2022 The Inter Project Authors | 3.004 | https://github.com/rsms/inter-tight | `402edb741211e70993dbd4648e36c4cd9b7f0f69` |
| JetBrains Mono | Copyright 2020 The JetBrains Mono Project Authors | 2.211 | https://github.com/JetBrains/JetBrainsMono | `61cf0cedc2d9d29efcab968e97707d6899133e68` |

## Binarios verificados

| Arquivo | SHA-256 |
|---|---|
| `InstrumentSerif-Italic.ttf` | `08939b8bdf534afec24ae0ef5e03f948940cd9a8fe08e7fecbad040e62327385` |
| `InstrumentSerif-Regular.ttf` | `498efd461f6ddfcb7a111bf9a565709d2085d48201d501ead960d93e84ffbb88` |
| `InterTight.ttf` | `b81b73dcb64df3c230cabade7df6c5773bf863233f24c9ee51087519f1f88b6f` |
| `JetBrainsMono.ttf` | `48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda` |

## Gates

- 90 testes Python passaram.
- Catalogo: 31 skills, 41 edges, 31 full-parity; espelho verificado.
- Builder: 37 arquivos allow-listed com provenance.
- Inventario final: 38 arquivos, SHA-256
  `df4fac41bbef7a311f6adea758df27ae00e60492decec3e483229c9f8d81bd98`.
- Public runtime, private runtime, Codex CLI, E2E e scans passaram.

Evidencia completa:
`docs/qa/evidence/epic-13/release-verdict-font-rights.json`.
