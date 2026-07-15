-- Policy-governed evidence retention (STORY-18.W2.1).
--
-- Safety properties:
--   * public RPC is SECURITY INVOKER and executable only by service_role;
--   * every call defaults to dry-run and apply needs an audited reason;
--   * active/recoverable work, recent retry windows, pending reviews and holds
--     are excluded before any mutation;
--   * approved evidence is retain-only;
--   * audit rows contain opaque hashes and aggregate rule metadata, never the
--     payload, PII, secrets or filesystem paths.

create table if not exists private.runtime_retention_runs (
  id uuid primary key default gen_random_uuid(),
  as_of timestamptz not null,
  mode text not null check (mode in ('dry-run', 'apply')),
  policy_hash text not null check (policy_hash ~ '^[0-9a-f]{64}$'),
  override_reason text,
  created_at timestamptz not null default now(),
  check ((mode = 'dry-run' and override_reason is null) or (mode = 'apply' and length(override_reason) between 8 and 160))
);

create table if not exists private.runtime_retention_holds (
  category text not null check (category in ('input', 'log', 'proposal', 'failure', 'artifact', 'decision', 'approved_evidence')),
  entity_id uuid not null,
  owner text not null check (length(btrim(owner)) between 1 and 64),
  reason text not null check (length(btrim(reason)) between 1 and 256),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (category, entity_id)
);

create table if not exists private.runtime_retention_audit (
  id bigint generated always as identity primary key,
  run_id uuid not null references private.runtime_retention_runs(id) on delete restrict,
  opaque_id text not null check (opaque_id ~ '^[0-9a-f]{64}$'),
  category text not null check (category in ('input', 'log', 'proposal', 'failure', 'artifact', 'decision', 'approved_evidence')),
  rule_reason text not null,
  action text not null check (action in ('redact', 'compact', 'delete', 'retain')),
  result text not null check (result in ('dry-run', 'applied')),
  absolute_path text check (absolute_path is null),
  created_at timestamptz not null default now(),
  unique (run_id, opaque_id, category)
);

-- Transaction-scoped staging with explicit run ownership. Rows are deleted
-- before the function returns; a failed call rolls them back atomically.
create table if not exists private.runtime_retention_candidates (
  run_id uuid not null references private.runtime_retention_runs(id) on delete cascade,
  category text not null,
  entity_id uuid not null,
  reason text not null,
  action text not null,
  primary key (run_id, category, entity_id)
);

alter table private.runtime_retention_runs enable row level security;
alter table private.runtime_retention_holds enable row level security;
alter table private.runtime_retention_audit enable row level security;
alter table private.runtime_retention_candidates enable row level security;

revoke all on table private.runtime_retention_runs from public, anon, authenticated;
revoke all on table private.runtime_retention_holds from public, anon, authenticated;
revoke all on table private.runtime_retention_audit from public, anon, authenticated;
revoke all on table private.runtime_retention_candidates from public, anon, authenticated;
grant select, insert on table private.runtime_retention_runs to service_role;
grant select, insert, update, delete on table private.runtime_retention_holds to service_role;
grant select, insert on table private.runtime_retention_audit to service_role;
grant select, insert, delete on table private.runtime_retention_candidates to service_role;
grant usage, select on sequence private.runtime_retention_audit_id_seq to service_role;

create index if not exists skill_run_jobs_retention_terminal_idx
  on public.skill_run_jobs (updated_at, id)
  where status in ('succeeded', 'failed', 'cancelled');
create index if not exists skill_run_job_journal_retention_idx
  on public.skill_run_job_journal (created_at, job_id, sequence)
  where kind = 'log';

create or replace function public.run_evidence_retention(
  p_policy jsonb,
  p_as_of timestamptz,
  p_apply boolean default false,
  p_override_reason text default null
)
returns table (
  category text,
  reason text,
  action text,
  candidate_count bigint,
  applied_count bigint
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_run_id uuid := gen_random_uuid();
  v_retry_grace integer;
  v_category text;
  v_expected_action text;
  v_rule jsonb;
  v_category_count integer;
begin
  if p_policy is null or jsonb_typeof(p_policy) <> 'object' or p_as_of is null then
    raise exception 'retention policy and as-of clock are required' using errcode = '22023';
  end if;
  if p_apply and (p_override_reason is null or length(btrim(p_override_reason)) not between 8 and 160) then
    raise exception 'apply requires an audited override reason' using errcode = '22023';
  end if;
  if not p_apply and p_override_reason is not null then
    raise exception 'dry-run cannot carry an apply override reason' using errcode = '22023';
  end if;

  begin
    v_retry_grace := (p_policy ->> 'retryGraceDays')::integer;
  exception when others then
    raise exception 'retryGraceDays must be an integer' using errcode = '22023';
  end;
  if v_retry_grace not between 1 and 90
     or jsonb_typeof(p_policy -> 'categories') <> 'object' then
    raise exception 'invalid retry grace or categories' using errcode = '22023';
  end if;
  select count(*) into v_category_count from jsonb_object_keys(p_policy -> 'categories');
  if v_category_count <> 7 then
    raise exception 'policy must contain exactly seven categories' using errcode = '22023';
  end if;

  foreach v_category in array array['input', 'log', 'proposal', 'failure', 'artifact', 'decision', 'approved_evidence']
  loop
    v_rule := p_policy -> 'categories' -> v_category;
    v_expected_action := case v_category
      when 'input' then 'redact'
      when 'log' then 'compact'
      when 'proposal' then 'redact'
      when 'failure' then 'compact'
      when 'artifact' then 'delete'
      when 'decision' then 'compact'
      else 'retain'
    end;
    if v_rule is null
       or jsonb_typeof(v_rule) <> 'object'
       or (select count(*) from jsonb_object_keys(v_rule)) <> 5
       or (v_rule ->> 'retentionDays') is null
       or (v_rule ->> 'action') is distinct from v_expected_action
       or nullif(btrim(v_rule ->> 'owner'), '') is null
       or nullif(btrim(v_rule ->> 'reason'), '') is null
       or (v_rule ->> 'overrideAudited') is distinct from 'true' then
      raise exception 'invalid retention rule for category %', v_category using errcode = '22023';
    end if;
    begin
      if (v_rule ->> 'retentionDays')::integer not between 1 and 3650 then
        raise exception 'retentionDays out of range';
      end if;
    exception when others then
      raise exception 'invalid retentionDays for category %', v_category using errcode = '22023';
    end;
  end loop;

  insert into private.runtime_retention_runs (id, as_of, mode, policy_hash, override_reason)
  values (
    v_run_id,
    p_as_of,
    case when p_apply then 'apply' else 'dry-run' end,
    encode(extensions.digest(convert_to(p_policy::text, 'UTF8'), 'sha256'), 'hex'),
    case when p_apply then btrim(p_override_reason) else null end
  );

  -- Job payload categories share the same protection fence: no active job,
  -- live lease, recent retry window, pending review or explicit hold enters the
  -- candidate set.
  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'input', job.id, p_policy #>> '{categories,input,reason}', 'redact'
  from public.skill_run_jobs as job
  where job.status in ('succeeded', 'failed', 'cancelled')
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,input,retentionDays}')::integer)
    and job.updated_at < p_as_of - make_interval(days => v_retry_grace)
    and job.input <> '{}'::jsonb
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category = 'input' and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    );

  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'proposal', job.id, p_policy #>> '{categories,proposal,reason}', 'redact'
  from public.skill_run_jobs as job
  where job.status in ('succeeded', 'failed', 'cancelled')
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,proposal,retentionDays}')::integer)
    and job.updated_at < p_as_of - make_interval(days => v_retry_grace)
    and job.proposal is not null
    and not exists (select 1 from public.skill_runs as run where run.id = job.id and run.status in ('needs_review', 'done'))
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('proposal', 'approved_evidence') and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    );

  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'failure', job.id, p_policy #>> '{categories,failure,reason}', 'compact'
  from public.skill_run_jobs as job
  where job.status = 'failed'
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,failure,retentionDays}')::integer)
    and job.updated_at < p_as_of - make_interval(days => v_retry_grace)
    and job.error is not null
    and job.error is distinct from '{"reason":"retained_failure"}'::jsonb
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category = 'failure' and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    );

  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'log', journal.job_id, p_policy #>> '{categories,log,reason}', 'compact'
  from public.skill_run_job_journal as journal
  join public.skill_run_jobs as job on job.id = journal.job_id
  where journal.kind = 'log'
    and job.status in ('succeeded', 'failed', 'cancelled')
    and journal.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,log,retentionDays}')::integer)
    and job.updated_at < p_as_of - make_interval(days => v_retry_grace)
    and journal.entry is distinct from '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category = 'log' and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    )
  group by journal.job_id;

  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'artifact', artifact.id, p_policy #>> '{categories,artifact,reason}', 'delete'
  from public.project_artifacts as artifact
  where artifact.state in ('example', 'proposal', 'stale')
    and artifact.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,artifact,retentionDays}')::integer)
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('artifact', 'approved_evidence') and hold.entity_id = artifact.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    );

  insert into private.runtime_retention_candidates (run_id, category, entity_id, reason, action)
  select v_run_id, 'decision', decision.id, p_policy #>> '{categories,decision,reason}', 'compact'
  from public.human_decisions as decision
  where decision.rationale is not null
    and decision.decided_at < p_as_of - make_interval(days => (p_policy #>> '{categories,decision,retentionDays}')::integer)
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('decision', 'approved_evidence') and hold.entity_id = decision.id
        and (hold.expires_at is null or hold.expires_at > p_as_of)
    );

  if p_apply then
    update public.skill_run_jobs as job set input = '{}'::jsonb
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = v_run_id and candidate.category = 'input' and candidate.entity_id = job.id;

    update public.skill_run_jobs as job set proposal = null
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = v_run_id and candidate.category = 'proposal' and candidate.entity_id = job.id;

    update public.skill_run_jobs as job set error = '{"reason":"retained_failure"}'::jsonb
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = v_run_id and candidate.category = 'failure' and candidate.entity_id = job.id;

    update public.skill_run_job_journal as journal
       set entry = '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
      from private.runtime_retention_candidates as candidate
     where candidate.run_id = v_run_id and candidate.category = 'log' and candidate.entity_id = journal.job_id and journal.kind = 'log';

    delete from public.project_artifacts as artifact
    using private.runtime_retention_candidates as candidate
    where candidate.run_id = v_run_id and candidate.category = 'artifact' and candidate.entity_id = artifact.id;

    update public.human_decisions as decision set rationale = null
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = v_run_id and candidate.category = 'decision' and candidate.entity_id = decision.id;
  end if;

  insert into private.runtime_retention_audit (
    run_id, opaque_id, category, rule_reason, action, result
  )
  select
    v_run_id,
    encode(extensions.digest(convert_to(candidate.category || ':' || candidate.entity_id::text, 'UTF8'), 'sha256'), 'hex'),
    candidate.category,
    candidate.reason,
    candidate.action,
    case when p_apply then 'applied' else 'dry-run' end
  from private.runtime_retention_candidates as candidate
  where candidate.run_id = v_run_id;

  return query
  select
    rule.key,
    rule.value ->> 'reason',
    rule.value ->> 'action',
    count(candidate.entity_id)::bigint,
    case when p_apply then count(candidate.entity_id)::bigint else 0::bigint end
  from jsonb_each(p_policy -> 'categories') as rule(key, value)
  left join private.runtime_retention_candidates as candidate
    on candidate.run_id = v_run_id and candidate.category = rule.key
  group by rule.key, rule.value
  order by rule.key;

  delete from private.runtime_retention_candidates where run_id = v_run_id;
end;
$$;

revoke all on function public.run_evidence_retention(jsonb, timestamptz, boolean, text)
  from public, anon, authenticated;
grant execute on function public.run_evidence_retention(jsonb, timestamptz, boolean, text)
  to service_role;

comment on function public.run_evidence_retention(jsonb, timestamptz, boolean, text) is
  'Backend-only dry-run-first retention executor. Returns aggregates only; detailed audit uses opaque identifiers.';

-- Rollback (safe while audit history has no external retention obligation):
--   drop function if exists public.run_evidence_retention(jsonb, timestamptz, boolean, text);
--   drop index if exists public.skill_run_job_journal_retention_idx;
--   drop index if exists public.skill_run_jobs_retention_terminal_idx;
--   drop table if exists private.runtime_retention_audit;
--   drop table if exists private.runtime_retention_candidates;
--   drop table if exists private.runtime_retention_holds;
--   drop table if exists private.runtime_retention_runs;
