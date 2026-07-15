begin;

select plan(24);

select has_table('private', 'runtime_retention_runs', 'retention runs audit exists outside exposed schemas');
select has_table('private', 'runtime_retention_audit', 'opaque retention audit exists outside exposed schemas');
select has_table('private', 'runtime_retention_holds', 'explicit preservation holds exist');
select has_table('private', 'runtime_retention_candidates', 'run-scoped retention staging exists outside exposed schemas');
select results_eq(
  $$select count(*)::bigint
    from pg_class as relation
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'private'
      and relation.relname in ('runtime_retention_runs', 'runtime_retention_holds', 'runtime_retention_audit', 'runtime_retention_candidates')
      and relation.relrowsecurity$$,
  array[4::bigint],
  'all private retention tables retain RLS defense in depth'
);
select results_eq(
  $$select count(*)::bigint from information_schema.role_table_grants
    where table_schema = 'private'
      and table_name like 'runtime_retention_%'
      and grantee in ('anon', 'authenticated')$$,
  array[0::bigint],
  'client roles receive no retention table privileges'
);
select results_eq(
  $$select count(*)::bigint from information_schema.role_table_grants
    where table_schema = 'private'
      and table_name like 'runtime_retention_%'
      and grantee = 'service_role'$$,
  array[11::bigint],
  'service role receives only the declared backend table privileges'
);
select has_function(
  'public',
  'run_evidence_retention',
  array['jsonb', 'timestamp with time zone', 'boolean', 'text'],
  'backend retention RPC exists'
);
select function_privs_are(
  'public', 'run_evidence_retention',
  array['jsonb', 'timestamp with time zone', 'boolean', 'text'],
  'anon', array[]::text[], 'anon has no retention authority'
);
select function_privs_are(
  'public', 'run_evidence_retention',
  array['jsonb', 'timestamp with time zone', 'boolean', 'text'],
  'authenticated', array[]::text[], 'authenticated has no retention authority'
);
select function_privs_are(
  'public', 'run_evidence_retention',
  array['jsonb', 'timestamp with time zone', 'boolean', 'text'],
  'service_role', array['EXECUTE'], 'service role is the only API role allowed to run retention'
);

insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('80000000-0000-0000-0000-000000000003', '80000000-0000-0000-0000-000000000001', 'retention-test', 'Retention test', 'active');

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, proposal, error,
  lease_owner, lease_expires_at, created_at, updated_at
) values
  ('80000000-0000-0000-0000-000000000010', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"email":"synthetic@example.invalid"}', null, '{"reason":"synthetic failure detail"}', null, null, '2026-01-01', '2026-01-01'),
  ('80000000-0000-0000-0000-000000000011', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'running', '{"protected":true}', null, null, 'worker-a', '2026-09-01', '2026-01-01', '2026-01-01'),
  ('80000000-0000-0000-0000-000000000012', '80000000-0000-0000-0000-000000000001', '80000000-0000-0000-0000-000000000003', 'offerbook', 'succeeded', '{"held":true}', '{"approved":true}', null, null, null, '2026-01-01', '2026-01-01');

insert into private.runtime_retention_holds (category, entity_id, owner, reason)
values
  ('input', '80000000-0000-0000-0000-000000000012', 'legal', 'synthetic litigation hold'),
  ('approved_evidence', '80000000-0000-0000-0000-000000000012', 'legal', 'synthetic approved evidence hold');

select results_eq(
  $$select sum(candidate_count)::bigint from public.run_evidence_retention(
    '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb,
    '2026-08-01', false, null
  )$$,
  array[2::bigint],
  'dry-run reports only eligible unheld terminal fields'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{"email":"synthetic@example.invalid"}'::jsonb],
  'dry-run never mutates input'
);
select throws_ok(
  $$select * from public.run_evidence_retention('{"categories":{}}'::jsonb, '2026-08-01', false, null)$$,
  '22023', null, 'invalid policy fails closed'
);
select throws_ok(
  $$select * from public.run_evidence_retention(
    '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb,
    '2026-08-01', true, null
  )$$,
  '22023', null, 'apply requires an audited override reason'
);

select lives_ok(
  $$select * from public.run_evidence_retention(
    '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb,
    '2026-08-01', true, 'operator-approved-window-2026-08'
  )$$,
  'apply succeeds with explicit audited authorization'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{}'::jsonb],
  'eligible terminal input is redacted'
);
select results_eq(
  $$select error from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000010'$$,
  array['{"reason":"retained_failure"}'::jsonb],
  'failure detail is compacted without losing category history'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000011'$$,
  array['{"protected":true}'::jsonb],
  'active lease job survives retention'
);
select results_eq(
  $$select input from public.skill_run_jobs where id = '80000000-0000-0000-0000-000000000012'$$,
  array['{"held":true}'::jsonb],
  'explicitly held evidence survives retention'
);
select results_eq(
  $$select count(*)::bigint from private.runtime_retention_audit where opaque_id !~ '^[0-9a-f]{64}$'$$,
  array[0::bigint],
  'audit trail contains only fixed-length opaque identifiers'
);
select results_eq(
  $$select count(*)::bigint from private.runtime_retention_audit where absolute_path is not null$$,
  array[0::bigint],
  'audit trail never stores absolute paths'
);

-- Same fixed window is idempotent: already compacted rows do not reappear.
select results_eq(
  $$select sum(applied_count)::bigint from public.run_evidence_retention(
    '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb,
    '2026-08-01', true, 'operator-approved-window-2026-08-repeat'
  )$$,
  array[0::bigint],
  'reapplying the same window is idempotent'
);
select results_eq(
  $$select count(*)::bigint from private.runtime_retention_candidates$$,
  array[0::bigint],
  'run-scoped staging is empty after every completed call'
);

select * from finish();
rollback;
