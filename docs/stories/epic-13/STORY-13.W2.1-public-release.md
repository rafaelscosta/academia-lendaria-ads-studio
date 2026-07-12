---
status: Ready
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
---

# STORY-13.W2.1 - Publicacao e validacao externa da skill

## Acceptance Criteria

1. Verifier emite `PASS` e o inventario e deterministico.
2. PR publico contem somente o artefato allow-listed.
3. Clone limpo valida instalacao, doctor fail-closed e geracao sintetica por CLI.
4. Leak scan do repositorio publico retorna zero achados privados.
5. Release versionado e documentado sem publicacao automatica de anuncios.
