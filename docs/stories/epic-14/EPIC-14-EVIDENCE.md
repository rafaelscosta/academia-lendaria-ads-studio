# EPIC-14 - Evidencias

## Veredito

PASS. O Brand Pack pode ser criado e ativado no painel sem edicao manual de
JSON, e o mesmo pack e aceito pelo CLI, doctor e runner da Ads Creative
Factory.

## Fluxo provado

1. Operador autenticado abre a etapa Criativos.
2. Painel encontra um `DESIGN.md` confirmado.
3. Operador declara direitos, revisa paleta/tipografia e salva.
4. BFF invoca o builder CLI-first e materializa o pack em
   `projetos/{slug}/brand-pack/`, com `pack.json` escrito por ultimo.
5. Seletor ativa o pack e persiste a configuracao imediatamente.
6. Um novo contexto de navegador retoma o mesmo pack.
7. Doctor, rebuild CLI e probe do runner aprovam o artefato persistido.

## Evidencia de campo

- Relatorio: `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-14/run.json`.
- Desktop 1440x1000: `brand-pack-desktop.png`.
- Mobile 390x844: `brand-pack-mobile.png`.
- Browser: zero console errors e zero overflow horizontal.
- Retomada: novo contexto autenticado recuperou `marca-piloto-epic-14`.
- Doctor: `ready`.
- CLI: `valid`, paleta byte-equivalente ao pack salvo.
- Runner: `PASS`, modelo `codex-cli-image-gen`, 1 item materializado pelo probe.
- Privacy: zero secrets, e-mails, paths absolutos ou chaves privadas.

## Integridade

| Artefato | SHA-256 |
|---|---|
| `pack.json` | `9fde24e978f0af2866faeeda6c423bebcc860cfbde0462337939f36b77618dd2` |
| `preview.html` | `378097d44d85a0c09552b7a9642c4cee3cac51d87a96758e1abb412fd02fd38c` |
| `assets/DESIGN.md` | `5e54a5bc0d3e6c4788abf346329a8ab200a0c3b8753bf75691f87e2ea7122580` |

## Gates de engenharia

| Gate | Resultado |
|---|---|
| Builder Python | 5/5 |
| Suite Python completa | 96/96 |
| Suite Vitest completa | 550 passed, 5 skipped |
| TypeScript | PASS |
| ESLint | PASS, zero warnings |
| Build web | PASS |
| Build server | PASS |
| Catalogo/mirror | 31 skills, 41 edges, 31 full-parity |
| Playwright Epic 14 | PASS desktop + mobile |
| Evidence privacy | PASS |
| `git diff --check` | PASS |

## Falhas encontradas e corrigidas durante o gate

1. Assercao Playwright tratava `<option>` como elemento visivel; o harness foi
   corrigido para validar presenca e valor do `<select>`.
2. A selecao do pack era local antes do primeiro job; foi criado
   `creativeFactorySelection` persistente.
3. O autosave debounced podia ser perdido ao fechar o contexto imediatamente
   apos o save; a mutation explicita agora usa persistencia imediata e captura o
   plano antes do teardown.
4. Screenshot full-page mobile produzia artefato de stitching com header sticky;
   a evidencia mobile agora e de viewport real e possui gate de overlap.

## Limites preservados

- Nenhum anuncio e publicado automaticamente.
- Packs de projeto nascem `redistributable: false`.
- Logo aceita apenas PNG, JPEG ou WebP validado, ate 4 MB.
- Likeness continua exigindo persona pack e autorizacao separada.
- A arvore local antiga de `cohort-de-marketing` permaneceu intacta; a validacao
  publica usou um checkout limpo separado.
