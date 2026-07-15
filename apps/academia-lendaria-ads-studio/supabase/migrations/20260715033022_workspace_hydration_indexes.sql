-- STORY-18.W1.1 — índices das projeções paginadas de workspace/detalhe.
--
-- Somente índices B-tree aditivos: nenhuma policy, grant, função ou limite do
-- Data API é alterado. A coluna `id` fecha a ordem total usada por range().

create index if not exists marketing_projects_workspace_name_id_idx
  on public.marketing_projects (workspace_id, name, id);

create index if not exists project_brief_revisions_workspace_revision_id_idx
  on public.project_brief_revisions (workspace_id, revision desc, id);

create index if not exists project_artifacts_workspace_created_id_idx
  on public.project_artifacts (workspace_id, created_at desc, id);

create index if not exists skill_runs_workspace_created_id_idx
  on public.skill_runs (workspace_id, created_at desc, id);

create index if not exists campaign_plan_revisions_workspace_revision_id_idx
  on public.campaign_plan_revisions (workspace_id, revision desc, id);

create index if not exists weekly_panels_workspace_week_revision_id_idx
  on public.ads_weekly_panels (workspace_id, week_start desc, revision desc, id);

create index if not exists project_artifacts_workspace_project_created_id_idx
  on public.project_artifacts (workspace_id, project_id, created_at desc, id);

create index if not exists skill_runs_workspace_project_created_id_idx
  on public.skill_runs (workspace_id, project_id, created_at desc, id);
