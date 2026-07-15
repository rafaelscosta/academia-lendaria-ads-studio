---
status: ReadyForHumanPilot
story_id: "17.W4.3"
title: "Arquivamento seguro de projetos"
epic: 17
wave: "W4"
effort: 6h
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
depends_on: ["17.W4.1"]
involves_ui: true
---

# STORY-17.W4.3 - Arquivamento seguro de projetos

## Story

**Como** operador com projetos antigos ou inválidos
**Quero** arquivá-los sem hard delete
**Para** removê-los da operação corrente sem perder histórico ou arquivos.

## Acceptance Criteria

1. Cada card ativo oferece `Arquivar projeto` em controle separado do botão de
   abrir, sem elementos interativos aninhados.
2. A confirmação identifica o projeto e explica que dados, histórico e arquivos
   serão preservados, que a recuperação depende de suporte técnico; cancelar
   não escreve e falhar mantém o card com retry.
3. A persistência atualiza apenas `status='archived'`; nenhuma operação toca em
   `projetos/{slug}` ou faz hard delete.
4. Projetos arquivados e suas projeções deixam o cache, a lista e os seletores;
   o ativo cai para outro projeto ativo ou `null`, inclusive após reload.
5. `DELETE` direto de `anon` e `authenticated` em `marketing_projects` é
   revogado; `service_role` fica reservado para uma futura saga governada.
6. Testes cobrem confirmação, cancelamento, sucesso, falha/retry, teclado,
   hidratação, fallback ativo, RLS/privilégios e reload E2E.
7. O seletor do projeto ativo oferece acesso adjacente a `Gerenciar projetos`,
   sem duplicar a mutation fora da lista governada.

## Tasks

- [x] Materializar a mutation semântica de archive no controller/cache.
- [x] Filtrar status ativo em toda hidratação operacional.
- [x] Implementar card e diálogo acessíveis com estados busy/error/retry,
  contenção/restauração de foco e fundo inerte.
- [x] Serializar mutações por projeto e drenar escritas aceitas antes do archive.
- [x] Revogar DELETE direto e cobrir a política com pgTAP.
- [x] Validar lista -> archive -> reload sem alterar a raiz física.

## File List

- `docs/stories/epic-17/STORY-17.W4.3-safe-project-archival.md`
- `docs/stories/epic-17/evidence/STORY-17.W4.3.md`
- `docs/stories/epic-17/epic-17-state.json`
- `apps/academia-lendaria-ads-studio/src/components/projects-home.tsx`
- `apps/academia-lendaria-ads-studio/src/components/projects-home.test.tsx`
- `apps/academia-lendaria-ads-studio/src/components/project-hydration-boundary.tsx`
- `apps/academia-lendaria-ads-studio/src/components/unified-shell.tsx`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.ts`
- `apps/academia-lendaria-ads-studio/src/stores/project-store.test.ts`
- `apps/academia-lendaria-ads-studio/src/index.css`
- `apps/academia-lendaria-ads-studio/src/lib/demo-mode.ts`
- `apps/academia-lendaria-ads-studio/src/lib/supabase.ts`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715194500_safe_project_archival.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/project_archival.sql`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w4-3-project-archival.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/02-project-list-no-delete.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/04-project-archive-action.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-pilot-findings/05-project-archive-confirmation.png`

## Explicitly out of scope

- Exclusão permanente e liberação do slug. Isso exige uma story futura com
  owner confirmado, quarantine confinada, idempotência e recovery DB/filesystem.
- O projeto arquivado continua ocupando seu slug e preservando sua raiz.
- Restauração pelo próprio operador não integra esta story; a copy da
  confirmação encaminha essa recuperação para suporte técnico.

## Stop points

- Hard delete a partir do browser.
- Remover/renomear a raiz física nesta story.
- Sumir com o card antes do commit autoritativo ou perder dados após falha.
