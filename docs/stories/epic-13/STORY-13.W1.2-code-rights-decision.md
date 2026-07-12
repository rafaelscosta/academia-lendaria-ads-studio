---
status: Done
story_id: "13.W1.2"
title: "Decisao de licenca e redistribuicao do codigo"
epic: 13
wave: "W1"
task_mode: DECIDIR
cli: codex
executor: "@po"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: []
file_scope: exclusive
touched_paths:
  - "docs/decisions/ads-creative-factory-code-license.md"
  - ".claude/skills/ads-creative-factory/data/source-manifest.json"
  - ".claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md"
  - ".claude/skills/ads-creative-factory/LICENSE"
  - ".agents/skills/ads-creative-factory/**"
  - "scripts/build-public-creative-factory.mjs"
  - "scripts/build-public-creative-factory.test.mjs"
  - "docs/qa/epic-13-code-rights.md"
  - "docs/qa/evidence/epic-13/release-verdict-pass.json"
---

# STORY-13.W1.2 - Decisao de licenca e redistribuicao do codigo

## Acceptance Criteria

1. O accountable escolhe uma licenca SPDX para o pacote publico.
2. A autorizacao cobre explicitamente os arquivos derivados do upstream privado.
3. A decisao registra escopo, data, aprovador e excecoes.
4. O manifest so muda para `verified/cleared` depois da decisao assinada.

## Authorization Received

Em 2026-07-12, Rafael Costa, accountable registrado, declarou nesta sessao:
`Autorizo sob MIT`. A autorizacao cobre a redistribuicao do pacote publico da
Ads Creative Factory em `marketingLendario/cohort-de-marketing`; ativos e packs
privados permanecem excluidos.

## Tasks

- [x] Registrar a decisao, o accountable, o escopo e as exclusoes.
- [x] Incluir a MIT License no pacote publico.
- [x] Atualizar o manifest para `released` com todas as entradas verificadas.
- [x] Adicionar testes fail-closed da transicao para release.
- [x] Executar verifier, testes, catalogo e scans.

## File List

- `docs/decisions/ads-creative-factory-code-license.md`
- `.claude/skills/ads-creative-factory/LICENSE`
- `.claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md`
- `.claude/skills/ads-creative-factory/data/source-manifest.json`
- `.agents/skills/ads-creative-factory/` (espelho literal)
- `scripts/build-public-creative-factory.mjs`
- `scripts/build-public-creative-factory.test.mjs`
- `docs/qa/epic-13-code-rights.md`
- `docs/qa/evidence/epic-13/release-verdict-pass.json`

## Dev Agent Record

- Verifier final: `PASS`; rights `cleared`; blockers 0.
- Inventario final: 39 arquivos; hash final `760b493ce2cd5d1598e03d483dee08abbd831dbb6fdcf49b23b99ad897dacdcb`.
- Testes: 3 builder, 90 Python, catalogo e E2E aprovados.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Autorizacao MIT recebida e registrada. |
| 2026-07-12 | @dev | Licenca e manifest de release implementados. |
| 2026-07-12 | @qa | PASS, rights e testes fail-closed confirmados. |
