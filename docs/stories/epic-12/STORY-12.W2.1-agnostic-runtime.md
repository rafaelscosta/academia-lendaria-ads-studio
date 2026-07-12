---
status: Ready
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

- [ ] Mapear todos os defaults e constantes de dominio.
- [ ] Injetar contexto validado no pipeline completo.
- [ ] Remover fallback de marca, pessoa, cor, fonte e estilo.
- [ ] Preservar compatibilidade via adapter privado explicito.
- [ ] Ampliar testes de regressao e no-leak.

## File List

- A preencher pelo executor.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W2. |
