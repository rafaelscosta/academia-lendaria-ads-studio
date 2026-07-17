-- QG2 hardening for evidence retention (STORY-18.W2.1).
--
-- Concurrency model:
--   * no global advisory lock;
--   * destructive apply locks target rows in deterministic category/id order;
--   * protection-only inserts lock the same target row before becoming visible;
--   * every mutation runs as a second statement after the row lock and repeats
--     lifecycle, review, hold, approval and temporal predicates.

grant update on table private.runtime_retention_runs to service_role;
grant update on table private.runtime_retention_candidates to service_role;

-- Remove the QG1 global serialization family before installing entity locks.
drop trigger if exists runtime_retention_holds_serialize on private.runtime_retention_holds;
drop trigger if exists skill_runs_retention_serialize on public.skill_runs;
drop trigger if exists project_artifacts_retention_serialize on public.project_artifacts;
drop trigger if exists artifact_approval_outbox_retention_serialize on public.artifact_approval_outbox;
drop function if exists private.serialize_retention_protection_change();

create or replace function private.set_skill_run_retry_eligibility()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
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

-- Holds acquire the same target row used by apply. A hold that wins the row
-- lock is visible to apply's subsequent conditional DML; a hold that loses is
-- ordered after the already-authorized mutation.
create or replace function private.lock_retention_hold_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text := case when tg_op = 'DELETE' then old.category else new.category end;
  v_entity_id uuid := case when tg_op = 'DELETE' then old.entity_id else new.entity_id end;
begin
  if v_category in ('input', 'log', 'proposal', 'failure', 'approved_evidence') then
    perform job.id from public.skill_run_jobs as job
    where job.id = v_entity_id for update;
  end if;
  if v_category in ('artifact', 'approved_evidence') then
    perform artifact.id from public.project_artifacts as artifact
    where artifact.id = v_entity_id for update;
  end if;
  if v_category in ('decision', 'approved_evidence') then
    perform decision.id from public.human_decisions as decision
    where decision.id = v_entity_id for update;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace function private.lock_retention_skill_run_targets()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_job_id uuid;
  v_new_job_id uuid;
  v_old_run_id uuid;
  v_new_run_id uuid;
begin
  if tg_op <> 'INSERT' then
    v_old_job_id := nullif(old.input_snapshot ->> 'jobId', '')::uuid;
    v_old_run_id := old.id;
  end if;
  if tg_op <> 'DELETE' then
    v_new_job_id := nullif(new.input_snapshot ->> 'jobId', '')::uuid;
    v_new_run_id := new.id;
  end if;

  perform job.id
  from public.skill_run_jobs as job
  where job.id in (v_old_job_id, v_new_job_id)
  order by job.id
  for update;

  perform artifact.id
  from public.project_artifacts as artifact
  where artifact.skill_run_id in (v_old_run_id, v_new_run_id)
  order by artifact.id
  for update;

  return case when tg_op = 'DELETE' then old else new end;
exception when invalid_text_representation then
  raise exception 'skill run jobId must be a UUID' using errcode = '22023';
end;
$$;

create or replace function private.lock_retention_approval_targets()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_run_id uuid;
  v_new_run_id uuid;
begin
  if tg_op <> 'INSERT' then v_old_run_id := old.skill_run_id; end if;
  if tg_op <> 'DELETE' then v_new_run_id := new.skill_run_id; end if;
  perform artifact.id
  from public.project_artifacts as artifact
  where artifact.skill_run_id in (v_old_run_id, v_new_run_id)
  order by artifact.id
  for update;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function private.lock_retention_hold_target()
  from public, anon, authenticated;
revoke all on function private.lock_retention_skill_run_targets()
  from public, anon, authenticated;
revoke all on function private.lock_retention_approval_targets()
  from public, anon, authenticated;

drop trigger if exists runtime_retention_holds_lock_target on private.runtime_retention_holds;
create trigger runtime_retention_holds_lock_target
before insert or update or delete on private.runtime_retention_holds
for each row execute function private.lock_retention_hold_target();

drop trigger if exists skill_runs_lock_retention_targets on public.skill_runs;
create trigger skill_runs_lock_retention_targets
before insert or update or delete on public.skill_runs
for each row execute function private.lock_retention_skill_run_targets();

drop trigger if exists artifact_approval_lock_retention_targets on public.artifact_approval_outbox;
create trigger artifact_approval_lock_retention_targets
before insert or update or delete on public.artifact_approval_outbox
for each row execute function private.lock_retention_approval_targets();

-- Retry eligibility is decided and consumed by PostgreSQL in one UPDATE. No
-- application timestamp participates in this state transition.
create or replace function public.retry_skill_run_job(p_job_id uuid)
returns setof public.skill_run_jobs
language sql
security invoker
set search_path = ''
as $$
  update public.skill_run_jobs as job
  set status = 'queued',
      attempt = job.attempt + 1,
      proposal = null,
      error = null,
      lease_owner = null,
      lease_expires_at = null,
      steps = '[]'::jsonb,
      updated_at = now()
  where job.id = p_job_id
    and job.status in ('succeeded', 'failed', 'cancelled')
    and job.retry_eligible_until is not null
    and job.retry_eligible_until > now()
  returning job.*;
$$;

revoke all on function public.retry_skill_run_job(uuid)
  from public, anon, authenticated;
grant execute on function public.retry_skill_run_job(uuid) to service_role;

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
  v_candidate record;
  v_locked_id uuid;
  v_mutated_id uuid;
  v_mutated_sequence bigint;
begin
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

  -- Job-backed categories first. IDs are deterministic and row locks remain
  -- held through commit, matching the lock order used by protection triggers.
  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'input'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select job.id into v_locked_id from public.skill_run_jobs as job
    where job.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    v_mutated_id := null;
    update public.skill_run_jobs as job set input = '{}'::jsonb
    where job.id = v_candidate.entity_id
      and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,input,retentionDays}')::integer)
      and job.input <> '{}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('input', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id into v_mutated_id;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'input'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_candidate.subentity_key;
    end if;
  end loop;

  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'proposal'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select job.id into v_locked_id from public.skill_run_jobs as job
    where job.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    v_mutated_id := null;
    update public.skill_run_jobs as job set proposal = null
    where job.id = v_candidate.entity_id
      and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,proposal,retentionDays}')::integer)
      and job.proposal is not null
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('proposal', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id into v_mutated_id;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'proposal'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_candidate.subentity_key;
    end if;
  end loop;

  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'failure'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select job.id into v_locked_id from public.skill_run_jobs as job
    where job.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    v_mutated_id := null;
    update public.skill_run_jobs as job set error = '{"reason":"retained_failure"}'::jsonb
    where job.id = v_candidate.entity_id
      and job.status = 'failed'
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and job.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,failure,retentionDays}')::integer)
      and job.error is not null and job.error is distinct from '{"reason":"retained_failure"}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('failure', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning job.id into v_mutated_id;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'failure'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_candidate.subentity_key;
    end if;
  end loop;

  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'log'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select job.id into v_locked_id from public.skill_run_jobs as job
    where job.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    perform journal.sequence from public.skill_run_job_journal as journal
    where journal.job_id = v_candidate.entity_id
      and journal.sequence = v_candidate.subentity_key
    for update;
    v_mutated_id := null;
    v_mutated_sequence := null;
    update public.skill_run_job_journal as journal
    set entry = '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
    from public.skill_run_jobs as job
    where journal.job_id = v_candidate.entity_id
      and journal.sequence = v_candidate.subentity_key
      and job.id = journal.job_id
      and job.status in ('failed', 'cancelled')
      and job.retry_eligible_until <= now()
      and (job.lease_owner is null or job.lease_expires_at is null or job.lease_expires_at <= now())
      and journal.kind = 'log'
      and journal.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,log,retentionDays}')::integer)
      and journal.entry is distinct from '{"level":"info","message":"retained_log","timestamp":"1970-01-01T00:00:00.000Z"}'::jsonb
      and not exists (select 1 from public.skill_runs as run where run.input_snapshot ->> 'jobId' = job.id::text and run.status in ('needs_review', 'done'))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('log', 'approved_evidence') and hold.entity_id = job.id and (hold.expires_at is null or hold.expires_at > now()))
    returning journal.job_id, journal.sequence into v_mutated_id, v_mutated_sequence;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'log'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_mutated_sequence;
    end if;
  end loop;

  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'artifact'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select artifact.id into v_locked_id from public.project_artifacts as artifact
    where artifact.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    v_mutated_id := null;
    delete from public.project_artifacts as artifact
    where artifact.id = v_candidate.entity_id
      and artifact.state in ('example', 'proposal', 'stale')
      and artifact.verification <> 'confirmed'
      and artifact.created_at < p_as_of - make_interval(days => (p_policy #>> '{categories,artifact,retentionDays}')::integer)
      and not exists (select 1 from public.skill_runs as run where run.id = artifact.skill_run_id and run.status in ('needs_review', 'done'))
      and not exists (select 1 from public.artifact_approval_outbox as approval where approval.skill_run_id = artifact.skill_run_id and (approval.decision = 'approve' or approval.state in ('pending', 'materializing', 'materialized', 'recording', 'done')))
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('artifact', 'approved_evidence') and hold.entity_id = artifact.id and (hold.expires_at is null or hold.expires_at > now()))
    returning artifact.id into v_mutated_id;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'artifact'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_candidate.subentity_key;
    end if;
  end loop;

  for v_candidate in
    select candidate.* from private.runtime_retention_candidates as candidate
    where candidate.run_id = p_run_id and candidate.category = 'decision'
    order by candidate.entity_id, candidate.subentity_key
  loop
    v_locked_id := null;
    select decision.id into v_locked_id from public.human_decisions as decision
    where decision.id = v_candidate.entity_id for update;
    if v_locked_id is null then continue; end if;
    v_mutated_id := null;
    update public.human_decisions as decision set rationale = null
    where decision.id = v_candidate.entity_id
      and decision.rationale is not null
      and decision.decided_at < p_as_of - make_interval(days => (p_policy #>> '{categories,decision,retentionDays}')::integer)
      and not exists (select 1 from private.runtime_retention_holds as hold where hold.category in ('decision', 'approved_evidence') and hold.entity_id = decision.id and (hold.expires_at is null or hold.expires_at > now()))
    returning decision.id into v_mutated_id;
    if v_mutated_id is not null then
      update private.runtime_retention_candidates as candidate set applied = true
      where candidate.run_id = p_run_id and candidate.category = 'decision'
        and candidate.entity_id = v_mutated_id and candidate.subentity_key = v_candidate.subentity_key;
    end if;
  end loop;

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

revoke all on function public.apply_evidence_retention(uuid, jsonb, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_evidence_retention(uuid, jsonb, timestamptz)
  to service_role;

comment on function public.retry_skill_run_job(uuid) is
  'Database-clock terminal-to-queued CAS; returns no row after retry eligibility expires.';
comment on function public.apply_evidence_retention(uuid, jsonb, timestamptz) is
  'Consumes an approved preview using deterministic entity locks and complete final predicate revalidation.';
