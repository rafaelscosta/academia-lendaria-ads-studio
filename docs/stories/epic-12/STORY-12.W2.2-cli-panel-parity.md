---
status: Ready
story_id: "12.W2.2"
title: "Paridade do motor agnostico entre CLI e painel"
epic: 12
wave: "W2"
parent_epic: "docs/stories/epic-12/EPIC-12-AGNOSTIC-CREATIVE-ENGINE.md"
effort: 8h
deploy_type: local
task_mode: CRIAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["12.W1.1", "12.W1.2"]
consumes_artifacts_of: ["12.W1.1", "12.W1.2"]
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/SKILL.md"
  - ".claude/skills/ads-creative-factory/scripts/doctor.py"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/**"
  - "apps/academia-lendaria-ads-studio/src/components/creative-factory/**"
  - "apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts"
  - "data/skill-catalog.json"
---

# STORY-12.W2.2 - Paridade do motor agnostico entre CLI e painel

## Acceptance Criteria

1. CLI e painel enviam o mesmo contrato versionado com `brand_pack`, `persona_pack` opcional e output root.
2. A selecao de pack no painel e explicita, legivel e recuperavel por nao desenvolvedores.
3. `doctor` verifica Python, Pillow, PyYAML, ImageMagick e opcionais com instrucoes acionaveis.
4. Outputs ficam em `projetos/{slug}/` com manifest, hashes, prompt sanitizado, legenda e status de gate.
5. Retry, cancelamento, aprovacao e retomada preservam idempotencia e isolamento do pack.
6. O comando documentado no `SKILL.md` funciona sem chave da OpenAI e usa o Codex CLI local quando IA textual e necessaria.

## Tasks

- [ ] Formalizar request/response compartilhado.
- [ ] Implementar doctor e bootstrap de dependencias.
- [ ] Adaptar CLI e runner do painel.
- [ ] Ajustar UI de selecao, erros e retomada.
- [ ] Cobrir paridade e estados de erro.

## File List

- A preencher pelo executor.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W2. |

