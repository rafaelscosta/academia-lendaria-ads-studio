---
status: Ready
story_id: "12.W1.2"
title: "Schemas e loader fail-closed de packs"
epic: 12
wave: "W1"
parent_epic: "docs/stories/epic-12/EPIC-12-AGNOSTIC-CREATIVE-ENGINE.md"
effort: 7h
deploy_type: none
task_mode: CRIAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: []
consumes_artifacts_of: []
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/schemas/**"
  - ".claude/skills/ads-creative-factory/scripts/pack_loader.py"
  - ".claude/skills/ads-creative-factory/scripts/__tests__/test_pack_loader.py"
  - ".claude/skills/ads-creative-factory/fixtures/packs/**"
---

# STORY-12.W1.2 - Schemas e loader fail-closed de packs

## Acceptance Criteria

1. Brand pack e persona pack possuem JSON Schema versionado e `additionalProperties: false` onde aplicavel.
2. Campos obrigatorios cobrem identidade, paleta, tipografia, formatos, voz, assets e direitos.
3. Paths sao resolvidos relativos ao pack e confinados ao seu root; traversal e symlink escape falham.
4. Pack desconhecido, incompleto ou incompatível falha com mensagem acionavel.
5. Dois packs sinteticos carregam em sequencia e paralelo sem bleed de estado.
6. O loader nao conhece Academia Lendaria nem nomes de pessoas reais.

## Tasks

- [ ] Especificar schemas e exemplos sinteticos.
- [ ] Implementar loader imutavel e validacao estrutural.
- [ ] Implementar confinamento de paths e direitos.
- [ ] Cobrir sucesso, erro, traversal, symlink e no-bleed.

## File List

- A preencher pelo executor.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W1. |

