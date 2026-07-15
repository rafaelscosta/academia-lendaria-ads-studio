-- STORY-18.W1.1 — índices das projeções paginadas de workspace/detalhe.
--
-- Somente índices B-tree aditivos: nenhuma policy, grant, função ou limite do
-- Data API é alterado. `id` é o cursor único e imutável da paginação keyset.

create index if not exists marketing_projects_workspace_id_keyset_idx
  on public.marketing_projects (workspace_id, id);

create index if not exists project_brief_revisions_workspace_id_keyset_idx
  on public.project_brief_revisions (workspace_id, id);

create index if not exists project_artifacts_workspace_id_keyset_idx
  on public.project_artifacts (workspace_id, id);

create index if not exists skill_runs_workspace_id_keyset_idx
  on public.skill_runs (workspace_id, id);

create index if not exists campaign_plan_revisions_workspace_id_keyset_idx
  on public.campaign_plan_revisions (workspace_id, id);

create index if not exists weekly_panels_workspace_id_keyset_idx
  on public.ads_weekly_panels (workspace_id, id);

create index if not exists project_artifacts_workspace_project_id_keyset_idx
  on public.project_artifacts (workspace_id, project_id, id);

create index if not exists skill_runs_workspace_project_id_keyset_idx
  on public.skill_runs (workspace_id, project_id, id);
