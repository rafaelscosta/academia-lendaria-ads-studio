begin;

select plan(26);

select has_table('private', 'runtime_retention_runs', 'retention runs audit exists outside exposed schemas');
select has_table('private', 'runtime_retention_audit', 'opaque retention audit exists outside exposed schemas');
select has_table('private', 'runtime_retention_holds', 'explicit preservation holds exist');
select has_table('private', 'runtime_retention_candidates', 'run-scoped retention staging exists outside exposed schemas');
select has_table('private', 'runtime_retention_results', 'idempotent aggregate results exist outside exposed schemas');
select results_eq(
  $$select count(*)::bigint from pg_class as relation
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'private'
      and relation.relname like 'runtime_retention_%' and relation.relrowsecurity$$,
  array[5::bigint],
  'all private retention tables retain RLS defense in depth'
);
select results_eq(
  $$select count(*)::bigint from information_schema.role_table_grants
    where table_schema = 'private' and table_name like 'runtime_retention_%'
      and grantee in ('anon', 'authenticated')$$,
  array[0::bigint],
  'client roles receive no retention table privileges'
);
select results_eq(
  $$select count(*)::bigint from information_schema.role_table_grants
    where table_schema = 'private' and table_name like 'runtime_retention_%'
      and grantee = 'service_role'$$,
  array[17::bigint],
  'service role receives only the declared backend table privileges'
);
select has_function('public', 'preview_evidence_retention', array['jsonb', 'timestamp with time zone'], 'preview RPC exists');
select has_function('public', 'approve_evidence_retention_run', array['uuid', 'text', 'timestamp with time zone', 'text'], 'approval RPC exists');
select has_function('public', 'apply_evidence_retention', array['uuid', 'jsonb', 'timestamp with time zone'], 'apply RPC exists');
select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee = 'anon'$$,
  array[0::bigint], 'anon has no retention authority'
);
select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee = 'authenticated'$$,
  array[0::bigint], 'authenticated has no retention authority'
);
select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee = 'service_role' and privilege_type = 'EXECUTE'$$,
  array[3::bigint], 'service role owns the three-step retention authority'
);

create temporary table retention_policy (value jsonb not null) on commit drop;
insert into retention_policy values (
  '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb
);

insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('80000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001', 'retention-test', 'Retention test', 'active');

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, proposal, error,
  lease_owner, lease_expires_at, retry_eligible_until, created_at, updated_at
) values
  ('80000000-0000-0000-0000-000000000010', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"email":"synthetic@example.invalid"}', null, '{"reason":"synthetic failure detail"}', null, null, now() - interval '1 day', '2026-01-01', '2026-01-01'),
  ('80000000-0000-0000-0000-000000000011', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'running', '{"protected":true}', null, null, 'worker-a', '2026-09-01', null, '2026-01-01', '2026-01-01'),
  ('80000000-0000-0000-0000-000000000012', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'succeeded', '{"approved":true}', '{"approved":true}', null, null, null, now() - interval '1 day', '2026-01-01', '2026-01-01');

create temporary table retention_preview on commit drop as
select * from public.preview_evidence_retention(
  (select value from retention_policy), '2026-08-01T00:00:00Z'::timestamptz
);

select results_eq(
  $$select sum(candidate_count)::bigint from retention_preview$$,
  array[2::bigint],
  'dry-run reports only retry-expired, unleased failed fields'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{"email":"synthetic@example.invalid"}'::jsonb],
  'dry-run never mutates input'
);
select throws_ok(
  $$select * from public.preview_evidence_retention('{"categories":{}}'::jsonb, '2026-08-01T00:00:00Z')$$,
  '22023', null, 'invalid policy fails closed'
);
select throws_ok(
  $$select * from public.apply_evidence_retention(
      (select run_id from retention_preview limit 1),
      (select value from retention_policy), '2026-08-01T00:00:00Z'
    )$$,
  '55000', null, 'apply cannot bypass persisted approval'
);
select lives_ok(
  $$select public.approve_evidence_retention_run(
      (select run_id from retention_preview limit 1),
      (select policy_hash from retention_preview limit 1),
      '2026-08-01T00:00:00Z', 'operator-approved-window-2026-08'
    )$$,
  'matching run, policy hash and clock can be approved'
);

create temporary table retention_apply on commit drop as
select * from public.apply_evidence_retention(
  (select run_id from retention_preview limit 1),
  (select value from retention_policy), '2026-08-01T00:00:00Z'
);

select results_eq(
  $$select sum(applied_count)::bigint from retention_apply$$,
  array[2::bigint], 'apply reports actual mutations from RETURNING'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{}'::jsonb], 'eligible terminal input is redacted'
);
select results_eq(
  $$select error from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{"reason":"retained_failure"}'::jsonb], 'failure detail is compacted'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000011'$$,
  array['{"protected":true}'::jsonb], 'live lease job survives retention'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000012'$$,
  array['{"approved":true}'::jsonb], 'successful awaiting-review evidence survives retention'
);
select results_eq(
  $$select sum(applied_count)::bigint from public.apply_evidence_retention(
      (select run_id from retention_preview limit 1),
      (select value from retention_policy), '2026-08-01T00:00:00Z'
    )$$,
  array[2::bigint], 'replaying a consumed run returns the persisted result idempotently'
);
select results_eq(
  $$select count(*)::bigint from private.runtime_retention_candidates$$,
  array[0::bigint], 'consumed preview staging is removed'
);

select * from finish();
rollback;
