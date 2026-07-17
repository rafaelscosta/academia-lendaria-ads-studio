-- Apply-vs-lifecycle concurrency harness for STORY-18.W2.1 QG3.
-- Two independent sessions race one approved preview against a new hold and a
-- new needs-review link. Entity row locks order both outcomes without a global
-- advisory lock. All synthetic fixtures are removed before exit.

\if :{?local_db_password}
\else
  \echo 'local_db_password psql variable is required'
  \quit
\endif

\set policy '{"retryGraceDays":7,"categories":{"input":{"retentionDays":30,"action":"redact","owner":"runtime","reason":"data-minimization","overrideAudited":true},"log":{"retentionDays":30,"action":"compact","owner":"runtime","reason":"bounded-history","overrideAudited":true},"proposal":{"retentionDays":90,"action":"redact","owner":"product","reason":"data-minimization","overrideAudited":true},"failure":{"retentionDays":90,"action":"compact","owner":"runtime","reason":"recovery-history","overrideAudited":true},"artifact":{"retentionDays":180,"action":"delete","owner":"product","reason":"stale-artifacts","overrideAudited":true},"decision":{"retentionDays":365,"action":"compact","owner":"product","reason":"decision-minimization","overrideAudited":true},"approved_evidence":{"retentionDays":2555,"action":"retain","owner":"legal","reason":"approved-audit-evidence","overrideAudited":true}}}'
\set as_of '2026-08-01T00:00:00Z'

create extension if not exists dblink with schema extensions;
insert into public.marketing_projects (id, workspace_id, slug, name, status)
values ('95000000-0000-0000-0000-000000000003', '95000000-0000-0000-0000-000000000001', 'retention-lifecycle-race', 'Retention lifecycle race', 'active');
insert into public.skill_run_jobs (
  id, workspace_id, project_id, skill_id, status, input,
  retry_eligible_until, created_at, updated_at
) values
  ('95000000-0000-0000-0000-000000000020', '95000000-0000-0000-0000-000000000001', '95000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"hold-race":true}', now() - interval '1 day', '2025-01-01', '2025-01-01'),
  ('95000000-0000-0000-0000-000000000021', '95000000-0000-0000-0000-000000000001', '95000000-0000-0000-0000-000000000003', 'offerbook', 'failed', '{"review-race":true}', now() - interval '1 day', '2025-01-01', '2025-01-01');

select run_id, policy_hash
from public.preview_evidence_retention(:'policy'::jsonb, :'as_of'::timestamptz)
limit 1
\gset
select public.approve_evidence_retention_run(:'run_id', :'policy_hash', :'as_of', 'lifecycle-race-harness');
create temp table lifecycle_identity as select :'run_id'::uuid as run_id;

select format('host=host.docker.internal port=54322 dbname=postgres user=postgres password=%s', :'local_db_password') as dblink_conn
\gset
select extensions.dblink_connect('lifecycle-writer', :'dblink_conn');
select extensions.dblink_connect('retention-apply', :'dblink_conn');

select extensions.dblink_send_query(
  'lifecycle-writer',
  $query$
    do $remote$
    begin
      insert into private.runtime_retention_holds (category, entity_id, owner, reason)
      values ('input', '95000000-0000-0000-0000-000000000020', 'qg3', 'concurrent hold');
      insert into public.skill_runs (id, workspace_id, project_id, skill_id, skill_hash, status, input_snapshot)
      values (
        '95000000-0000-0000-0000-000000000040', '95000000-0000-0000-0000-000000000001',
        '95000000-0000-0000-0000-000000000003', 'offerbook', 'qg3-review', 'needs_review', '{}'
      );
      update public.skill_runs
      set input_snapshot = '{"jobId":"95000000-0000-0000-0000-000000000021"}'
      where id = '95000000-0000-0000-0000-000000000040';
      perform pg_sleep(1);
    end
    $remote$;
  $query$
);

select format(
  'with delayed as (select pg_sleep(0.25)) select jsonb_agg(to_jsonb(r) order by category)::text from delayed cross join lateral public.apply_evidence_retention(%L::uuid,%L::jsonb,%L::timestamptz) r',
  :'run_id', :'policy', :'as_of'
) as apply_query
\gset
select extensions.dblink_send_query('retention-apply', :'apply_query');

select * from extensions.dblink_get_result('lifecycle-writer') as result(status text);
create temp table lifecycle_apply_result as
select * from extensions.dblink_get_result('retention-apply') as result(payload text);

do $$
begin
  if (select status from private.runtime_retention_runs where id = (select run_id from lifecycle_identity)) <> 'consumed' then
    raise exception 'retention race did not consume the approved preview';
  end if;
  if (select sum(applied_count) from private.runtime_retention_results where run_id = (select run_id from lifecycle_identity)) <> 0 then
    raise exception 'apply mutated evidence protected by a winning lifecycle write';
  end if;
  if (select count(*) from private.runtime_retention_audit where run_id = (select run_id from lifecycle_identity) and result = 'applied') <> 0 then
    raise exception 'apply emitted false audit evidence during lifecycle race';
  end if;
end;
$$;

select
  (select status from private.runtime_retention_runs where id = :'run_id') as run_status,
  (select sum(applied_count) from private.runtime_retention_results where run_id = :'run_id') as applied_count,
  (select input from public.skill_run_jobs where id = '95000000-0000-0000-0000-000000000020') as held_input,
  (select input from public.skill_run_jobs where id = '95000000-0000-0000-0000-000000000021') as review_input;

select extensions.dblink_disconnect('lifecycle-writer');
select extensions.dblink_disconnect('retention-apply');
delete from private.runtime_retention_audit where run_id = :'run_id';
delete from private.runtime_retention_results where run_id = :'run_id';
delete from private.runtime_retention_runs where id = :'run_id';
delete from public.marketing_projects where id = '95000000-0000-0000-0000-000000000003';
drop extension dblink;
