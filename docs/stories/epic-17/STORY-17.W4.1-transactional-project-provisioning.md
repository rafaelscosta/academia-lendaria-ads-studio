---
status: ReadyForHumanPilot
story_id: "17.W4.1"
title: "Provisionamento persistente antes da Jornada"
epic: 17
wave: "W4"
effort: 8h
deploy_type: none
task_mode: EXECUTAR
executor: "@dev"
quality_gate: "@architect"
depends_on: ["17.W3.2"]
involves_ui: true
architecture: "docs/architecture/project-provisioning.md"
---

# STORY-17.W4.1 - Provisionamento persistente antes da Jornada

## Story

**Como** operador que cria um projeto real
**Quero** que DB, briefing e raiz confinada sejam preparados antes da ativação
**Para** abrir a Jornada imediatamente sem enfraquecer o status read-only.

## Acceptance Criteria

1. Um POST local autenticado valida sessão Supabase, membership e payload
   estrito antes de qualquer mutação de filesystem.
2. A preparação DB é serializada e idempotente; projeto incompleto mantém
   `activeBriefRevisionId` nulo e fica invisível no overview.
3. A raiz é criada somente pelo worker confinado existente, sem arquivo
   sentinela, traversal, symlink ou path vindo do browser.
4. A ativação ocorre somente após raiz e brief válidos; replay do mesmo contrato
   não duplica entidades e divergência retorna conflito.
5. O GET de status continua sem escrita; raiz existente com zero artefatos gera
   ArtifactIndex vazio, raiz ausente não é sintetizada.
6. O fluxo real de criação da UI usa o provisionamento; demo permanece intacta.
7. Testes cobrem fault injection, concorrência, auth/tenant, filesystem e E2E
   criação -> Jornada em desktop/mobile.
8. APP-17 permanece `FAIL/NO_GO` e APP-19 bloqueada até um novo piloto humano.

## Tasks

- [x] Registrar opções A/B/C e decisão arquitetural antes do código.
- [x] Definir contrato HTTP, autoridade, saga, rollback e plano de testes.
- [x] Congelar REDs do worker, serviço e rota.
- [x] Implementar RPCs e `ProjectProvisioningService`.
- [x] Integrar UI persistente e preservar demo/recovery.
- [x] Rodar gates automáticos e materializar evidência.
- [x] Solicitar novo piloto humano; não reutilizar a sessão bloqueada.

## File List

- `docs/architecture/project-provisioning.md`
- `docs/stories/epic-17/STORY-17.W4.1-transactional-project-provisioning.md`
- `docs/stories/epic-17/evidence/STORY-17.W4.1.md`
- `docs/stories/epic-17/epic-17-state.json`
- `apps/academia-lendaria-ads-studio/supabase/migrations/20260715173000_project_provisioning.sql`
- `apps/academia-lendaria-ads-studio/supabase/tests/project_provisioning.sql`
- `apps/academia-lendaria-ads-studio/server/project-provisioning.ts`
- `apps/academia-lendaria-ads-studio/server/project-provisioning.test.ts`
- `apps/academia-lendaria-ads-studio/server/project-root-provisioning.test.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker-client.ts`
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.ts`
- `apps/academia-lendaria-ads-studio/server/project-status/service.test.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-adapters.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-composition.ts`
- `apps/academia-lendaria-ads-studio/server/composition/runtime-guards.ts`
- `apps/academia-lendaria-ads-studio/server/composition/routes/project-routes.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-provisioning.ts`
- `apps/academia-lendaria-ads-studio/src/lib/project-provisioning.test.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.ts`
- `apps/academia-lendaria-ads-studio/src/hooks/use-project-workspace.test.ts`
- `apps/academia-lendaria-ads-studio/e2e/story-17-w4-project-provisioning.mjs`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-project-provisioning/evidence.json`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-project-provisioning/desktop.png`
- `apps/academia-lendaria-ads-studio/design-qa-evidence/epic-17/w4-project-provisioning/mobile.png`

## Stop points

- Decisão estrutural divergente do documento de arquitetura.
- Escrita no GET de status ou `mkdir` direto fora do worker confinado.
- Uso de `service_role` sem JWT e membership validados.
- Projeto ativo antes de raiz e brief confirmados.
- Push, PR, deploy, APP-19 ou piloto humano sem nova autorização.
