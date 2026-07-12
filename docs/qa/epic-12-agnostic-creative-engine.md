# Epic 12 — Gate de publicação da Creative Factory

## Desenho de validação

O gate é composto por quatro camadas determinísticas:

1. `scripts/verify-public-creative-factory.mjs` constrói duas árvores limpas,
   compara o inventário e os SHA-256, verifica o manifest e escaneia o artefato
   final.
2. `apps/academia-lendaria-ads-studio/e2e/epic-12-agnostic-factory.mjs`
   executa a lane CLI dos packs `brand-alpha` e `brand-beta`, gera PNG e
   legenda reais de fixture e abre o painel de contrato em Playwright nos
   viewports desktop e mobile.
3. O scan de privacidade procura termos e paths privados, paths absolutos,
   padrões de segredo e metadados EXIF. O scan de direitos lê somente o
   `source-manifest.json` materializado.
4. O veredito é uma função fechada dos resultados: qualquer falha técnica
   produz `FAIL_TECHNICAL`; direitos pendentes produzem `HOLD_RIGHTS`; somente
   todos os checks verdes e direitos liberados produzem `PASS`.

O pack privado continua sendo resolvido apenas por configuração explícita do
runtime. O builder recebe uma allow-list fechada e o verifier nunca copia
`brand-packs/` para o artefato público.

## Evidência

Execucao final em 2026-07-12:

- verdict: `HOLD_RIGHTS`;
- 36 arquivos allow-listed e 37 arquivos no inventario final;
- duas builds limpas com inventario SHA-256
  `ed8895b687b6c65b2749ec36ed00b3bb005b482c3dd0e0b32a63b921695cb6ae`;
- public runtime, private runtime, Codex CLI e E2E: passaram;
- leak, secret, path absoluto e EXIF scans: zero achados;
- Playwright: duas marcas em desktop/mobile, sem erros ou overflow;
- geracao real: dois candidatos produzidos por `codex exec` local.

O pacote duravel de evidencia esta em `docs/qa/evidence/epic-12/`. O resultado
completo dos gates esta em `docs/stories/epic-12/EPIC-12-EVIDENCE.md`.
