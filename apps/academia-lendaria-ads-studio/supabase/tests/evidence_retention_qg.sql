begin;

select plan(34);

select has_column('public', 'skill_run_jobs', 'retry_eligible_until', 'retry eligibility is explicit and database-authoritative');
select has_function('public', 'preview_evidence_retention', array['jsonb', 'timestamp with time zone'], 'preview RPC exists');
select has_function('public', 'approve_evidence_retention_run', array['uuid', 'text', 'timestamp with time zone', 'text'], 'approval RPC exists');
select has_function('public', 'apply_evidence_retention', array['uuid', 'jsonb', 'timestamp with time zone'], 'apply RPC exists');

select results_eq(
  $$select has_schema_privilege('service_role', 'private', 'USAGE')$$,
  array[true],
  'service role has explicit private schema usage'
);
select results_eq(
  $$select has_schema_privilege('anon', 'private', 'USAGE')$$,
  array[false],
  'anonymous clients have no private schema usage through retention'
);

set local role service_role;
select lives_ok(
  $$select count(*) from private.runtime_retention_runs$$,
  'SET ROLE service_role can reach only the granted private retention surface'
);
reset role;

select throws_ok(
  $$select * from public.apply_evidence_retention(
    '90000000-0000-0000-0000-000000000099',
    '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb,
    '2026-08-01'
  )$$,
  'P0002', null, 'apply without a persisted approved preview fails closed'
);

select results_eq(
  $$select count(*)::bigint from pg_proc
    where oid = 'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)'::regprocedure
      and prosecdef$$,
  array[0::bigint],
  'apply remains SECURITY INVOKER'
);
select results_eq(
  $$select count(*)::bigint from pg_proc
    where oid in (
      'public.preview_evidence_retention(jsonb,timestamp with time zone)'::regprocedure,
      'public.approve_evidence_retention_run(uuid,text,timestamp with time zone,text)'::regprocedure,
      'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)'::regprocedure
    ) and proconfig @> array['search_path=""']$$,
  array[3::bigint],
  'all retention RPCs pin an empty search_path'
);

select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee in ('anon', 'authenticated')$$,
  array[0::bigint],
  'client roles have no retention RPC authority'
);
select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee = 'service_role' and privilege_type = 'EXECUTE'$$,
  array[3::bigint],
  'service role has exactly the three retention RPC grants'
);

select has_table('private', 'runtime_retention_results', 'preview/apply aggregates are persisted for idempotent replay');
select col_is_pk('private', 'runtime_retention_candidates', array['run_id', 'category', 'entity_id', 'subentity_key'], 'log candidates are granular by sequence');

create temporary table qg_policy (value jsonb not null) on commit drop;
insert into qg_policy values (
  '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb
);
insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('90000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000001', 'retention-qg', 'Retention QG', 'active');

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, error,
  lease_owner, lease_expires_at, retry_eligible_until, created_at, updated_at
) values
  ('90000000-0000-0000-0000-000000000020', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"linked":true}', '{"reason":"linked"}', null, null, now() - interval '1 day', '2026-01-01', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000021', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"leased":true}', '{"reason":"leased"}', 'worker-qg', now() + interval '1 day', now() - interval '1 day', '2026-01-01', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000022', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"retry":true}', '{"reason":"retry"}', null, null, now() + interval '1 day', '2026-01-01', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000023', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{}', null, null, null, now() - interval '1 day', '2026-01-01', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000024', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"held-after-preview":true}', null, null, null, now() - interval '1 day', '2026-01-01', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000025', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'succeeded', '{"awaiting-review":true}', null, null, null, now() - interval '1 day', '2026-01-01', '2026-01-01');

insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status, input_snapshot)
values ('90000000-0000-0000-0000-000000000040', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'qg-hash', 'needs_review', '{}');
update public.skill_runs set input_snapshot = '{"jobId":"90000000-0000-0000-0000-000000000020"}'
where id = '90000000-0000-0000-0000-000000000040';

insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry, created_at) values
  ('90000000-0000-0000-0000-000000000023', 1, 1, 'log', '{"level":"info","message":"old"}', '2026-01-01'),
  ('90000000-0000-0000-0000-000000000023', 2, 1, 'log', '{"level":"info","message":"new"}', '2026-07-20');

insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status) values
  ('90000000-0000-0000-0000-000000000041', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'artifact-confirmed', 'failed'),
  ('90000000-0000-0000-0000-000000000042', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offerbook', 'artifact-approved', 'failed');
insert into public.project_artifacts (
  id, workspace_id, project_id, artifact_type, title, format, state, verification, source, content, skill_run_id, created_at
) values
  ('90000000-0000-0000-0000-000000000051', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offer', 'Confirmed', 'markdown', 'example', 'confirmed', 'qg', 'confirmed', '90000000-0000-0000-0000-000000000041', '2025-01-01'),
  ('90000000-0000-0000-0000-000000000052', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003', 'offer', 'Approved', 'markdown', 'example', 'pending', 'qg', 'approved', '90000000-0000-0000-0000-000000000042', '2025-01-01');
insert into public.artifact_approval_outbox (
  workspace_id, project_id, skill_run_id, idempotency_key, decision, proposal_hash, state
) values (
  '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000003',
  '90000000-0000-0000-0000-000000000042', 'qg-approved-artifact', 'approve', repeat('a', 64), 'failed'
);

create temporary table qg_preview on commit drop as
select * from public.preview_evidence_retention((select value from qg_policy), '2026-08-01T00:00:00Z');
select results_eq($$select candidate_count from qg_preview where category = 'input'$$, array[1::bigint], 'only the unprotected retry-expired input is previewed');
select results_eq($$select candidate_count from qg_preview where category = 'log'$$, array[1::bigint], 'log preview is granular to the old journal sequence');
select results_eq($$select candidate_count from qg_preview where category = 'artifact'$$, array[0::bigint], 'confirmed and approval-signaled artifacts are protected');
select throws_ok(
  $$select public.approve_evidence_retention_run((select run_id from qg_preview limit 1), repeat('f', 64), '2026-08-01T00:00:00Z', 'operator-approved-qg-window')$$,
  '22023', null, 'approval rejects a policy hash mismatch'
);
select throws_ok(
  $$select * from public.apply_evidence_retention((select run_id from qg_preview limit 1), (select value from qg_policy), '2026-08-01T00:00:00Z')$$,
  '55000', null, 'apply rejects an unapproved persisted preview'
);

insert into private.runtime_retention_holds (category, entity_id, owner, reason)
values ('input', '90000000-0000-0000-0000-000000000024', 'qg', 'hold created after preview');
select lives_ok(
  $$select public.approve_evidence_retention_run((select run_id from qg_preview limit 1), (select policy_hash from qg_preview limit 1), '2026-08-01T00:00:00Z', 'operator-approved-qg-window')$$,
  'matching preview identity is approved'
);
create temporary table qg_apply on commit drop as
select * from public.apply_evidence_retention((select run_id from qg_preview limit 1), (select value from qg_policy), '2026-08-01T00:00:00Z');

select results_eq($$select candidate_count, applied_count from qg_apply where category = 'input'$$, $$values (1::bigint, 0::bigint)$$, 'atomic hold recheck makes actual count lower than preview');
select results_eq($$select candidate_count, applied_count from qg_apply where category = 'log'$$, $$values (1::bigint, 1::bigint)$$, 'exact old log candidate is applied');
select results_eq($$select input from public.skill_run_jobs where id = '90000000-0000-0000-0000-000000000024'$$, array['{"held-after-preview":true}'::jsonb], 'hold inserted after preview prevents mutation');
select results_eq($$select input from public.skill_run_jobs where id = '90000000-0000-0000-0000-000000000020'$$, array['{"linked":true}'::jsonb], 'input_snapshot jobId linked needs-review run survives');
select results_eq($$select input from public.skill_run_jobs where id = '90000000-0000-0000-0000-000000000021'$$, array['{"leased":true}'::jsonb], 'terminal job with live lease survives');
select results_eq($$select input from public.skill_run_jobs where id = '90000000-0000-0000-0000-000000000022'$$, array['{"retry":true}'::jsonb], 'retry-eligible job survives until the real store window expires');
select results_eq($$select input from public.skill_run_jobs where id = '90000000-0000-0000-0000-000000000025'$$, array['{"awaiting-review":true}'::jsonb], 'successful awaiting-review evidence survives');
select results_eq($$select entry from public.skill_run_job_journal where job_id = '90000000-0000-0000-0000-000000000023' and sequence = 1$$, array['{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb], 'old log sequence is compacted');
select results_eq($$select entry from public.skill_run_job_journal where job_id = '90000000-0000-0000-0000-000000000023' and sequence = 2$$, array['{"level":"info","message":"new"}'::jsonb], 'new sibling log remains intact');
select results_eq($$select count(*)::bigint from public.project_artifacts where id in ('90000000-0000-0000-0000-000000000051', '90000000-0000-0000-0000-000000000052')$$, array[2::bigint], 'verified and approval-signaled artifacts both remain');
select results_eq($$select count(*)::bigint from private.runtime_retention_audit where run_id = (select run_id from qg_preview limit 1) and result = 'applied'$$, array[1::bigint], 'applied audit records only a row actually returned by DML');
select results_eq($$select count(*)::bigint from private.runtime_retention_audit where run_id = (select run_id from qg_preview limit 1) and result = 'dry-run'$$, array[2::bigint], 'dry-run audit preserves the exact preview candidates');
select results_eq($$select count(*)::bigint from private.runtime_retention_candidates where run_id = (select run_id from qg_preview limit 1)$$, array[0::bigint], 'consumed staging is removed');
select results_eq(
  $$select sum(applied_count)::bigint from public.apply_evidence_retention((select run_id from qg_preview limit 1), (select value from qg_policy), '2026-08-01T00:00:00Z')$$,
  array[1::bigint], 'consumed replay returns the persisted actual result'
);

select * from finish();
rollback;
