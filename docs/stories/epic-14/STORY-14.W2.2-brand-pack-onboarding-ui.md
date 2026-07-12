---
status: Done
story_id: "14.W2.2"
title: "Onboarding visual de Brand Pack"
epic: 14
wave: "W2"
task_mode: IMPLEMENTAR
cli: codex
executor: "@ux-design-expert"
quality_gate: "@qa"
depends_on: ["14.W1.1", "14.W2.1"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts"
  - "apps/academia-lendaria-ads-studio/src/lib/project-domain.ts"
  - "apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx"
  - "apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx"
  - "apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts"
  - "apps/academia-lendaria-ads-studio/src/index.css"
  - "apps/academia-lendaria-ads-studio/src/stores/project-store.ts"
---

# STORY-14.W2.2 - Onboarding visual de Brand Pack

## Acceptance Criteria

1. Operador cria o pack a partir do `DESIGN.md` confirmado sem tocar em JSON.
2. Fluxo mostra nome, cores, tipografia, ativos e estado de direitos antes de salvar.
3. Declaracao de direitos e obrigatoria e possui linguagem clara.
4. Pack salvo entra no seletor e fica ativo na campanha corrente.
5. Erros preservam os dados preenchidos e oferecem tentativa novamente.
6. Controles funcionam por teclado e em 390 px e 1440 px sem overlap.

## Tasks

- [x] Adicionar client de preview/build.
- [x] Implementar wizard compacto dentro da Creative Factory.
- [x] Atualizar seletor e persistencia da referencia do pack.
- [x] Cobrir estados vazio, preview, sucesso e erro.
- [x] Ajustar CSS responsivo e acessibilidade.

## File List

- `apps/academia-lendaria-ads-studio/src/lib/creative-factory-runtime.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-domain.ts`
- `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.tsx`
- `apps/academia-lendaria-ads-studio/src/components/creative-factory/real-creative-factory.test.tsx`
- `apps/academia-lendaria-ads-studio/src/components/traffic-campaign-workspace.tsx`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.ts`

## Dev Agent Record

- Fluxo testado: abrir builder, confirmar direitos, revisar, salvar e ativar.
- Pack de projeto persiste `id` e path relativo no contrato de geracao.
- Typecheck aprovado apos catalogo e mirror canonico validados.
- Persistencia imediata protege o save mesmo quando o contexto fecha antes do debounce comum.
