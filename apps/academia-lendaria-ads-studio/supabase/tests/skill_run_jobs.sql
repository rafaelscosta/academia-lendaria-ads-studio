begin;

create extension if not exists pgtap with schema extensions;
select plan(18);

select ok(
  has_table_privilege('service_role', 'public.skill_run_jobs', 'SELECT')
  and has_table_privilege('service_role', 'public.skill_run_jobs', 'INSERT')
  and has_table_privilege('service_role', 'public.skill_run_jobs', 'UPDATE')
  and has_table_privilege('service_role', 'public.skill_run_jobs', 'DELETE'),
  'service_role can use the durable skill-run journal'
);

insert into auth.users (id)
values
  ('10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000002');

insert into public.workspaces (id, name)
values
  ('20000000-0000-0000-0000-000000000001', 'Workspace A'),
  ('20000000-0000-0000-0000-000000000002', 'Workspace B');

insert into public.workspace_members (workspace_id, user_id)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001');

insert into public.marketing_projects (id, workspace_id, slug, name)
values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'project-a', 'Project A'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'project-b', 'Project B');

insert into public.skill_run_jobs (id, workspace_id, project_id, skill_id, status)
values
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'offerbook', 'queued'),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'offerbook', 'queued');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

select has_table('public', 'skill_run_jobs', 'skill_run_jobs table is present');

select results_eq(
  $$ select skill_id from public.skill_run_jobs order by skill_id $$,
  $$ values ('offerbook'::text) $$,
  'RLS only exposes skill-run jobs from the active membership'
);

select ok(
  not has_table_privilege('authenticated', 'public.skill_run_jobs', 'INSERT'),
  'authenticated users cannot forge durable jobs'
);

select ok(
  not has_table_privilege('authenticated', 'public.skill_run_jobs', 'UPDATE'),
  'authenticated users cannot claim or rewrite jobs'
);

select ok(
  not has_table_privilege('authenticated', 'public.skill_run_jobs', 'DELETE'),
  'authenticated users cannot delete job history'
);

reset role;

insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status, input_snapshot)
values (
  '50000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'offerbook', 'pending', 'running',
  '{"jobId":"40000000-0000-0000-0000-000000000001"}'::jsonb
);

update public.skill_run_jobs
   set status = 'failed', error = '{"reason":"falha determinística","capabilityUnavailable":false}'::jsonb
 where id = '40000000-0000-0000-0000-000000000001';

select results_eq(
  $$ select status, error from public.skill_runs where id = '50000000-0000-0000-0000-000000000001' $$,
  $$ values ('failed'::text, 'falha determinística'::text) $$,
  'terminal job failure updates the durable project run without a browser'
);

insert into public.skill_run_jobs (id, workspace_id, project_id, skill_id, status, skill_hash, proposal)
values (
  '40000000-0000-0000-0000-000000000003',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'copy-funil', 'succeeded', 'hash-real',
  '{"summary":"pronto","resultMarkdown":"# Pronto","artifacts":[],"fields":[],"questions":[],"warnings":[]}'::jsonb
);

insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status, input_snapshot)
values (
  '50000000-0000-0000-0000-000000000002',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'copy-funil', 'pending', 'running',
  '{"jobId":"40000000-0000-0000-0000-000000000003"}'::jsonb
);

select results_eq(
  $$ select status, skill_hash, proposal ->> 'summary' from public.skill_runs where id = '50000000-0000-0000-0000-000000000002' $$,
  $$ values ('needs_review'::text, 'hash-real'::text, 'pronto'::text) $$,
  'a run created after terminal success hydrates from the authoritative job'
);

select has_table(
  'public',
  'skill_run_job_journal',
  'append-only skill-run journal table is present'
);

select has_column(
  'public',
  'skill_run_jobs',
  'journal_sequence',
  'parent job carries a constant-size monotonic sequence counter'
);

select has_function(
  'public',
  'append_skill_run_job_journal',
  array['uuid', 'text', 'jsonb'],
  'atomic append RPC is present'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.append_skill_run_job_journal(uuid,text,jsonb)',
    'EXECUTE'
  ),
  'service_role can append to the backend-only journal'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.append_skill_run_job_journal(uuid,text,jsonb)',
    'EXECUTE'
  ),
  'authenticated users cannot execute the journal RPC'
);

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, attempt, steps, logs,
  lease_owner, lease_expires_at
)
values (
  '40000000-0000-0000-0000-000000000004',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'offerbook',
  'running',
  1,
  '[{"id":"legacy","label":"Legacy","status":"done"}]'::jsonb,
  '[{"level":"info","message":"legacy","timestamp":"2026-07-15T00:00:00.000Z"}]'::jsonb,
  'worker-a',
  now() + interval '5 minutes'
);

select lives_ok(
  $$
    select public.append_skill_run_job_journal(
      '40000000-0000-0000-0000-000000000004'::uuid,
      'step',
      '{"id":"codex","label":"Codex","status":"running"}'::jsonb
    );
    select public.append_skill_run_job_journal(
      '40000000-0000-0000-0000-000000000004'::uuid,
      'log',
      '{"level":"info","message":"novo","timestamp":"2026-07-15T00:00:01.000Z"}'::jsonb
    );
  $$,
  'an in-flight job accepts append-only step and log writes'
);

select ok(
  (
    select steps = '[{"id":"legacy","label":"Legacy","status":"done"}]'::jsonb
       and logs = '[{"level":"info","message":"legacy","timestamp":"2026-07-15T00:00:00.000Z"}]'::jsonb
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000004'
  ),
  'append writes preserve reversible legacy arrays without read-modify-write'
);

select results_eq(
  $$
    select sequence, kind
    from public.skill_run_job_journal
    where job_id = '40000000-0000-0000-0000-000000000004'
    order by sequence
  $$,
  $$ values (1::bigint, 'step'::text), (2::bigint, 'log'::text) $$,
  'journal sequences are monotonic and retain append order'
);

select results_eq(
  $$
    select status, lease_owner, journal_sequence
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000004'
  $$,
  $$ values ('running'::text, 'worker-a'::text, 2::bigint) $$,
  'append does not weaken the running owner lease or terminal CAS boundary'
);

update public.skill_run_jobs
set status = 'failed', lease_owner = null, lease_expires_at = null
where id = '40000000-0000-0000-0000-000000000004';

update public.skill_run_jobs
set status = 'queued', attempt = 2
where id = '40000000-0000-0000-0000-000000000004'
  and status = 'failed';

select results_eq(
  $$
    select attempt, kind, entry ->> 'message'
    from public.skill_run_job_journal
    where job_id = '40000000-0000-0000-0000-000000000004'
    order by sequence desc
    limit 1
  $$,
  $$ values (2::integer, 'log'::text, 'retry: nova tentativa #2'::text) $$,
  'terminal-to-queued retry appends its audit entry in the CAS transaction'
);

select * from finish();
rollback;
