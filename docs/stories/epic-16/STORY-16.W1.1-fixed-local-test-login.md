---
status: Done
story_id: "16.W1.1"
title: "Credencial fixa e autorreparavel no launcher local"
epic: 16
wave: "W1"
task_mode: IMPLEMENTAR
cli: codex
executor: "@dev"
quality_gate: "@qa"
depends_on: ["9.W1.1", "8.W3.3"]
file_scope: exclusive
touched_paths:
  - "apps/academia-lendaria-ads-studio/scripts/ensure-local-demo.mjs"
  - "apps/academia-lendaria-ads-studio/scripts/ensure-local-demo.test.mjs"
  - "apps/academia-lendaria-ads-studio/scripts/seed-local-demo.mjs"
  - "apps/academia-lendaria-ads-studio/package.json"
  - "scripts/marketing-studio.mjs"
  - "scripts/marketing-studio.test.mjs"
  - "README.md"
  - "apps/academia-lendaria-ads-studio/README.md"
  - "docs/stories/epic-16/**"
---

# STORY-16.W1.1 - Credencial fixa e autorreparavel no launcher local

## Acceptance Criteria

1. O opt-in local garante `demo@academialendaria.local` / `adsfactory` em todo `start`.
2. Reexecutar `start` com o Studio aberto restaura a senha alterada.
3. A operacao preserva usuarios, memberships, projetos e campanhas existentes.
4. A conta recebe um workspace local dedicado quando ainda nao possui acesso.
5. Um endpoint Supabase remoto e recusado antes de qualquer mutacao.
6. A senha nao aparece no readiness nem na saida do launcher.
7. Testes unitarios, launcher, lint e typecheck passam.

## Tasks

- [x] Materializar epic e story.
- [x] Criar o garantidor local idempotente e nao destrutivo.
- [x] Integrar o opt-in ao launcher e ao caminho idempotente de `start`.
- [x] Compartilhar a credencial canonica com o seed de dados demo.
- [x] Adicionar testes de seguranca, criacao e restauracao.
- [x] Ativar a flag neste checkout e validar login apos troca de senha.
- [x] Rodar regressao e consolidar evidencias.

## File List

- `apps/academia-lendaria-ads-studio/scripts/ensure-local-demo.mjs`
- `apps/academia-lendaria-ads-studio/scripts/ensure-local-demo.test.mjs`
- `apps/academia-lendaria-ads-studio/scripts/seed-local-demo.mjs`
- `apps/academia-lendaria-ads-studio/package.json`
- `scripts/marketing-studio.mjs`
- `scripts/marketing-studio.test.mjs`
- `README.md`
- `apps/academia-lendaria-ads-studio/README.md`
- `docs/stories/epic-16/EPIC-16-LOCAL-TEST-RELIABILITY.md`
- `docs/stories/epic-16/EPIC-16-EVIDENCE.md`
- `docs/stories/epic-16/epic-16-state.json`

## QA Record

- A senha demo foi trocada por uma senha temporaria e o login fixo foi rejeitado
  antes do reparo.
- Um segundo `start`, com o Studio ja aberto, restaurou a senha e o Playwright
  autenticou em `/projects` com a credencial canonica.
- Antes: 1 usuario, 0 workspaces, 0 projetos e 0 campanhas. Depois: 1 usuario,
  1 workspace demo, 0 projetos e 0 campanhas; nenhuma entidade preexistente foi
  removida.
- O readiness registrou `demo-auth: ready` e nao continha e-mail ou senha.
- 550 testes Vitest passaram, 5 ficaram skipped; 13 testes operacionais passaram.
- Catalogo, lint, typecheck, build web e build server passaram.
