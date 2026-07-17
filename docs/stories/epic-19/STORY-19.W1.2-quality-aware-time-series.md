---
status: Draft
story_id: "19.W1.2"
title: "Séries históricas conscientes de qualidade"
epic: 19
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["19.W1.1", "PUB-17.W2.3"]
file_scope: shared
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/data-series.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/data-series.test.ts"
  - "apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/data-quality-series.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/data-quality-series.test.tsx"
  - "apps/academia-lendaria-ads-studio/data/data-cockpit.yaml"
  - "apps/academia-lendaria-ads-studio/data/data-cockpit.schema.json"
  - "docs/stories/epic-19/**"
---

# STORY-19.W1.2 - Séries históricas conscientes de qualidade

## Objetivo

Construir séries que preservem selo, fonte, janela e lacunas em vez de apresentar precisão falsa.

## Acceptance Criteria

1. Pontos distinguem Real, Estimado e não fornecido visual e semanticamente.
2. Janelas incompatíveis não são conectadas como série homogênea.
3. Gaps e revisões são visíveis e navegáveis até a fonte.
4. Agregações usam regras declaradas em configuração validada.
5. Tela permanece legível em desktop e mobile sem esconder qualidade.

## Tasks

- [ ] Confirmar contratos upstream e cobertura de PR.
- [ ] Congelar fixtures, configuração e testes.
- [ ] Implementar dentro da File List aprovada.
- [ ] Registrar evidência sanitizada e auditoria de rede.
- [ ] Atualizar checkboxes, File List real e epic state.

## File List proposta

- `apps/academia-lendaria-ads-studio/src/lib/data-series.ts`
- `apps/academia-lendaria-ads-studio/src/lib/data-series.test.ts`
- `apps/academia-lendaria-ads-studio/src/components/project-weeks.tsx`
- `apps/academia-lendaria-ads-studio/src/components/data-quality-series.tsx`
- `apps/academia-lendaria-ads-studio/src/components/data-quality-series.test.tsx`
- `apps/academia-lendaria-ads-studio/data/data-cockpit.yaml`
- `apps/academia-lendaria-ads-studio/data/data-cockpit.schema.json`
- `docs/stories/epic-19/**`

## Validação

- Golden series com janelas/gaps/revisões.
- Semantic component tests.
- Screens desktop/mobile.

## Stop Conditions

- Gráfico conectar pontos não comparáveis sem aviso.
- Agregação inferir valor ausente.

