begin;

select plan(20);

select table_privs_are('private', 'runtime_retention_runs', 'service_role', array['INSERT', 'SELECT', 'UPDATE'], 'service role can transition preview approval');
select has_function('public', 'retry_skill_run_job', array['uuid'], 'database-clock retry RPC exists');
select function_privs_are('public', 'retry_skill_run_job', array['uuid'], 'service_role', array['EXECUTE'], 'service role can execute retry CAS');
select function_privs_are('public', 'retry_skill_run_job', array['uuid'], 'anon', array[]::text[], 'anon cannot execute retry CAS');
select results_eq(
  $$select count(*)::bigint from pg_proc
    where oid in (
      'private.set_skill_run_retry_eligibility()'::regprocedure,
      'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)'::regprocedure,
      'private.lock_retention_hold_target()'::regprocedure,
      'private.lock_retention_skill_run_targets()'::regprocedure,
      'private.lock_retention_approval_targets()'::regprocedure
    ) and pg_get_functiondef(oid) ~ 'advisory'$$,
  array[0::bigint], 'retention and lifecycle functions contain no advisory lock'
);
select hasnt_function('private', 'serialize_retention_protection_change', array[]::text[], 'global serialization function is removed');
select results_eq(
  $$select count(distinct trigger_name)::bigint from information_schema.triggers
    where trigger_name in (
      'runtime_retention_holds_serialize', 'skill_runs_retention_serialize',
      'project_artifacts_retention_serialize', 'artifact_approval_outbox_retention_serialize'
    )$$,
  array[0::bigint], 'global serialization triggers are removed'
);
select results_eq(
  $$select count(distinct trigger_name)::bigint from information_schema.triggers
    where trigger_name in (
      'runtime_retention_holds_lock_target', 'skill_runs_lock_retention_targets',
      'artifact_approval_lock_retention_targets'
    )$$,
  array[3::bigint], 'protection-only writes lock deterministic target rows'
);

create temp table qg2_policy (value jsonb not null) on commit drop;
insert into qg2_policy values (
  '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb
);
grant select on qg2_policy to service_role;

insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('94000000-0000-0000-0000-000000000003', '94000000-0000-0000-0000-000000000001', 'retention-qg2', 'Retention QG2', 'active');

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, retry_eligible_until, created_at, updated_at
) values
  ('94000000-0000-0000-0000-000000000020', '94000000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"role-flow":true}', now() - interval '1 day', '2025-01-01', '2025-01-01'),
  ('94000000-0000-0000-0000-000000000021', '94000000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{}', now() + interval '1 day', '2025-01-01', '2025-01-01'),
  ('94000000-0000-0000-0000-000000000022', '94000000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{}', now() - interval '1 day', '2025-01-01', '2025-01-01');

create temp table qg2_role_preview (like private.runtime_retention_results including defaults) on commit drop;
alter table qg2_role_preview add column policy_hash text;
grant select, insert on qg2_role_preview to service_role;
create temp table qg2_role_apply (like qg2_role_preview including defaults) on commit drop;
grant select, insert on qg2_role_apply to service_role;

set local role service_role;
insert into qg2_role_preview (run_id, policy_hash, category, reason, action, candidate_count, applied_count)
select * from public.preview_evidence_retention((select value from qg2_policy), '2026-08-01T00:00:00Z');
select public.approve_evidence_retention_run(
  (select run_id from qg2_role_preview limit 1),
  (select policy_hash from qg2_role_preview limit 1),
  '2026-08-01T00:00:00Z', 'service-role-full-flow'
);
insert into qg2_role_apply (run_id, policy_hash, category, reason, action, candidate_count, applied_count)
select * from public.apply_evidence_retention(
  (select run_id from qg2_role_preview limit 1), (select value from qg2_policy), '2026-08-01T00:00:00Z'
);
reset role;

select results_eq($$select sum(applied_count)::bigint from qg2_role_apply$$, array[1::bigint], 'SET ROLE service_role completes preview, approval and apply');
select results_eq($$select input from public.skill_run_jobs where id = '94000000-0000-0000-0000-000000000020'$$, array['{}'::jsonb], 'service-role flow applies the exact preview');
select results_eq($$select status from private.runtime_retention_runs where id = (select run_id from qg2_role_preview limit 1)$$, array['consumed'::text], 'service-role flow consumes its approved run');

set local role service_role;
create temp table qg2_retry_result on commit drop as
select * from public.retry_skill_run_job('94000000-0000-0000-0000-000000000021');
select * from public.retry_skill_run_job('94000000-0000-0000-0000-000000000022');
reset role;
select results_eq($$select status from public.skill_run_jobs where id = '94000000-0000-0000-0000-000000000021'$$, array['queued'::text], 'database clock allows a still-eligible retry');
select results_eq($$select status from public.skill_run_jobs where id = '94000000-0000-0000-0000-000000000022'$$, array['failed'::text], 'database clock denies expired terminal-to-queued transition');
select results_eq($$select attempt from public.skill_run_jobs where id = '94000000-0000-0000-0000-000000000021'$$, array[2], 'winning retry increments exactly one attempt');

-- Freeze every temporal category, then move the source timestamps inside the
-- policy window after preview. Final DML must reject all six stale candidates.
insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, proposal, error,
  retry_eligible_until, created_at, updated_at
) values (
  '94000000-0000-0000-0000-000000000030', '94000000-0000-0000-0000-000000000001',
  '94000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"temporal":true}',
  '{"proposal":true}', '{"reason":"temporal"}', now() - interval '1 day', '2025-01-01', '2025-01-01'
);
insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry, created_at)
values ('94000000-0000-0000-0000-000000000030', 100, 1, 'log', '{"level":"info","message":"temporal"}', '2025-01-01');
insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status)
values ('94000000-0000-0000-0000-000000000040', '94000000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-000000000003', 'offerbook', 'temporal-artifact', 'failed');
insert into public.project_artifacts (
  id, workspace_id, project_id, artifact_type, title, format, state, verification, source, content, skill_run_id, created_at
) values (
  '94000000-0000-0000-0000-000000000050', '94000000-0000-0000-0000-000000000001',
  '94000000-0000-0000-0000-000000000003', 'offer', 'Temporal', 'markdown', 'example', 'pending', 'qg2', 'temporal',
  '94000000-0000-0000-0000-000000000040', '2025-01-01'
);
insert into public.human_decisions (
  id, workspace_id, project_id, decision_type, status, rationale, decided_by, decided_at
) values (
  '94000000-0000-0000-0000-000000000060', '94000000-0000-0000-0000-000000000001',
  '94000000-0000-0000-0000-000000000003', 'budget', 'approved', 'temporal rationale',
  '94000000-0000-0000-0000-000000000099', '2025-01-01'
);

create temp table qg2_temporal_preview on commit drop as
select * from public.preview_evidence_retention((select value from qg2_policy), '2026-08-01T00:00:00Z');
select results_eq(
  $$select sum(candidate_count)::bigint from qg2_temporal_preview$$,
  array[6::bigint], 'preview freezes input, proposal, failure, log, artifact and decision candidates'
);

update public.skill_run_jobs set created_at = '2026-07-31' where id = '94000000-0000-0000-0000-000000000030';
update public.skill_run_job_journal set created_at = '2026-07-31' where job_id = '94000000-0000-0000-0000-000000000030' and sequence = 100;
update public.project_artifacts set created_at = '2026-07-31' where id = '94000000-0000-0000-0000-000000000050';
update public.human_decisions set decided_at = '2026-07-31' where id = '94000000-0000-0000-0000-000000000060';
select public.approve_evidence_retention_run(
  (select run_id from qg2_temporal_preview limit 1), (select policy_hash from qg2_temporal_preview limit 1),
  '2026-08-01T00:00:00Z', 'temporal-revalidation-flow'
);
create temp table qg2_temporal_apply on commit drop as
select * from public.apply_evidence_retention(
  (select run_id from qg2_temporal_preview limit 1), (select value from qg2_policy), '2026-08-01T00:00:00Z'
);

select results_eq($$select sum(applied_count)::bigint from qg2_temporal_apply$$, array[0::bigint], 'final DML revalidates every temporal cutoff');
select results_eq(
  $$select input, proposal, error from public.skill_run_jobs where id = '94000000-0000-0000-0000-000000000030'$$,
  $$values ('{"temporal":true}'::jsonb, '{"proposal":true}'::jsonb, '{"reason":"temporal"}'::jsonb)$$,
  'recent input, proposal and failure payloads remain intact'
);
select results_eq($$select entry from public.skill_run_job_journal where job_id = '94000000-0000-0000-0000-000000000030' and sequence = 100$$, array['{"level":"info","message":"temporal"}'::jsonb], 'recent log remains intact');
select results_eq($$select count(*)::bigint from public.project_artifacts where id = '94000000-0000-0000-0000-000000000050'$$, array[1::bigint], 'recent artifact remains intact');
select results_eq($$select rationale from public.human_decisions where id = '94000000-0000-0000-0000-000000000060'$$, array['temporal rationale'::text], 'recent decision rationale remains intact');

select * from finish();
rollback;
