---
status: Ready
story_id: "12.W1.1"
title: "Boundary publico/privado e manifest de redistribuicao"
epic: 12
wave: "W1"
parent_epic: "docs/stories/epic-12/EPIC-12-AGNOSTIC-CREATIVE-ENGINE.md"
effort: 6h
deploy_type: none
task_mode: CRIAR
cli: codex
executor: "@dev"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: []
consumes_artifacts_of: []
file_scope: exclusive
touched_paths:
  - "brand-packs/academia-lendaria/**"
  - ".claude/skills/ads-creative-factory/data/source-manifest.json"
  - ".claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md"
  - "scripts/build-public-creative-factory.mjs"
  - "docs/architecture/ads-creative-factory-boundary.md"
---

# STORY-12.W1.1 - Boundary publico/privado e manifest de redistribuicao

## Acceptance Criteria

1. Ativos, pessoas e configuracao Academia vivem fora do pacote publicavel.
2. O builder usa allow-list e falha se detectar path privado, segredo ou arquivo sem proveniencia.
3. O manifest cobre todos os arquivos binarios e fontes com origem, licenca e status de redistribuicao.
4. A execucao privada continua possivel por pack externo explicito.
5. `THIRD_PARTY_NOTICES.md` reflete o estado real e nao declara liberacao inexistente.

## Tasks

- [ ] Inventariar e classificar os ativos atuais.
- [ ] Extrair o pack privado sem quebrar o consumo local.
- [ ] Criar builder allow-list e manifest verificavel.
- [ ] Adicionar testes de exclusao e proveniencia.
- [ ] Registrar arquitetura e riscos residuais.

## File List

- A preencher pelo executor.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W1. |

