---
status: Draft
story_id: "17.W1.1"
title: "Intake e retomada com ProjectBrief v1"
epic: 17
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["GATE-0", "PUB-16.W1.1"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/lib/project-repository.ts"
  - "apps/academia-lendaria-ads-studio/src/stores/project-store.ts"
  - "docs/stories/epic-17/**"
---

# STORY-17.W1.1 - Intake e retomada com ProjectBrief v1

## Objetivo

Consumir o contrato público ProjectBrief v1 para criar, importar, retomar e trocar projetos sem um modelo privado divergente.

## Acceptance Criteria

1. Import v1 cria ou atualiza projeto por revisão autoritativa e mantém proveniência de campos.
2. Documento 0.1.0 usa a migração pública ou adapter versionado comprovadamente equivalente.
3. Retry idempotente não duplica projeto, artefato ou evento.
4. Conflito de revisão preserva o vencedor e oferece recuperação ao operador.
5. Reload e troca de projeto recuperam o mesmo estado persistente.
6. Contrato público é vendorizado/gerado com versão e hash, não copiado manualmente.

## Tasks

- [ ] Confirmar baseline e cobertura de PR.
- [ ] Congelar contratos, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Rodar testes incrementais e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/generated/project-brief-schema.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-briefing.test.tsx`
- `apps/academia-lendaria-ads-studio/src/lib/project-repository.ts`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.ts`
- `docs/stories/epic-17/**`

## Validação

- Unitários de migração, revisão e idempotência.
- Integração com store persistente.
- Browser smoke de import, reload e troca de projeto.

## Stop Conditions

- Contrato privado perder campo ou semântica pública.
- Import exigir mutação fora do projeto autorizado.

