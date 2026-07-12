---
status: Done
story_id: "13.W2.1"
title: "Publicacao e validacao externa da skill"
epic: 13
wave: "W2"
task_mode: PUBLICAR
cli: codex
executor: "@devops"
quality_gate: "@qa"
repo_target: "marketingLendario/cohort-de-marketing"
accountable: "Rafael Costa"
depends_on: ["13.W1.1", "13.W1.2"]
consumes_artifacts_of: ["13.W1.1", "13.W1.2"]
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/scripts/doctor.py"
  - ".claude/skills/ads-creative-factory/scripts/__tests__/test_doctor.py"
  - ".agents/skills/ads-creative-factory/**"
  - "dist/ads-creative-factory/**"
  - "docs/qa/epic-13-public-release.md"
  - "docs/qa/evidence/epic-13/public-clean-clone-ai.png"
  - "docs/stories/epic-13/EPIC-13-EVIDENCE.md"
---

# STORY-13.W2.1 - Publicacao e validacao externa da skill

## Acceptance Criteria

1. Verifier emite `PASS` e o inventario e deterministico.
2. PR publico contem somente o artefato allow-listed.
3. Clone limpo valida instalacao, doctor fail-closed e geracao sintetica por CLI.
4. Leak scan do repositorio publico retorna zero achados privados.
5. Release versionado e documentado sem publicacao automatica de anuncios.

## Tasks

- [x] Corrigir o doctor para falhar fechado sem pack explicito.
- [x] Construir o candidato publico com verdict `PASS`.
- [x] Publicar canonical, mirror, catalogo, regras e documentacao por PR.
- [x] Validar branch remota em clone limpo com pack sintetico e Codex real.
- [x] Mergear e validar novamente a `main` publica.

## File List

- `.claude/skills/ads-creative-factory/scripts/doctor.py`
- `.claude/skills/ads-creative-factory/scripts/__tests__/test_doctor.py`
- `.agents/skills/ads-creative-factory/` (espelho literal)
- `scripts/verify-public-creative-factory.mjs`
- `scripts/verify-public-creative-factory.test.mjs`
- `docs/qa/epic-13-public-release.md`
- `docs/qa/evidence/epic-13/public-clean-clone-ai.png`
- `docs/stories/epic-13/EPIC-13-EVIDENCE.md`

## Dev Agent Record

- Public PR: `marketingLendario/cohort-de-marketing#4`.
- Merge commit: `053f04289bbffea5c245f04433e965dd8f4a2f6a`.
- Post-merge clone: 31 skills, 41 edges, mirror e pack externo aprovados.
- Codex real: candidato bruto gerado; SHA-256 `a3c12d06ffa38b8a15fa6d7fa8a48f7aeca0965da90c7c3353d6a39469b1f5ea`.

## Change Log

| Data | Agente | Mudanca |
|---|---|---|
| 2026-07-12 | @dev | Doctor fail-closed corrigido e package reconstruido. |
| 2026-07-12 | @qa | Clone limpo, mapa, renderer e Codex real validados. |
| 2026-07-12 | @devops | PR #4 mergeado e main publica revalidada. |
