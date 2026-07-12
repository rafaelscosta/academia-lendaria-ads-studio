---
status: Ready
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
