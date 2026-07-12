---
status: Done
story_id: "14.W2.1"
title: "Service e API de Brand Pack por projeto"
epic: 14
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["14.W1.1"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/creative-factory/brand-pack-builder.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/brand-pack-builder.test.ts"
  - "apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts"
  - "apps/academia-lendaria-ads-studio/server/app.ts"
---

# STORY-14.W2.1 - Service e API de Brand Pack por projeto

## Acceptance Criteria

1. O BFF gera preview sem persistir e salva somente apos confirmacao explicita.
2. O pack e materializado em `projetos/{slug}/brand-pack/` por boundary
   confinado e atomico.
3. Upload opcional de logo aceita somente formatos e tamanho allow-listed.
4. O catalogo retorna o pack do projeto sem expor path absoluto.
5. O runner aceita a referencia relativa somente dentro de roots autorizados.

## Tasks

- [x] Criar service para invocar e validar o builder canonico.
- [x] Adicionar endpoints de preview e persistencia.
- [x] Descobrir pack por projeto e estender o boundary do runner.
- [x] Cobrir isolamento, upload invalido e falhas acionaveis.

## File List

- `apps/academia-lendaria-ads-studio/server/creative-factory/brand-pack-builder.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/brand-pack-builder.test.ts`
- `apps/academia-lendaria-ads-studio/server/creative-factory/runner.ts`
- `apps/academia-lendaria-ads-studio/server/app.ts`

## Dev Agent Record

- Preview em temp root sem persistencia.
- Save confinado em `projetos/{slug}/brand-pack`, com manifesto gravado por ultimo.
- Catalogo de projeto retorna somente path relativo.
- Upload allow-listed em PNG, JPEG ou WebP ate 4 MB, com magic bytes verificados.
