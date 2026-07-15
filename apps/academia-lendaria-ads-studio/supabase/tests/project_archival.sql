begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

select ok(
  not has_table_privilege('authenticated', 'public.marketing_projects', 'DELETE'),
  'authenticated não pode executar hard delete de projetos'
);

select ok(
  not has_table_privilege('anon', 'public.marketing_projects', 'DELETE'),
  'anon não pode executar hard delete de projetos'
);

select ok(
  has_table_privilege('service_role', 'public.marketing_projects', 'DELETE'),
  'service_role preserva autoridade para uma futura saga governada'
);

insert into auth.users (id)
values
  ('61000000-0000-4000-8000-000000000001'),
  ('61000000-0000-4000-8000-000000000002');

insert into public.workspaces (id, name)
values
  ('62000000-0000-4000-8000-000000000001', 'Archive A'),
  ('62000000-0000-4000-8000-000000000002', 'Archive B');

insert into public.workspace_members (workspace_id, user_id)
values ('62000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001');

insert into public.marketing_projects (id, workspace_id, slug, name)
values
  ('63000000-0000-4000-8000-000000000001', '62000000-0000-4000-8000-000000000001', 'archive-own', 'Archive Own'),
  ('63000000-0000-4000-8000-000000000002', '62000000-0000-4000-8000-000000000002', 'archive-other', 'Archive Other');

set local role authenticated;
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);

update public.marketing_projects set status = 'archived'
where id = '63000000-0000-4000-8000-000000000001';

update public.marketing_projects set status = 'archived'
where id = '63000000-0000-4000-8000-000000000002';

set local role service_role;

select is(
  (select status from public.marketing_projects where id = '63000000-0000-4000-8000-000000000001'),
  'archived',
  'membro pode arquivar projeto do próprio workspace'
);

select is(
  (select status from public.marketing_projects where id = '63000000-0000-4000-8000-000000000002'),
  'active',
  'membro não arquiva projeto de outro workspace'
);

select * from finish();
rollback;
