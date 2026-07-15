-- QG hardening for policy-governed evidence retention (STORY-18.W2.1).
--
-- This is an append-only corrective migration because the first migration was
-- already committed and exercised locally before the independent QG. Remote
-- deployment is still out of scope (`deploy_type: none`).

grant usage on schema private to service_role;

alter table public.skill_run_jobs
  add column if not exists retry_eligible_until timestamptz;

update public.skill_run_jobs
set retry_eligible_until = updated_at + interval '7 days'
where status in ('succeeded', 'failed', 'cancelled')
  and retry_eligible_until is null;

create or replace function private.set_skill_run_retry_eligibility()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- Serialize lifecycle changes with retention apply. The constant is private
  -- to this migration family and held only for the current transaction.
  perform pg_advisory_xact_lock(180021);
  if new.status in ('succeeded', 'failed', 'cancelled') then
    if tg_op = 'INSERT' then
      new.retry_eligible_until := coalesce(new.retry_eligible_until, now() + interval '7 days');
    else
      new.retry_eligible_until := coalesce(
        new.retry_eligible_until,
        old.retry_eligible_until,
        now() + interval '7 days'
      );
    end if;
  else
    new.retry_eligible_until := null;
  end if;
  return new;
end;
$$;

revoke all on function private.set_skill_run_retry_eligibility()
  from public, anon, authenticated;

drop trigger if exists skill_run_jobs_retry_eligibility on public.skill_run_jobs;
create trigger skill_run_jobs_retry_eligibility
before insert or update of status, lease_owner, lease_expires_at, retry_eligible_until
on public.skill_run_jobs
for each row execute function private.set_skill_run_retry_eligibility();

create or replace function private.serialize_retention_protection_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(180021);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.serialize_retention_protection_change()
  from public, anon, authenticated;

drop trigger if exists runtime_retention_holds_serialize on private.runtime_retention_holds;
create trigger runtime_retention_holds_serialize
before insert or update or delete on private.runtime_retention_holds
for each row execute function private.serialize_retention_protection_change();

drop trigger if exists skill_runs_retention_serialize on public.skill_runs;
create trigger skill_runs_retention_serialize
before insert or update or delete on public.skill_runs
for each row execute function private.serialize_retention_protection_change();

drop trigger if exists project_artifacts_retention_serialize on public.project_artifacts;
create trigger project_artifacts_retention_serialize
before insert or update or delete on public.project_artifacts
for each row execute function private.serialize_retention_protection_change();

drop trigger if exists artifact_approval_outbox_retention_serialize on public.artifact_approval_outbox;
create trigger artifact_approval_outbox_retention_serialize
before insert or update or delete on public.artifact_approval_outbox
for each row execute function private.serialize_retention_protection_change();

alter table private.runtime_retention_runs
  add column if not exists status text not null default 'previewed',
  add column if not exists approval_reason text,
  add column if not exists approved_at timestamptz,
  add column if not exists consumed_at timestamptz;

update private.runtime_retention_runs
set status = case when mode = 'apply' then 'consumed' else 'previewed' end,
    consumed_at = case when mode = 'apply' then created_at else null end;

alter table private.runtime_retention_runs
  drop constraint if exists runtime_retention_runs_status_check;
alter table private.runtime_retention_runs
  add constraint runtime_retention_runs_status_check
  check (status in ('previewed', 'approved', 'consumed'));

alter table private.runtime_retention_candidates
  add column if not exists subentity_key bigint not null default 0,
  add column if not exists applied boolean not null default false;

alter table private.runtime_retention_candidates
  drop constraint if exists runtime_retention_candidates_pkey;
alter table private.runtime_retention_candidates
  add primary key (run_id, category, entity_id, subentity_key);

alter table private.runtime_retention_audit
  drop constraint if exists runtime_retention_audit_run_id_opaque_id_category_key;
alter table private.runtime_retention_audit
  add constraint runtime_retention_audit_run_entity_category_result_key
  unique (run_id, opaque_id, category, result);

create table if not exists private.runtime_retention_results (
  run_id uuid not null references private.runtime_retention_runs(id) on delete cascade,
  category text not null,
  reason text not null,
  action text not null,
  candidate_count bigint not null default 0 check (candidate_count >= 0),
  applied_count bigint not null default 0 check (applied_count >= 0 and applied_count <= candidate_count),
  primary key (run_id, category)
);

alter table private.runtime_retention_results enable row level security;
revoke all on table private.runtime_retention_results from public, anon, authenticated;
grant select, insert, update, delete on table private.runtime_retention_results to service_role;

-- The old mixed dry-run/apply RPC is removed. Mutation now requires a persisted
-- preview, a separate approval transition, and one-time consumption.
drop function if exists public.run_evidence_retention(jsonb, timestamptz, boolean, text);

create or replace function private.validate_evidence_retention_policy(p_policy jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_category text;
  v_rule jsonb;
  v_expected_action text;
begin
  if p_policy is null
     or jsonb_typeof(p_policy) <> 'object'
     or (p_policy ->> 'retryGraceDays') is distinct from '7'
     or jsonb_typeof(p_policy -> 'categories') <> 'object'
     or (select count(*) from jsonb_object_keys(p_policy -> 'categories')) <> 7 then
    raise exception 'invalid evidence retention policy envelope' using errcode = '22023';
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
       or jsonb_typeof(v_rule -> 'retentionDays') <> 'number'
       or (v_rule ->> 'retentionDays')::integer not between 1 and 3650
       or (v_rule ->> 'action') is distinct from v_expected_action
       or nullif(btrim(v_rule ->> 'owner'), '') is null
       or nullif(btrim(v_rule ->> 'reason'), '') is null
       or (v_rule ->> 'overrideAudited') is distinct from 'true' then
      raise exception 'invalid evidence retention rule for %', v_category using errcode = '22023';
    end if;
  end loop;

  return encode(extensions.digest(convert_to(p_policy::text, 'UTF8'), 'sha256'), 'hex');
exception when invalid_text_representation then
  raise exception 'retentionDays must be an integer' using errcode = '22023';
end;
$$;

revoke all on function private.validate_evidence_retention_policy(jsonb)
  from public, anon, authenticated;
grant execute on function private.validate_evidence_retention_policy(jsonb)
  to service_role;

create or replace function private.collect_evidence_retention_candidates(
  p_run_id uuid,
  p_policy jsonb,
  p_as_of timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from private.runtime_retention_candidates as candidate
  where candidate.run_id = p_run_id;

  -- Successful jobs are awaiting or contain approved evidence and are never
  -- candidates. Failed/cancelled jobs become eligible only after the exact
  -- retry window enforced by the Supabase job adapter has expired.
  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'input', job.id, 0,
    p_policy #>> '{categories,input,reason}', 'redact'
  from public.skill_run_jobs as job
  where job.status in ('failed', 'cancelled')
    and job.retry_eligible_until is not null
    and job.retry_eligible_until <= now()
    and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,input,retentionDays}')::integer)
    and job.input <> '{}'::jsonb
    and not exists (
      select 1 from public.skill_runs as run
      where run.input_snapshot ->> 'jobId' = job.id::text
        and run.status in ('needs_review', 'done')
    )
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('input', 'approved_evidence') and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > now())
    );

  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'proposal', job.id, 0,
    p_policy #>> '{categories,proposal,reason}', 'redact'
  from public.skill_run_jobs as job
  where job.status in ('failed', 'cancelled')
    and job.retry_eligible_until is not null
    and job.retry_eligible_until <= now()
    and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,proposal,retentionDays}')::integer)
    and job.proposal is not null
    and not exists (
      select 1 from public.skill_runs as run
      where run.input_snapshot ->> 'jobId' = job.id::text
        and run.status in ('needs_review', 'done')
    )
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('proposal', 'approved_evidence') and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > now())
    );

  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'failure', job.id, 0,
    p_policy #>> '{categories,failure,reason}', 'compact'
  from public.skill_run_jobs as job
  where job.status = 'failed'
    and job.retry_eligible_until is not null
    and job.retry_eligible_until <= now()
    and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
    and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,failure,retentionDays}')::integer)
    and job.error is not null
    and job.error is distinct from '{"reason":"retained_failure"}'::jsonb
    and not exists (
      select 1 from public.skill_runs as run
      where run.input_snapshot ->> 'jobId' = job.id::text
        and run.status in ('needs_review', 'done')
    )
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('failure', 'approved_evidence') and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > now())
    );

  -- One candidate per exact journal sequence. A newer log on the same job is
  -- not compacted merely because an older sibling is due.
  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'log', journal.job_id, journal.sequence,
    p_policy #>> '{categories,log,reason}', 'compact'
  from public.skill_run_job_journal as journal
  join public.skill_run_jobs as job on job.id = journal.job_id
  where journal.kind = 'log'
    and job.status in ('failed', 'cancelled')
    and job.retry_eligible_until is not null
    and job.retry_eligible_until <= now()
    and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
    and journal.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,log,retentionDays}')::integer)
    and journal.entry is distinct from '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
    and not exists (
      select 1 from public.skill_runs as run
      where run.input_snapshot ->> 'jobId' = job.id::text
        and run.status in ('needs_review', 'done')
    )
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('log', 'approved_evidence') and hold.entity_id = job.id
        and (hold.expires_at is null or hold.expires_at > now())
    );

  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'artifact', artifact.id, 0,
    p_policy #>> '{categories,artifact,reason}', 'delete'
  from public.project_artifacts as artifact
  where artifact.state in ('example', 'proposal', 'stale')
    and artifact.verification <> 'confirmed'
    and artifact.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,artifact,retentionDays}')::integer)
    and not exists (
      select 1 from public.skill_runs as run
      where run.id = artifact.skill_run_id and run.status in ('needs_review', 'done')
    )
    and not exists (
      select 1 from public.artifact_approval_outbox as approval
      where approval.skill_run_id = artifact.skill_run_id
        and (approval.decision = 'approve' or approval.state in ('pending', 'materializing', 'materialized', 'recording', 'done'))
    )
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('artifact', 'approved_evidence') and hold.entity_id = artifact.id
        and (hold.expires_at is null or hold.expires_at > now())
    );

  insert into private.runtime_retention_candidates
    (run_id, category, entity_id, subentity_key, reason, action)
  select p_run_id, 'decision', decision.id, 0,
    p_policy #>> '{categories,decision,reason}', 'compact'
  from public.human_decisions as decision
  where decision.rationale is not null
    and decision.decided_at < p_as_of - make_interval(days => (p_policy #>> '{categories,decision,retentionDays}')::integer)
    and not exists (
      select 1 from private.runtime_retention_holds as hold
      where hold.category in ('decision', 'approved_evidence') and hold.entity_id = decision.id
        and (hold.expires_at is null or hold.expires_at > now())
    );
end;
$$;

revoke all on function private.collect_evidence_retention_candidates(uuid, jsonb, timestamptz)
  from public, anon, authenticated;
grant execute on function private.collect_evidence_retention_candidates(uuid, jsonb, timestamptz)
  to service_role;

create or replace function public.preview_evidence_retention(
  p_policy jsonb,
  p_as_of timestamptz
)
returns table (
  run_id uuid,
  policy_hash text,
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
  v_policy_hash text;
begin
  if p_as_of is null then
    raise exception 'preview as-of clock is required' using errcode = '22023';
  end if;
  v_policy_hash := private.validate_evidence_retention_policy(p_policy);
  insert into private.runtime_retention_runs (id, as_of, mode, policy_hash, status)
  values (v_run_id, p_as_of, 'dry-run', v_policy_hash, 'previewed');
  perform private.collect_evidence_retention_candidates(v_run_id, p_policy, p_as_of);

  insert into private.runtime_retention_results
    (run_id, category, reason, action, candidate_count, applied_count)
  select v_run_id, rule.key, rule.value ->> 'reason', rule.value ->> 'action',
    count(candidate.entity_id), 0
  from jsonb_each(p_policy -> 'categories') as rule(key, value)
  left join private.runtime_retention_candidates as candidate
    on candidate.run_id = v_run_id and candidate.category = rule.key
  group by rule.key, rule.value;

  insert into private.runtime_retention_audit
    (run_id, opaque_id, category, rule_reason, action, result)
  select v_run_id,
    encode(extensions.digest(convert_to(candidate.category || ':' || candidate.entity_id::text || ':' || candidate.subentity_key::text, 'UTF8'), 'sha256'), 'hex'),
    candidate.category, candidate.reason, candidate.action, 'dry-run'
  from private.runtime_retention_candidates as candidate
  where candidate.run_id = v_run_id;

  return query
  select result.run_id, v_policy_hash, result.category, result.reason,
    result.action, result.candidate_count, result.applied_count
  from private.runtime_retention_results as result
  where result.run_id = v_run_id
  order by result.category;
end;
$$;

create or replace function public.approve_evidence_retention_run(
  p_run_id uuid,
  p_policy_hash text,
  p_as_of timestamptz,
  p_approval_reason text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_run private.runtime_retention_runs%rowtype;
begin
  if p_approval_reason is null or length(btrim(p_approval_reason)) not between 8 and 160 then
    raise exception 'approval reason is required' using errcode = '22023';
  end if;
  select * into v_run from private.runtime_retention_runs
  where id = p_run_id for update;
  if not found then
    raise exception 'retention preview not found' using errcode = 'P0002';
  end if;
  if v_run.policy_hash is distinct from p_policy_hash or v_run.as_of is distinct from p_as_of then
    raise exception 'retention preview identity mismatch' using errcode = '22023';
  end if;
  if v_run.status = 'consumed' then return true; end if;
  if v_run.status = 'approved' then return true; end if;
  update private.runtime_retention_runs
  set status = 'approved', approval_reason = btrim(p_approval_reason), approved_at = now()
  where id = p_run_id and status = 'previewed';
  return found;
end;
$$;

create or replace function public.apply_evidence_retention(
  p_run_id uuid,
  p_policy jsonb,
  p_as_of timestamptz
)
returns table (
  run_id uuid,
  policy_hash text,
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
  v_run private.runtime_retention_runs%rowtype;
  v_policy_hash text;
begin
  perform pg_advisory_xact_lock(180021);
  v_policy_hash := private.validate_evidence_retention_policy(p_policy);
  select * into v_run from private.runtime_retention_runs
  where id = p_run_id for update;
  if not found then
    raise exception 'retention preview not found' using errcode = 'P0002';
  end if;
  if v_run.policy_hash is distinct from v_policy_hash or v_run.as_of is distinct from p_as_of then
    raise exception 'retention preview identity mismatch' using errcode = '22023';
  end if;
  if v_run.status = 'consumed' then
    return query
    select result.run_id, v_policy_hash, result.category, result.reason,
      result.action, result.candidate_count, result.applied_count
    from private.runtime_retention_results as result
    where result.run_id = p_run_id order by result.category;
    return;
  end if;
  if v_run.status <> 'approved' then
    raise exception 'retention preview must be approved before apply' using errcode = '55000';
  end if;

  -- Consume only the exact candidate set persisted by the preview. Every DML
  -- repeats its safety predicates and marks only rows that actually RETURN.

  with mutated as (
    update public.skill_run_jobs as job set input = '{}'::jsonb
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'input'
      and candidate.entity_id = job.id and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.input <> '{}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('input', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'input'
    and candidate.entity_id = mutated.id;

  with mutated as (
    update public.skill_run_jobs as job set proposal = null
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'proposal'
      and candidate.entity_id = job.id and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.proposal is not null
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('proposal', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'proposal'
    and candidate.entity_id = mutated.id;

  with mutated as (
    update public.skill_run_jobs as job set error = '{"reason":"retained_failure"}'::jsonb
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'failure'
      and candidate.entity_id = job.id and job.status = 'failed'
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.error is not null and job.error is distinct from '{"reason":"retained_failure"}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('failure', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'failure'
    and candidate.entity_id = mutated.id;

  with mutated as (
    update public.skill_run_job_journal as journal
    set entry = '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
    from private.runtime_retention_candidates as candidate, public.skill_run_jobs as job
    where candidate.run_id = p_run_id and candidate.category = 'log'
      and candidate.entity_id = journal.job_id and candidate.subentity_key = journal.sequence
      and job.id = journal.job_id and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and journal.kind = 'log'
      and journal.entry is distinct from '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('log', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning journal.job_id, journal.sequence
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'log'
    and candidate.entity_id = mutated.job_id and candidate.subentity_key = mutated.sequence;

  with mutated as (
    delete from public.project_artifacts as artifact
    using private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'artifact'
      and candidate.entity_id = artifact.id
      and artifact.state in ('example', 'proposal', 'stale')
      and artifact.verification <> 'confirmed'
      and not exists (select 1 from public.skill_runs as run where run.id = artifact.skill_run_id and run.status in ('needs_review', 'done'))
      and not exists (select 1 from public.artifact_approval_outbox as approval where approval.skill_run_id = artifact.skill_run_id and (approval.decision = 'approve' or approval.state in ('pending', 'materializing', 'materialized', 'recording', 'done')))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('artifact', 'approved_evidence') and hold.entity_id = artifact.id and (hold.expires_at is null or hold.expires_at > now()))
    returning artifact.id
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'artifact'
    and candidate.entity_id = mutated.id;

  with mutated as (
    update public.human_decisions as decision set rationale = null
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'decision'
      and candidate.entity_id = decision.id and decision.rationale is not null
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('decision', 'approved_evidence') and hold.entity_id = decision.id and (hold.expires_at is null or hold.expires_at > now()))
    returning decision.id
  )
  update private.runtime_retention_candidates as candidate set applied = true
  from mutated where candidate.run_id = p_run_id and candidate.category = 'decision'
    and candidate.entity_id = mutated.id;

  update private.runtime_retention_results as result
  set applied_count = counted.applied_count
  from (
    select candidate.category, count(*) filter (where candidate.applied)::bigint as applied_count
    from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id group by candidate.category
  ) as counted
  where result.run_id = p_run_id and result.category = counted.category;

  insert into private.runtime_retention_audit
    (run_id, opaque_id, category, rule_reason, action, result)
  select p_run_id,
    encode(extensions.digest(convert_to(candidate.category || ':' || candidate.entity_id::text || ':' || candidate.subentity_key::text, 'UTF8'), 'sha256'), 'hex'),
    candidate.category, candidate.reason, candidate.action, 'applied'
  from private.runtime_retention_candidates as candidate
  where candidate.run_id = p_run_id and candidate.applied
  on conflict on constraint runtime_retention_audit_run_entity_category_result_key do nothing;

  update private.runtime_retention_runs
  set status = 'consumed', consumed_at = now()
  where id = p_run_id and status = 'approved';

  delete from private.runtime_retention_candidates as candidate
  where candidate.run_id = p_run_id;

  return query
  select result.run_id, v_policy_hash, result.category, result.reason,
    result.action, result.candidate_count, result.applied_count
  from private.runtime_retention_results as result
  where result.run_id = p_run_id order by result.category;
end;
$$;

revoke all on function public.preview_evidence_retention(jsonb, timestamptz)
  from public, anon, authenticated;
revoke all on function public.approve_evidence_retention_run(uuid, text, timestamptz, text)
  from public, anon, authenticated;
revoke all on function public.apply_evidence_retention(uuid, jsonb, timestamptz)
  from public, anon, authenticated;
grant execute on function public.preview_evidence_retention(jsonb, timestamptz) to service_role;
grant execute on function public.approve_evidence_retention_run(uuid, text, timestamptz, text) to service_role;
grant execute on function public.apply_evidence_retention(uuid, jsonb, timestamptz) to service_role;

comment on function public.preview_evidence_retention(jsonb, timestamptz) is
  'Persist a dry-run preview and aggregate counts for explicit operator review.';
comment on function public.apply_evidence_retention(uuid, jsonb, timestamptz) is
  'Consume one approved preview atomically; concurrent/replayed calls return persisted actual counts.';

-- Rollback harness (local only; run after restoring payload backup):
--   drop function if exists public.apply_evidence_retention(uuid, jsonb, timestamptz);
--   drop function if exists public.approve_evidence_retention_run(uuid, text, timestamptz, text);
--   drop function if exists public.preview_evidence_retention(jsonb, timestamptz);
--   drop function if exists private.collect_evidence_retention_candidates(uuid, jsonb, timestamptz);
--   drop function if exists private.validate_evidence_retention_policy(jsonb);
--   drop table if exists private.runtime_retention_results;
--   alter table private.runtime_retention_candidates drop column if exists applied;
--   alter table private.runtime_retention_candidates drop column if exists subentity_key;
--   alter table public.skill_run_jobs drop column if exists retry_eligible_until;
