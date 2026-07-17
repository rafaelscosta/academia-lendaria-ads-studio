begin;

create extension if not exists pgtap with schema extensions;
select plan(46);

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
  array['uuid', 'text', 'integer', 'text', 'jsonb'],
  'atomic append RPC is present'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.append_skill_run_job_journal(uuid,text,integer,text,jsonb)',
    'EXECUTE'
  ),
  'service_role can append to the backend-only journal'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.append_skill_run_job_journal(uuid,text,integer,text,jsonb)',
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
      'worker-a',
      1,
      'step',
      '{"id":"codex","label":"Codex","status":"running"}'::jsonb
    );
    select public.append_skill_run_job_journal(
      '40000000-0000-0000-0000-000000000004'::uuid,
      'worker-a',
      1,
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

select has_column(
  'public',
  'skill_run_jobs',
  'journal_cutover_sequence',
  'rolling rollout has an explicit backfill cutover watermark'
);

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, attempt,
  lease_owner, lease_expires_at
)
values (
  '40000000-0000-0000-0000-000000000005',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'copy-funil',
  'running',
  2,
  'worker-live',
  now() + interval '5 minutes'
);

select lives_ok(
  $$
    update public.skill_run_jobs
    set logs = logs || '[{"level":"info","message":"legacy-after-cutover","timestamp":"2026-07-15T00:00:02.000Z"}]'::jsonb,
        steps = '[{"id":"legacy-step","label":"Legacy","status":"running","timestamp":"2026-07-15T00:00:02.000Z"}]'::jsonb
    where id = '40000000-0000-0000-0000-000000000005';
    select public.append_skill_run_job_journal(
      '40000000-0000-0000-0000-000000000005'::uuid,
      'worker-live',
      2,
      'log',
      '{"level":"info","message":"rpc-only","timestamp":"2026-07-15T00:00:03.000Z"}'::jsonb
    );
  $$,
  'legacy writer after cutover and fenced RPC both append safely'
);

select results_eq(
  $$
    select sequence, kind, entry ->> 'message', entry ->> 'id'
    from public.skill_run_job_journal
    where job_id = '40000000-0000-0000-0000-000000000005'
    order by sequence
  $$,
  $$ values
    (1::bigint, 'log'::text, 'legacy-after-cutover'::text, null::text),
    (2::bigint, 'step'::text, null::text, 'legacy-step'::text),
    (3::bigint, 'log'::text, 'rpc-only'::text, null::text)
  $$,
  'rolling compatibility captures old-writer deltas after the cutover marker'
);

select ok(
  not (
    select logs @> '[{"message":"rpc-only"}]'::jsonb
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000005'
  ),
  'journal-only write does not grow the legacy parent before downgrade projection'
);

select lives_ok(
  $$ select private.project_skill_run_journal_to_legacy() $$,
  'downgrade projection executes before journal objects are dropped'
);

select ok(
  (
    select logs @> '[{"message":"legacy-after-cutover"},{"message":"rpc-only"}]'::jsonb
       and steps @> '[{"id":"legacy-step"}]'::jsonb
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000005'
  ),
  'downgrade projection preserves post-cutover legacy and journal-only writes'
);

select results_eq(
  $$ select public.append_skill_run_job_journal(
    '40000000-0000-0000-0000-000000000005'::uuid,
    'worker-stale', 2, 'log', '{"level":"warn","message":"stale-owner","timestamp":"2026-07-15T00:00:04.000Z"}'::jsonb
  ) $$,
  $$ values (null::bigint) $$,
  'stale owner is fenced from the journal'
);

select results_eq(
  $$ select public.append_skill_run_job_journal(
    '40000000-0000-0000-0000-000000000005'::uuid,
    'worker-live', 1, 'log', '{"level":"warn","message":"old-attempt","timestamp":"2026-07-15T00:00:04.000Z"}'::jsonb
  ) $$,
  $$ values (null::bigint) $$,
  'old attempt is fenced from the journal'
);

update public.skill_run_jobs
set lease_expires_at = now() - interval '1 second'
where id = '40000000-0000-0000-0000-000000000005';

select results_eq(
  $$ select public.append_skill_run_job_journal(
    '40000000-0000-0000-0000-000000000005'::uuid,
    'worker-live', 2, 'log', '{"level":"warn","message":"expired","timestamp":"2026-07-15T00:00:04.000Z"}'::jsonb
  ) $$,
  $$ values (null::bigint) $$,
  'expired lease is fenced from the journal'
);

update public.skill_run_jobs
set status = 'cancelled', lease_owner = null, lease_expires_at = null
where id = '40000000-0000-0000-0000-000000000005';

select results_eq(
  $$ select public.append_skill_run_job_journal(
    '40000000-0000-0000-0000-000000000005'::uuid,
    'worker-live', 2, 'log', '{"level":"warn","message":"terminal","timestamp":"2026-07-15T00:00:04.000Z"}'::jsonb
  ) $$,
  $$ values (null::bigint) $$,
  'terminal job is fenced from the journal'
);

select ok(
  not exists (
    select 1 from information_schema.routine_privileges
    where specific_schema = 'private'
      and routine_name = 'capture_skill_run_legacy_journal'
      and grantee in ('PUBLIC', 'anon', 'authenticated')
  ),
  'PUBLIC, anon and authenticated cannot execute the legacy-capture trigger function'
);

select ok(
  not exists (
    select 1 from information_schema.routine_privileges
    where specific_schema = 'private'
      and routine_name = 'append_skill_run_retry_journal'
      and grantee in ('PUBLIC', 'anon', 'authenticated')
  ),
  'PUBLIC, anon and authenticated cannot execute the retry trigger function'
);

select ok(
  not exists (
    select 1 from information_schema.routine_privileges
    where specific_schema = 'private'
      and routine_name = 'project_skill_run_journal_to_legacy'
      and grantee in ('PUBLIC', 'anon', 'authenticated')
  ),
  'PUBLIC, anon and authenticated cannot execute the downgrade projection helper'
);

select throws_ok(
  $$ select public.append_skill_run_job_journal(
    '40000000-0000-0000-0000-000000000005'::uuid,
    'worker-live', 2, 'log', jsonb_build_object('message', repeat('x', 300000))
  ) $$,
  '22023',
  'skill-run journal entry violates the 256 KiB object contract',
  'oversized journal payload is rejected before fencing or persistence'
);

delete from public.skill_run_jobs
where id = '40000000-0000-0000-0000-000000000005';

select results_eq(
  $$ select count(*) from public.skill_run_job_journal where job_id = '40000000-0000-0000-0000-000000000005' $$,
  $$ values (0::bigint) $$,
  'journal retention ends only with parent deletion via cascade'
);

select has_function(
  'public',
  'finalize_skill_run_job',
  array['uuid', 'text', 'integer', 'bigint', 'text', 'jsonb', 'text', 'text', 'jsonb'],
  'atomic terminal RPC is present'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.finalize_skill_run_job(uuid,text,integer,bigint,text,jsonb,text,text,jsonb)',
    'EXECUTE'
  ),
  'service_role can execute the backend-only terminal RPC'
);

select ok(
  not exists (
    select 1
    from information_schema.routine_privileges
    where specific_schema = 'public'
      and routine_name = 'finalize_skill_run_job'
      and grantee in ('PUBLIC', 'anon', 'authenticated')
  ),
  'PUBLIC, anon and authenticated cannot execute the terminal RPC'
);

select ok(
  (
    select not procedure.prosecdef
       and procedure.proconfig @> array['search_path=""']::text[]
    from pg_catalog.pg_proc as procedure
    join pg_catalog.pg_namespace as namespace
      on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and procedure.proname = 'finalize_skill_run_job'
  ),
  'terminal RPC is security invoker with an empty search_path'
);

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, attempt, attempts,
  lease_owner, lease_expires_at
)
values
  (
    '40000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'offerbook', 'running', 1,
    '[{"attempt":1,"status":"running","startedAt":"2026-07-15T00:00:00.000Z"}]'::jsonb,
    'worker-terminal', now() + interval '5 minutes'
  ),
  (
    '40000000-0000-0000-0000-000000000007',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'copy-funil', 'running', 1,
    '[{"attempt":1,"status":"running","startedAt":"2026-07-15T00:00:00.000Z"}]'::jsonb,
    'worker-terminal', now() + interval '5 minutes'
  ),
  (
    '40000000-0000-0000-0000-000000000008',
    '20000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000001',
    'metodo-funil', 'running', 1,
    '[{"attempt":1,"status":"running","startedAt":"2026-07-15T00:00:00.000Z"}]'::jsonb,
    'worker-terminal', now() - interval '1 second'
  );

select results_eq(
  $$
    select status, proposal ->> 'summary'
    from public.finalize_skill_run_job(
      '40000000-0000-0000-0000-000000000006'::uuid,
      'worker-terminal', 1, 0, 'succeeded',
      '{"summary":"db-complete"}'::jsonb, 'hash-db', 'model-db', null
    )
  $$,
  $$ values ('succeeded'::text, 'db-complete'::text) $$,
  'nominal complete returns the terminal row'
);

select ok(
  (
    select status = 'succeeded'
       and proposal ->> 'summary' = 'db-complete'
       and skill_hash = 'hash-db'
       and model = 'model-db'
       and error is null
       and lease_owner is null
       and lease_expires_at is null
       and attempts -> 0 ->> 'status' = 'succeeded'
       and attempts -> 0 ? 'endedAt'
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000006'
  ),
  'nominal complete persists proposal and closes the attempt atomically'
);

select results_eq(
  $$
    select status, error ->> 'reason'
    from public.finalize_skill_run_job(
      '40000000-0000-0000-0000-000000000007'::uuid,
      'worker-terminal', 1, 0, 'failed',
      null, null, null,
      '{"reason":"db-fail","capabilityUnavailable":false}'::jsonb
    )
  $$,
  $$ values ('failed'::text, 'db-fail'::text) $$,
  'nominal fail returns the terminal row'
);

select ok(
  (
    select status = 'failed'
       and error ->> 'reason' = 'db-fail'
       and proposal is null
       and lease_owner is null
       and lease_expires_at is null
       and attempts -> 0 ->> 'status' = 'failed'
       and attempts -> 0 ->> 'reason' = 'db-fail'
       and attempts -> 0 ? 'endedAt'
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000007'
  ),
  'nominal fail persists error and closes the attempt atomically'
);

select results_eq(
  $$
    select count(*)
    from public.finalize_skill_run_job(
      '40000000-0000-0000-0000-000000000008'::uuid,
      'worker-terminal', 1, 0, 'succeeded',
      '{"summary":"must-not-land"}'::jsonb, 'stale-hash', 'stale-model', null
    )
  $$,
  $$ values (0::bigint) $$,
  'DB now rejects an expired lease regardless of application clock skew'
);

select ok(
  (
    select status = 'running'
       and proposal is null
       and error is null
       and lease_owner = 'worker-terminal'
       and lease_expires_at <= now()
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000008'
  ),
  'rejected expired terminal keeps the job running and recoverable'
);

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, attempt, attempts,
  lease_owner, lease_expires_at
)
values (
  '40000000-0000-0000-0000-000000000009',
  '20000000-0000-0000-0000-000000000001',
  '30000000-0000-0000-0000-000000000001',
  'bonus-funil', 'running', 1,
  '[{"attempt":1,"status":"running","startedAt":"2026-07-15T00:00:00.000Z"}]'::jsonb,
  'worker-terminal', now() + interval '5 minutes'
);

select lives_ok(
  $$
    select public.append_skill_run_job_journal(
      '40000000-0000-0000-0000-000000000009'::uuid,
      'worker-terminal', 1, 'log',
      '{"level":"info","message":"concurrent","timestamp":"2026-07-15T00:00:01.000Z"}'::jsonb
    )
  $$,
  'concurrent append advances the terminal watermark'
);

select results_eq(
  $$
    select count(*)
    from public.finalize_skill_run_job(
      '40000000-0000-0000-0000-000000000009'::uuid,
      'worker-terminal', 1, 0, 'succeeded',
      '{"summary":"must-not-land"}'::jsonb, 'stale-hash', 'stale-model', null
    )
  $$,
  $$ values (0::bigint) $$,
  'terminal CAS rejects a snapshot whose journal watermark advanced'
);

select ok(
  (
    select status = 'running'
       and proposal is null
       and error is null
       and journal_sequence = 1
       and lease_owner = 'worker-terminal'
    from public.skill_run_jobs
    where id = '40000000-0000-0000-0000-000000000009'
  ),
  'watermark rejection preserves the running owner and terminal payloads'
);

select * from finish();
rollback;
