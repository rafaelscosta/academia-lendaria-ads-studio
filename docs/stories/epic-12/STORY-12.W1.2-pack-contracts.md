---
status: Done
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

- [x] Especificar schemas e exemplos sinteticos.
- [x] Implementar loader imutavel e validacao estrutural.
- [x] Implementar confinamento de paths e direitos.
- [x] Cobrir sucesso, erro, traversal, symlink e no-bleed.

## File List

- `.claude/skills/ads-creative-factory/schemas/brand-pack.v1.schema.json`
- `.claude/skills/ads-creative-factory/schemas/persona-pack.v1.schema.json`
- `.claude/skills/ads-creative-factory/scripts/pack_loader.py`
- `.claude/skills/ads-creative-factory/scripts/__tests__/test_pack_loader.py`
- `.claude/skills/ads-creative-factory/fixtures/packs/brand-alpha/pack.json`
- `.claude/skills/ads-creative-factory/fixtures/packs/brand-alpha/assets/reference.txt`
- `.claude/skills/ads-creative-factory/fixtures/packs/brand-beta/pack.json`
- `.claude/skills/ads-creative-factory/fixtures/packs/brand-beta/assets/reference.txt`
- `.claude/skills/ads-creative-factory/fixtures/packs/persona-alpha/pack.json`
- `.claude/skills/ads-creative-factory/fixtures/packs/persona-alpha/assets/portrait.txt`
- `.claude/skills/ads-creative-factory/fixtures/packs/persona-beta/pack.json`
- `.claude/skills/ads-creative-factory/fixtures/packs/persona-beta/assets/portrait.txt`

## Dev Agent Record

### Implementacao

- Criados contratos JSON Schema v1 separados para brand e persona, com campos obrigatorios de identidade, estilo, voz, assets e direitos; objetos fechados com `additionalProperties: false`.
- Criado loader fail-closed sem cache ou estado global: valida versao/tipo/estrutura, exige direitos declarados por asset, resolve paths relativos ao root, rejeita traversal, paths ausentes e symlink escape, e retorna dados imutaveis.
- Adicionados quatro packs sinteticos com direitos explicitamente `redistributable: false`; nenhum asset privado ou direito de redistribuicao foi inventado.

### Testes e gates

- `python3 -m unittest discover -s .claude/skills/ads-creative-factory/scripts/__tests__ -p 'test_pack_loader.py'`: 9 passed.
- `python3 -m unittest discover -s .claude/skills/ads-creative-factory/scripts/__tests__ -p 'test_*.py'`: 87 passed.
- `Draft202012Validator.check_schema` e validacao dos quatro fixtures: passed.
- `git diff --check` e `python3 -m compileall`: passed.
- `npm run catalog:validate`: bloqueado por divergencia do espelho `.agents` causada pelos novos arquivos fora dos `touched_paths`, alem de drift pre-existente em `_shared/squad-trafego/CONTRACT-DECISION.md`.
- `npx tsc -b`, `npx eslint .`, `npx vitest run` e `npx vite build`: indisponiveis porque os binarios locais nao estao instalados e o ambiente nao tem acesso ao npm (`ENOTFOUND registry.npmjs.org`).
- Commit convencional e ACK sao materializados pelo fan-in, pois o sandbox do worker nao escreve no indice Git pai.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W1. |
| 2026-07-12 | @dev | Implementados schemas v1, loader fail-closed, fixtures sinteticos, testes de seguranca e isolamento; ACs concluidos. |
| 2026-07-12 | @qa | QG focado passou; falso blocker de commit do sandbox resolvido no fan-in e story fechada. |
