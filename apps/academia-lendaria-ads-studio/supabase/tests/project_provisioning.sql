-- pgTAP — saga DB/filesystem da Story 17.W4.1 (metade transacional no DB).
begin;

create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id)
values
  ('51000000-0000-4000-8000-000000000001'),
  ('51000000-0000-4000-8000-000000000002');

insert into public.workspaces (id, name)
values
  ('52000000-0000-4000-8000-000000000001', 'Provisioning A'),
  ('52000000-0000-4000-8000-000000000002', 'Provisioning B');

insert into public.workspace_members (workspace_id, user_id)
values
  ('52000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001'),
  ('52000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000002');

select ok(
  has_function_privilege(
    'service_role',
    'public.prepare_project_provisioning(uuid,uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb)',
    'EXECUTE'
  ) and not has_function_privilege(
    'authenticated',
    'public.prepare_project_provisioning(uuid,uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb)',
    'EXECUTE'
  ),
  'prepare é backend-only'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.complete_project_provisioning(uuid,uuid,text)',
    'EXECUTE'
  ) and not has_function_privilege(
    'authenticated',
    'public.complete_project_provisioning(uuid,uuid,text)',
    'EXECUTE'
  ),
  'complete é backend-only'
);

select ok(
  position(
    'project-slug:' in pg_get_functiondef(
      'public.prepare_project_provisioning(uuid,uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb)'::regprocedure
    )
  ) > 0,
  'prepare serializa ownership pela chave global do slug'
);

set local role service_role;

select is(
  public.prepare_project_provisioning(
    '51000000-0000-4000-8000-000000000001',
    '52000000-0000-4000-8000-000000000001',
    '53000000-0000-4000-8000-000000000001',
    '54000000-0000-4000-8000-000000000001',
    '55000000-0000-4000-8000-000000000001',
    repeat('a', 64),
    'projeto-provisionado',
    'Projeto Provisionado',
    '{"schemaVersion":"0.1.0","project":{"slug":"projeto-provisionado"}}'::jsonb,
    '{}'::jsonb
  ) #>> '{project,activeBriefRevisionId}',
  null::text,
  'prepare mantém o commit marker nulo antes do filesystem'
);

select is(
  (select active_brief_revision_id::text from public.marketing_projects
   where id = '53000000-0000-4000-8000-000000000001'),
  null::text,
  'projeto preparado permanece invisível para a hidratação pública'
);

select is(
  (select status from public.project_brief_revisions
   where id = '54000000-0000-4000-8000-000000000001'),
  'draft',
  'brief preparado não pode atravessar o fallback de status antes do commit'
);

select is(
  public.complete_project_provisioning(
    '51000000-0000-4000-8000-000000000001',
    '55000000-0000-4000-8000-000000000001',
    repeat('a', 64)
  ) #>> '{project,activeBriefRevisionId}',
  '54000000-0000-4000-8000-000000000001',
  'complete publica o brief somente após a confirmação do filesystem'
);

select is(
  (select status from public.project_brief_revisions
   where id = '54000000-0000-4000-8000-000000000001'),
  'active',
  'complete ativa o brief na mesma transação do commit marker'
);

select is(
  (public.complete_project_provisioning(
    '51000000-0000-4000-8000-000000000001',
    '55000000-0000-4000-8000-000000000001',
    repeat('a', 64)
  )->>'replayed')::boolean,
  true,
  'complete repetido é idempotente'
);

select throws_ok(
  $$ select public.prepare_project_provisioning(
    '51000000-0000-4000-8000-000000000002',
    '52000000-0000-4000-8000-000000000001',
    '53000000-0000-4000-8000-000000000002',
    '54000000-0000-4000-8000-000000000002',
    '55000000-0000-4000-8000-000000000002',
    repeat('b', 64), 'negado', 'Negado', '{}'::jsonb, '{}'::jsonb
  ) $$,
  '42501',
  'project-provisioning:forbidden',
  'actor fora do workspace é recusado'
);

select throws_ok(
  $$ select public.prepare_project_provisioning(
    '51000000-0000-4000-8000-000000000002',
    '52000000-0000-4000-8000-000000000002',
    '53000000-0000-4000-8000-000000000003',
    '54000000-0000-4000-8000-000000000003',
    '55000000-0000-4000-8000-000000000003',
    repeat('c', 64), 'projeto-provisionado', 'Slug global', '{}'::jsonb, '{}'::jsonb
  ) $$,
  '23505',
  'project-provisioning:conflict:slug-or-id',
  'slug físico global não pode pertencer a outro workspace'
);

do $$
begin
  perform public.prepare_project_provisioning(
    '51000000-0000-4000-8000-000000000002',
    '52000000-0000-4000-8000-000000000002',
    '53000000-0000-4000-8000-000000000004',
    '54000000-0000-4000-8000-000000000004',
    '55000000-0000-4000-8000-000000000004',
    repeat('d', 64), 'abort-membership', 'Abort Membership', '{}'::jsonb, '{}'::jsonb
  );
end;
$$;

delete from public.workspace_members
where workspace_id = '52000000-0000-4000-8000-000000000002'
  and user_id = '51000000-0000-4000-8000-000000000002';

select throws_ok(
  $$ select public.abort_project_provisioning(
    '51000000-0000-4000-8000-000000000002',
    '55000000-0000-4000-8000-000000000004',
    repeat('d', 64)
  ) $$,
  '42501',
  'project-provisioning:forbidden',
  'abort revalida membership antes de apagar a preparação'
);

select * from finish();
rollback;
