# STORY-15.W1.2 — Paridade privada da Creative Factory 2.2.1

## Status

Done

## Contexto

O piloto operacional da Aula 3 encontrou um retângulo opaco ao compor um logo
SVG. O hotfix público 2.2.1 preserva o alpha durante a rasterização. Como o Ads
Studio opera a mesma skill localmente, os mirrors privados e o catálogo dinâmico
precisam consumir a mesma versão.

## Critérios de aceite

- [x] Skills `.claude` e `.agents` incorporam o hotfix público 2.2.1.
- [x] Teste Python de regressão da transparência passa no repositório privado.
- [x] Serviço de catálogo reporta `factoryVersion: 2.2.1`.
- [x] Mirrors privados permanecem byte a byte idênticos.
- [x] Catálogo, typecheck, lint, testes e builds passam.
- [x] Não há alteração no gate humano de publicação de anúncios.

## File List

- `.claude/skills/ads-creative-factory/SKILL.md`
- `.claude/skills/ads-creative-factory/scripts/alib.py`
- `.claude/skills/ads-creative-factory/scripts/catalog_loader.py`
- `.claude/skills/ads-creative-factory/scripts/__tests__/test_factory_catalog_runtime.py`
- `.claude/skills/ads-creative-factory/source-manifest.json`
- `.agents/skills/ads-creative-factory/**`
- `apps/academia-lendaria-ads-studio/server/creative-factory/catalog.test.ts`

## Validação

- Node `22.16.0`.
- 123 testes Python aprovados.
- Catálogo: 31 skills, 41 edges e 31 em paridade completa.
- 555 testes JS/TS aprovados; 5 skipped esperados.
- Typecheck, lint, build web e build server aprovados.
