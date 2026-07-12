---
status: Done
story_id: "13.W1.1"
title: "Licencas e provenance verificaveis das fontes"
epic: 13
wave: "W1"
task_mode: VALIDAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: []
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/licenses/**"
  - ".claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md"
  - ".claude/skills/ads-creative-factory/data/source-manifest.json"
  - ".agents/skills/ads-creative-factory/**"
  - "scripts/build-public-creative-factory.mjs"
  - "docs/qa/epic-13-font-rights.md"
  - "docs/qa/evidence/epic-13/release-verdict-font-rights.json"
---

# STORY-13.W1.1 - Licencas e provenance verificaveis das fontes

## Acceptance Criteria

1. Cada familia de fonte possui texto OFL-1.1 e copyright obtidos do upstream oficial.
2. Nome, versao e copyright embutidos nos TTFs sao registrados com SHA-256.
3. Builder inclui somente notices allow-listed e o manifest marca as quatro fontes como `verified/cleared`.
4. Verifier continua `HOLD_RIGHTS` enquanto o codigo nao estiver autorizado.
5. Canonico e espelho permanecem byte-identicos; testes e scans passam.

## Tasks

- [x] Capturar metadata e hashes dos TTFs.
- [x] Adicionar licencas e notices oficiais.
- [x] Atualizar allow-list e source manifest.
- [x] Sincronizar o espelho e executar o gate completo.
- [x] Registrar evidencias e fechar a story.

## File List

- `.claude/skills/ads-creative-factory/licenses/OFL-1.1.txt`
- `.claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md`
- `.claude/skills/ads-creative-factory/data/source-manifest.json`
- `.agents/skills/ads-creative-factory/` (espelho literal)
- `scripts/build-public-creative-factory.mjs`
- `docs/qa/epic-13-font-rights.md`
- `docs/qa/evidence/epic-13/release-verdict-font-rights.json`

## Dev Agent Record

- Font blockers reduziram de 4 para 0.
- Verifier permaneceu fail-closed em `HOLD_RIGHTS` pelos 32 arquivos de codigo.
- 90 testes Python, catalogo, runtime publico/privado, E2E e scans passaram.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada para Wave 1. |
| 2026-07-12 | @dev | OFL, copyrights, hashes e provenance materializados. |
| 2026-07-12 | @qa | Gate completo aprovado; fontes removidas dos blockers. |
