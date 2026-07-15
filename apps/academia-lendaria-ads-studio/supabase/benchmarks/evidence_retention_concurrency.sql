-- Concurrent apply harness for STORY-18.W2.1. Local synthetic data only.
-- It launches two independent PostgreSQL sessions against one approved preview,
-- verifies identical replay results and cleans every fixture before exiting.
-- Run with the same docker/psql command documented in evidence_retention.sql.
-- Pass the disposable local DB password at execution time with
-- `-v local_db_password=...`; the credential is never persisted here.

\if :{?local_db_password}
\else
  \echo 'local_db_password psql variable is required'
  \quit
\endif

\set policy '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'
\set as_of '2026-08-01T00:00:00Z'

create extension if not exists dblink with schema extensions;

insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('93000000-0000-0000-0000-000000000003', '93000000-0000-0000-0000-000000000001', 'retention-concurrency', 'Retention concurrency', 'active');
insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input,
  retry_eligible_until, created_at, updated_at
) values (
  '93000000-0000-0000-0000-000000000020', '93000000-0000-0000-0000-000000000001',
  '93000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"synthetic":true}',
  now() - interval '1 day', '2025-01-01', '2025-01-01'
);

select run_id, policy_hash
from public.preview_evidence_retention(:'policy'::jsonb, :'as_of'::timestamptz)
limit 1
\gset

select public.approve_evidence_retention_run(
  :'run_id'::uuid, :'policy_hash', :'as_of'::timestamptz, 'concurrent-apply-harness'
);
create temp table concurrency_identity as select :'run_id'::uuid as run_id;

select format('host=host.docker.internal port=54322 dbname=postgres user=postgres password=%s', :'local_db_password') as dblink_conn
\gset
select extensions.dblink_connect('retention-c1', :'dblink_conn');
select extensions.dblink_connect('retention-c2', :'dblink_conn');
select format(
  'select jsonb_agg(to_jsonb(r) order by category)::text from public.apply_evidence_retention(%L::uuid,%L::jsonb,%L::timestamptz) r',
  :'run_id', :'policy', :'as_of'
) as concurrent_query
\gset

select extensions.dblink_send_query('retention-c1', :'concurrent_query');
select extensions.dblink_send_query('retention-c2', :'concurrent_query');
create temp table concurrent_result_one as
select * from extensions.dblink_get_result('retention-c1') as result(payload text);
create temp table concurrent_result_two as
select * from extensions.dblink_get_result('retention-c2') as result(payload text);

do $$
begin
  if (select payload from concurrent_result_one) is distinct from
     (select payload from concurrent_result_two) then
    raise exception 'concurrent apply results diverged';
  end if;
  if (select status from private.runtime_retention_runs where id = (select run_id from concurrency_identity)) <> 'consumed' then
    raise exception 'approved preview was not consumed';
  end if;
  if (select count(*) from private.runtime_retention_audit where run_id = (select run_id from concurrency_identity) and result = 'applied') <> 1 then
    raise exception 'concurrent apply duplicated or lost audit evidence';
  end if;
end;
$$;

select (select payload from concurrent_result_one) =
       (select payload from concurrent_result_two) as identical_results,
       (select status from private.runtime_retention_runs where id = :'run_id') as run_status,
       (select count(*) from private.runtime_retention_audit where run_id = :'run_id' and result = 'applied') as applied_audit_rows;

select extensions.dblink_disconnect('retention-c1');
select extensions.dblink_disconnect('retention-c2');
delete from private.runtime_retention_audit where run_id = :'run_id';
delete from private.runtime_retention_results where run_id = :'run_id';
delete from private.runtime_retention_runs where id = :'run_id';
delete from public.marketing_projects where id = '93000000-0000-0000-0000-000000000003';
drop extension dblink;
