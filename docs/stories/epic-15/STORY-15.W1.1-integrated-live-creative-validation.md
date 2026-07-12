---
status: Done
story_id: "15.W1.1"
title: "Fluxo integrado Brand Pack ate promocao real"
epic: 15
wave: "W1"
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@qa"
depends_on: ["14.W3.1", "13.W2.1"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/e2e/epic-15-integrated-live-validation.mjs"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/**"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "docs/stories/epic-15/**"
---

# STORY-15.W1.1 - Fluxo integrado Brand Pack ate promocao real

## Acceptance Criteria

1. Playwright percorre painel -> pack -> Codex real -> revisao -> promocao.
2. O teste prova por estado persistido que o pack criado alimentou o job.
3. Os assets promovidos sao PNGs validos e seus hashes conferem com o manifesto.
4. Legendas, CTA e descricao de link permanecem no pacote aprovado.
5. Screenshot, imagens geradas e relatorio JSON ficam reproduziveis.
6. Suites afetadas, lint, typecheck, builds e privacy scan passam.

## Tasks

- [x] Materializar o gate integrado como story executavel.
- [x] Criar Brand Pack sintetico pelo painel.
- [x] Gerar lote minimo pelo runner real do Codex CLI.
- [x] Revisar e promover itens aprovados pelo gate.
- [x] Validar persistencia, assets, legendas e hashes.
- [x] Rodar regressao e consolidar evidencias.

## File List

- `apps/academia-lendaria-ads-studio/e2e/epic-15-integrated-live-validation.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/run.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/integrated-review.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/integrated-approved.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-15/generated/*.png`
- `docs/stories/epic-15/EPIC-15-EVIDENCE.md`

## QA Record

- Job real `b2295c21-16db-4c81-8acd-033855ddd8e9` concluiu com
  `codex-cli-image-gen`, sem executor substituto.
- O pack `marca-integrada-epic-15`, criado no painel, chegou ao job pelo path
  confinado do projeto.
- Dois criativos feed 1080x1350 foram revisados e promovidos pelo painel.
- Contraste medido: 18.204 e 16.391, ambos acima do minimo 4.5.
- Revisao 5 persistiu `approved`; manifesto, legendas e PNGs conferiram por hash.
- Inspecao visual encontrou contraste insuficiente na primeira rodada; a paleta
  por tema e o gate bloqueante foram corrigidos antes do PASS final.
- 98 testes Python e 550 testes JS/TS passaram; 5 testes preexistentes ficaram
  skipped. Typecheck, lint, builds, catalogo e privacy gate passaram.
