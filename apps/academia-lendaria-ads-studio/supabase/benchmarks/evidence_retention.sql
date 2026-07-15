-- Versioned benchmark + service-role + rollback harness for STORY-18.W2.1.
-- Local synthetic data only; the transaction is always rolled back.
-- Run from apps/academia-lendaria-ads-studio:
--   docker exec -i supabase_db_academia-lendaria-ads-studio psql \
--     -v ON_ERROR_STOP=1 -U postgres -d postgres \
--     < supabase/benchmarks/evidence_retention.sql

\timing on
begin;

create temp table benchmark_policy (value jsonb not null) on commit drop;
insert into benchmark_policy values (
  '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'::jsonb
);

insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('92000000-0000-0000-0000-000000000003', '92000000-0000-0000-0000-000000000001', 'retention-benchmark', 'Retention benchmark', 'active');

insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input, error,
  retry_eligible_until, created_at, updated_at
)
select gen_random_uuid(), '92000000-0000-0000-0000-000000000001',
  '92000000-0000-0000-0000-000000000003', 'offerbook', 'failed',
  jsonb_build_object('synthetic', series), jsonb_build_object('reason', 'synthetic'),
  now() - interval '1 day', '2025-01-01', '2025-01-01'
from generate_series(1, 10000) as series;

create temp table benchmark_preview on commit drop as
select * from public.preview_evidence_retention(
  (select value from benchmark_policy), '2026-08-01T00:00:00Z'
);

do $$
begin
  if (select sum(candidate_count) from benchmark_preview) <> 20000 then
    raise exception 'benchmark expected 20000 exact field candidates';
  end if;
  if (select count(*) from benchmark_preview) <> 7 then
    raise exception 'benchmark expected seven aggregate categories';
  end if;
end;
$$;

select run_id from benchmark_preview limit 1
\gset
set local role service_role;
select count(*) as service_role_visible_runs
from private.runtime_retention_runs
where id = :'run_id'::uuid;
reset role;

select category, candidate_count, applied_count
from benchmark_preview
order by category;

rollback;

select count(*) as rollback_residual_jobs
from public.skill_run_jobs
where project_id = '92000000-0000-0000-0000-000000000003';
