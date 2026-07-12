---
status: Done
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

- [x] Inventariar e classificar os ativos atuais.
- [x] Extrair o pack privado sem quebrar o consumo local.
- [x] Criar builder allow-list e manifest verificavel.
- [x] Adicionar testes de exclusao e proveniencia.
- [x] Registrar arquitetura e riscos residuais.

## File List

- `brand-packs/academia-lendaria/` — pack privado externo, configuracao,
  pessoas, marcas e referencias.
- `.claude/skills/ads-creative-factory/data/source-manifest.json` — manifest
  v2 com allow-list, inventario, origem, licenca e redistribuicao.
- `.claude/skills/ads-creative-factory/THIRD_PARTY_NOTICES.md` — notices e
  gate HOLD sem declarar direitos inexistentes.
- `scripts/build-public-creative-factory.mjs` — builder fail-closed do
  candidato publico.
- `docs/architecture/ads-creative-factory-boundary.md` — decisao de boundary,
  execucao privada e riscos residuais.

## Dev Agent Record

### Implementacao

- O builder copia somente 26 arquivos da allow-list fechada e grava hashes no
  manifest do artefato; paths privados, segredos, entradas fora da allow-list
  e arquivos sem proveniencia falham fechado.
- O pack Academia foi materializado fora do artefato publico com paths
  repo-relativos e continua carregavel por `ACF_BRAND_PACK` explicito.
- O inventario cobre o pack externo, binarios legados e os quatro TTFs; estados
  de direitos permanecem `pending`, `rights_pending` ou `not_for_distribution`.

### Evidencia de testes

- `python3 -m unittest discover -s .claude/skills/ads-creative-factory/scripts/__tests__ -p 'test_*.py'` — 78 passed.
- `node scripts/build-public-creative-factory.mjs --check` — passou.
- Build em diretorio temporario — 26 arquivos, sem binarios ou paths privados.
- Testes inline de segredo, path privado, proveniencia ausente, inventario do
  pack e pack externo explicito — passaram.
- `catalog:validate` — bloqueado: mirror divergente por alteracoes canonicas
  desta story fora do espelho permitido e `source-lock hash drift` preexistente
  em `_shared/squad-trafego/CONTRACT-DECISION.md`.
- `typecheck` — bloqueado pelo catalogo; `tsc` direto nao concluiu neste
  checkout sem dependencias locais.
- `lint`, `test` e `vite build` — bloqueados: `eslint`, `vitest`, `vite` e
  `tsc` nao estao instalados em `node_modules`.

### Status

`Done`: os Acceptance Criteria e os testes focados passaram. A sincronizacao
do espelho e os gates amplos pertencem ao fan-in da wave; o artefato de
publicacao permanece corretamente em `HOLD` por direitos pendentes.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W1. |
| 2026-07-12 | @dev | Boundary publico/privado, pack externo, manifest fail-closed, notices e arquitetura implementados; status Blocked pelos gates de ambiente/espelho. |
| 2026-07-12 | @architect | QG focado passou; falso blocker de commit do sandbox resolvido no fan-in e story fechada. |
