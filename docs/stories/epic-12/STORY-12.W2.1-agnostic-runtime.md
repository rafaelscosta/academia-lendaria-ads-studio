---
status: Done
story_id: "12.W2.1"
title: "Runtime agnostico sem hardcodes de marca e pessoa"
epic: 12
wave: "W2"
parent_epic: "docs/stories/epic-12/EPIC-12-AGNOSTIC-CREATIVE-ENGINE.md"
effort: 8h
deploy_type: local
task_mode: CRIAR
cli: codex
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["12.W1.1", "12.W1.2"]
consumes_artifacts_of: ["12.W1.1", "12.W1.2"]
file_scope: shared
touched_paths:
  - ".claude/skills/ads-creative-factory/scripts/alib.py"
  - ".claude/skills/ads-creative-factory/scripts/factory.py"
  - ".claude/skills/ads-creative-factory/scripts/archetype_render.py"
  - ".claude/skills/ads-creative-factory/scripts/typeset.py"
  - ".claude/skills/ads-creative-factory/scripts/person.py"
  - ".claude/skills/ads-creative-factory/scripts/generate.py"
  - ".claude/skills/ads-creative-factory/scripts/gate.py"
  - ".claude/skills/ads-creative-factory/scripts/review.py"
  - ".claude/skills/ads-creative-factory/scripts/refine.py"
  - ".claude/skills/ads-creative-factory/scripts/formats.py"
  - ".claude/skills/ads-creative-factory/scripts/formats_hybrid.py"
  - ".claude/skills/ads-creative-factory/scripts/prepare_assets.py"
  - ".claude/skills/ads-creative-factory/scripts/ugc.py"
  - ".claude/skills/ads-creative-factory/scripts/didactic.py"
  - ".claude/skills/ads-creative-factory/brand/**"
  - ".claude/skills/ads-creative-factory/assets/brand/**"
  - ".claude/skills/ads-creative-factory/personas/**"
  - ".claude/skills/ads-creative-factory/refs/**"
  - ".claude/skills/ads-creative-factory/fonts/**"
  - ".claude/skills/ads-creative-factory/data/personas.yaml"
  - ".claude/skills/ads-creative-factory/campaign-*.yaml"
  - ".claude/skills/ads-creative-factory/scripts/__tests__/**"
---

# STORY-12.W2.1 - Runtime agnostico sem hardcodes de marca e pessoa

## Acceptance Criteria

1. Toda execucao exige pack explicito ou recebe erro fail-closed; nao existe default Academia.
2. Prompts, cores, fontes, mockups, voz, personas e estilos derivam somente do request e dos packs.
3. Ausencia de pessoa usa composicao sem likeness; nunca escolhe pessoa real implicitamente.
4. Os formatos atuais, copy, legenda, carrossel, gates e manifests continuam funcionais.
5. O pack privado reproduz o comportamento compatível esperado sem contaminar o core.
6. Testes detectam termos e caminhos proprietarios no runtime publicavel.

## Tasks

- [x] Mapear todos os defaults e constantes de dominio.
- [x] Injetar contexto validado no pipeline completo.
- [x] Remover fallback de marca, pessoa, cor, fonte e estilo.
- [x] Preservar compatibilidade via adapter privado explicito.
- [x] Ampliar testes de regressao e no-leak.

## File List

- `.claude/skills/ads-creative-factory/scripts/{alib,archetype_render,carousel,didactic,factory,formats,formats_hybrid,gate,generate,person,prepare_assets,refine,review,typeset,ugc}.py`
- `.claude/skills/ads-creative-factory/scripts/__tests__/{test_brand_pack,test_carousel,test_gate_refactor,test_parallel_retry,test_w2_hygiene}.py`
- Removidos do core publicavel: `brand/`, `assets/brand/`, `personas/`, `refs/`, `data/personas.yaml` e exemplos privados `campaign-*.yaml`.

## Dev Agent Record

- Execucao: Sinkra Wave Mode 8 com Codex CLI local; fan-in validado pelo orquestrador.
- Testes: `python3 -m compileall` e 88 testes `unittest` passando.
- Evidencia: fail-closed sem `ACF_BRAND_PACK`, duas marcas sinteticas isoladas e scanner de defaults privados.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W2. |
| 2026-07-12 | @dev/@qa | Runtime convertido para packs explicitos; defaults privados removidos; 88 testes verdes. |
