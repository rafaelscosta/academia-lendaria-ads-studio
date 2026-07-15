---
status: Draft
story_id: "18.W2.2"
title: "Redação central de evidências e intake"
epic: 18
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["18.W2.1"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.ts"
  - "apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.ts"
  - "apps/academia-lendaria-ads-studio/server/project-intake.test.ts"
  - "apps/academia-lendaria-ads-studio/server/local-skill-runner.ts"
  - "apps/academia-lendaria-ads-studio/data/runtime-governance.yaml"
  - "apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/**"
  - "docs/stories/epic-18/**"
---

# STORY-18.W2.2 - Redação central de evidências e intake

## Objetivo

Aplicar uma política única de minimização e redação antes de persistir ou exportar input, logs, propostas e evidências.

## Acceptance Criteria

1. Policy cobre secrets, PII conhecida, paths absolutos e credenciais em formatos permitidos.
2. Redação ocorre antes da persistência/export, não somente na renderização.
3. Hash/proveniência continuam verificáveis sem conteúdo bruto quando possível.
4. False positives e false negatives conhecidos viram fixtures versionadas.
5. Logs de redaction informam categoria e contagem, nunca o valor removido.

## Tasks

- [ ] Medir baseline e confirmar cobertura de PR.
- [ ] Congelar configuração, fixtures e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Comparar antes/depois e registrar evidência sanitizada.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/server/evidence-privacy.ts`
- `apps/academia-lendaria-ads-studio/server/evidence-privacy.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.ts`
- `apps/academia-lendaria-ads-studio/server/project-intake.test.ts`
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts`
- `apps/academia-lendaria-ads-studio/data/runtime-governance.yaml`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/privacy-fixtures/**`
- `docs/stories/epic-18/**`

## Validação

- Corpus sintético de secrets/PII/paths.
- Integração intake -> job -> evidence.
- Scan final de fixtures e outputs.

## Stop Conditions

- Redaction destruir dado necessário para decisão humana sem rota de acesso autorizado.
- Teste precisar incorporar segredo real.

