---
status: Done
story_id: "12.W3.1"
title: "Gate de publicacao com E2E multibrand e leak scan"
epic: 12
wave: "W3"
parent_epic: "docs/stories/epic-12/EPIC-12-AGNOSTIC-CREATIVE-ENGINE.md"
effort: 8h
deploy_type: none
task_mode: VALIDAR
cli: codex
executor: "@qa"
quality_gate: "@architect"
repo_target: "rafaelscosta/academia-lendaria-ads-studio"
accountable: "Rafael Costa"
depends_on: ["12.W2.1", "12.W2.2"]
consumes_artifacts_of: ["12.W2.1", "12.W2.2"]
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/**"
  - ".agents/skills/ads-creative-factory/**"
  - "scripts/build-public-creative-factory.mjs"
  - "scripts/verify-public-creative-factory.mjs"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/**"
  - "apps/academia-lendaria-ads-studio/src/components/creative-factory/**"
  - "apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts"
  - "apps/academia-lendaria-ads-studio/e2e/epic-12-agnostic-factory.mjs"
  - "docs/qa/epic-12-agnostic-creative-engine.md"
  - "docs/qa/evidence/epic-12/**"
  - "docs/stories/epic-12/EPIC-12-EVIDENCE.md"
  - "dist/ads-creative-factory/**"
---

# STORY-12.W3.1 - Gate de publicacao com E2E multibrand e leak scan

## Acceptance Criteria

1. Duas marcas sinteticas executam CLI e painel, geram imagem e legenda e nao compartilham estado.
2. O pack Academia roda no ambiente privado, mas nenhum de seus arquivos ou termos entra no pacote publico.
3. Leak scan cobre nomes, marcas, paths absolutos, segredos, EXIF e referencias a ativos privados.
4. Build publicavel e deterministico: duas execucoes sobre a mesma arvore produzem o mesmo inventario e hashes.
5. Testes Python, Node, typecheck, lint, builds e Playwright aplicaveis passam com evidencia real.
6. O verdict distingue `PASS`, `HOLD_RIGHTS` e `FAIL_TECHNICAL`; publicacao nao ocorre automaticamente.

## Tasks

- [x] Criar builder/verifier deterministico e fixtures multibrand.
- [x] Executar E2E CLI e painel em desktop/mobile.
- [x] Executar leak, secret, EXIF e rights scans.
- [x] Consolidar logs, hashes, screenshots e resultados.
- [x] Emitir verdict e atualizar o estado do epic.

## File List

- `.claude/skills/ads-creative-factory/{SKILL.md,THIRD_PARTY_NOTICES.md,data/source-manifest.json,scripts/finish.py}`
- `.agents/skills/ads-creative-factory/` (espelho literal)
- `scripts/build-public-creative-factory.mjs`
- `scripts/verify-public-creative-factory.mjs`
- `apps/academia-lendaria-ads-studio/server/app.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/{runner.ts,creative-factory.test.ts}`
- `apps/academia-lendaria-ads-studio/src/components/creative-factory/{real-creative-factory.tsx,real-creative-factory.test.tsx}`
- `apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/generated/skill-catalog.ts`
- `apps/academia-lendaria-ads-studio/e2e/epic-12-agnostic-factory.mjs`
- `docs/qa/epic-12-agnostic-creative-engine.md`
- `docs/qa/evidence/epic-12/`
- `docs/stories/epic-12/EPIC-12-EVIDENCE.md`

## Dev Agent Record

- Verifier final: `HOLD_RIGHTS`, com todos os checks tecnicos aprovados.
- Testes: 90 Python e 544 Node aprovados; 5 Node ignorados pelo baseline.
- E2E: 2 packs x 2 viewports no app real; zero erro, falha de request ou overflow.
- Codex: 2 geracoes reais por sessao local ChatGPT, sem API keys.
- Direitos: 36 entradas publicas pendentes; nenhuma publicacao executada.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @po | Story materializada e validada para W3. |
| 2026-07-12 | @qa | Gate deterministico, E2E multibrand e scans implementados e executados. |
| 2026-07-12 | @architect | Implementacao aprovada; publicacao mantida em HOLD_RIGHTS. |
