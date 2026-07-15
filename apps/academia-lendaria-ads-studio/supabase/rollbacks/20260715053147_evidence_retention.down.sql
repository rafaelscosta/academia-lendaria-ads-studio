-- Executable full-feature down migration for STORY-18.W2.1.
--
-- Local validation command (destructive to the local retention schema):
--   docker exec -i supabase_db_academia-lendaria-ads-studio psql \
--     -v ON_ERROR_STOP=1 -U postgres -d postgres \
--     < supabase/rollbacks/20260715053147_evidence_retention.down.sql
-- Restore forward state afterwards with `supabase db reset --local`.
-- Production use requires an authorized export of retention audit history.

begin;

-- Trigger dependencies must disappear before their functions and target column.
drop trigger if exists runtime_retention_holds_lock_target on private.runtime_retention_holds;
drop trigger if exists skill_runs_lock_retention_targets on public.skill_runs;
drop trigger if exists artifact_approval_lock_retention_targets on public.artifact_approval_outbox;
drop trigger if exists skill_run_jobs_retry_eligibility on public.skill_run_jobs;
drop trigger if exists runtime_retention_holds_serialize on private.runtime_retention_holds;
drop trigger if exists skill_runs_retention_serialize on public.skill_runs;
drop trigger if exists project_artifacts_retention_serialize on public.project_artifacts;
drop trigger if exists artifact_approval_outbox_retention_serialize on public.artifact_approval_outbox;

-- Remove public API first so no new preview, approval, apply or retry can start.
drop function if exists public.retry_skill_run_job(uuid);
drop function if exists public.apply_evidence_retention(uuid, jsonb, timestamptz);
drop function if exists public.approve_evidence_retention_run(uuid, text, timestamptz, text);
drop function if exists public.preview_evidence_retention(jsonb, timestamptz);
drop function if exists public.run_evidence_retention(jsonb, timestamptz, boolean, text);

drop function if exists private.lock_retention_approval_targets();
drop function if exists private.lock_retention_skill_run_targets();
drop function if exists private.lock_retention_hold_target();
drop function if exists private.collect_evidence_retention_candidates(uuid, jsonb, timestamptz);
drop function if exists private.validate_evidence_retention_policy(jsonb);
drop function if exists private.set_skill_run_retry_eligibility();
drop function if exists private.serialize_retention_protection_change();

drop index if exists public.skill_run_job_journal_retention_idx;
drop index if exists public.skill_run_jobs_retention_terminal_idx;

-- `runtime_retention_audit.run_id` is RESTRICT, so audit precedes runs.
drop table if exists private.runtime_retention_audit;
drop table if exists private.runtime_retention_results;
drop table if exists private.runtime_retention_candidates;
drop table if exists private.runtime_retention_holds;
drop table if exists private.runtime_retention_runs;

alter table public.skill_run_jobs drop column if exists retry_eligible_until;
revoke usage on schema private from service_role;

commit;

-- Executable schema-state assertions: API, private state, column, indexes and
-- feature-specific schema authority must match the pre-retention surface.
do $$
begin
  if to_regprocedure('public.retry_skill_run_job(uuid)') is not null
     or to_regprocedure('public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)') is not null
     or to_regprocedure('public.approve_evidence_retention_run(uuid,text,timestamp with time zone,text)') is not null
     or to_regprocedure('public.preview_evidence_retention(jsonb,timestamp with time zone)') is not null
     or to_regprocedure('public.run_evidence_retention(jsonb,timestamp with time zone,boolean,text)') is not null then
    raise exception 'down validation failed: retention API remains';
  end if;

  if to_regclass('private.runtime_retention_runs') is not null
     or to_regclass('private.runtime_retention_holds') is not null
     or to_regclass('private.runtime_retention_candidates') is not null
     or to_regclass('private.runtime_retention_results') is not null
     or to_regclass('private.runtime_retention_audit') is not null then
    raise exception 'down validation failed: private retention state remains';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'skill_run_jobs'
      and column_name = 'retry_eligible_until'
  ) then
    raise exception 'down validation failed: retry eligibility column remains';
  end if;

  if to_regclass('public.skill_run_job_journal_retention_idx') is not null
     or to_regclass('public.skill_run_jobs_retention_terminal_idx') is not null then
    raise exception 'down validation failed: retention indexes remain';
  end if;

  if has_schema_privilege('service_role', 'private', 'USAGE') then
    raise exception 'down validation failed: feature schema grant remains';
  end if;

  if not has_table_privilege('service_role', 'public.skill_run_jobs', 'SELECT')
     or not has_table_privilege('service_role', 'public.skill_run_jobs', 'UPDATE') then
    raise exception 'down validation failed: pre-existing job-store grants were damaged';
  end if;
end;
$$;

select
  to_regprocedure('public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)') is null as api_removed,
  to_regclass('private.runtime_retention_runs') is null as private_state_removed,
  not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'skill_run_jobs'
      and column_name = 'retry_eligible_until'
  ) as retry_column_removed,
  not has_schema_privilege('service_role', 'private', 'USAGE') as feature_grant_removed;
