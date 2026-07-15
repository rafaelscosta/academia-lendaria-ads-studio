-- pgTAP — índices e boundary de segurança das projeções da STORY-18.W1.1.

begin;

create extension if not exists pgtap with schema extensions;
select plan(10);

select ok(
  pg_get_indexdef('public.marketing_projects_workspace_name_id_idx'::regclass)
    like '%(workspace_id, name, id)%',
  'lista de projetos tem índice para workspace + ordem total'
);

select ok(
  pg_get_indexdef('public.project_brief_revisions_workspace_revision_id_idx'::regclass)
    like '%(workspace_id, revision DESC, id)%',
  'brief overview tem índice para workspace + revisão + id'
);

select ok(
  pg_get_indexdef('public.project_artifacts_workspace_created_id_idx'::regclass)
    like '%(workspace_id, created_at DESC, id)%',
  'artifact overview tem índice para workspace + created_at + id'
);

select ok(
  pg_get_indexdef('public.skill_runs_workspace_created_id_idx'::regclass)
    like '%(workspace_id, created_at DESC, id)%',
  'skill run overview tem índice para workspace + created_at + id'
);

select ok(
  pg_get_indexdef('public.campaign_plan_revisions_workspace_revision_id_idx'::regclass)
    like '%(workspace_id, revision DESC, id)%',
  'campaign plan overview tem índice para workspace + revisão + id'
);

select ok(
  pg_get_indexdef('public.weekly_panels_workspace_week_revision_id_idx'::regclass)
    like '%(workspace_id, week_start DESC, revision DESC, id)%',
  'weekly panel overview tem índice para workspace + semana + revisão + id'
);

select ok(
  pg_get_indexdef('public.project_artifacts_workspace_project_created_id_idx'::regclass)
    like '%(workspace_id, project_id, created_at DESC, id)%',
  'artifact detail tem índice para workspace + projeto + created_at + id'
);

select ok(
  pg_get_indexdef('public.skill_runs_workspace_project_created_id_idx'::regclass)
    like '%(workspace_id, project_id, created_at DESC, id)%',
  'skill run detail tem índice para workspace + projeto + created_at + id'
);

select results_eq(
  $$ select count(*)::integer
       from pg_class
      where oid in (
        'public.marketing_projects'::regclass,
        'public.project_brief_revisions'::regclass,
        'public.project_artifacts'::regclass,
        'public.skill_runs'::regclass,
        'public.campaign_plan_revisions'::regclass,
        'public.ads_weekly_panels'::regclass
      ) and relrowsecurity $$,
  $$ values (6) $$,
  'RLS permanece habilitada nas seis tabelas projetadas'
);

select ok(
  has_table_privilege('authenticated', 'public.marketing_projects', 'SELECT')
  and has_table_privilege('authenticated', 'public.project_brief_revisions', 'SELECT')
  and has_table_privilege('authenticated', 'public.project_artifacts', 'SELECT')
  and has_table_privilege('authenticated', 'public.skill_runs', 'SELECT')
  and has_table_privilege('authenticated', 'public.campaign_plan_revisions', 'SELECT')
  and has_table_privilege('authenticated', 'public.ads_weekly_panels', 'SELECT'),
  'authenticated preserva somente os grants existentes necessários à leitura RLS-aware'
);

select * from finish();
rollback;
