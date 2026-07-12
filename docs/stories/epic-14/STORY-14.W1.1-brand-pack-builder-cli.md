---
status: Done
story_id: "14.W1.1"
title: "Builder CLI deterministico de Brand Pack"
epic: 14
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: []
file_scope: exclusive
touched_paths:
  - ".claude/skills/ads-creative-factory/scripts/build_brand_pack.py"
  - ".claude/skills/ads-creative-factory/scripts/__tests__/test_build_brand_pack.py"
  - ".claude/skills/ads-creative-factory/SKILL.md"
  - ".agents/skills/ads-creative-factory/**"
---

# STORY-14.W1.1 - Builder CLI deterministico de Brand Pack

## Acceptance Criteria

1. Um `DESIGN.md` Google-spec valido gera Brand Pack v1 sem edicao manual.
2. Paleta, tipografia, voz e formatos possuem mapeamento deterministico e
   acionavel quando faltarem tokens obrigatorios.
3. O source e ativos opcionais sao copiados com paths relativos e rights ids.
4. O builder exige declaracao de direitos, gera preview e valida o resultado
   com o loader canonico antes de concluir.
5. Saida JSON permite integracao por outro processo sem parsing de logs.

## Tasks

- [x] Implementar parser e mapeamento de tokens.
- [x] Materializar pack, source, ativos e preview.
- [x] Aplicar validacao fail-closed do contrato v1.
- [x] Cobrir sucesso, token ausente, traversal e direitos ausentes.
- [x] Documentar a invocacao CLI na skill canonica e sincronizar o mirror.

## File List

- `.claude/skills/ads-creative-factory/scripts/build_brand_pack.py`
- `.claude/skills/ads-creative-factory/scripts/__tests__/test_build_brand_pack.py`
- `.claude/skills/ads-creative-factory/SKILL.md`
- `.agents/skills/ads-creative-factory/` (espelho literal)

## Dev Agent Record

- 5 testes do builder aprovados.
- Mirror canonico validado por `diff -qr` sem divergencias.
- Saida atomica e contrato v1 validados pelo `pack_loader` antes da promocao.
