-- QG hardening for the append-efficient skill-run journal (STORY-18.W1.3).
--
-- Guarantees added here:
--   * every append is fenced by live owner + expected attempt + unexpired lease;
--   * a cutover watermark identifies the original backfill boundary;
--   * legacy writers are captured into the journal during rolling rollout;
--   * bounded entries are retained for the lifetime of the parent job;
--   * downgrade projects all journal writes back into the legacy arrays first.

alter table public.skill_run_jobs
  add column if not exists journal_cutover_sequence bigint not null default 0
  check (journal_cutover_sequence >= 0 and journal_cutover_sequence <= journal_sequence);

-- Close the rollout window between the v1 backfill and this capture trigger.
-- Any legacy array write committed in that interval is added exactly once by a
-- multiset delta before the cutover watermark advances.
with legacy_delta as (
  select
    job.id as job_id,
    job.attempt,
    'log'::text as kind,
    candidate.entry,
    0 as kind_order,
    candidate.ordinality,
    job.journal_sequence as base_sequence
  from public.skill_run_jobs as job
  cross join lateral jsonb_array_elements(coalesce(job.logs, '[]'::jsonb))
    with ordinality as candidate(entry, ordinality)
  where (
    select count(*)
    from jsonb_array_elements(coalesce(job.logs, '[]'::jsonb))
      with ordinality as prefix(entry, ordinality)
    where prefix.entry = candidate.entry
      and prefix.ordinality <= candidate.ordinality
  ) > (
    select count(*)
    from public.skill_run_job_journal as journal
    where journal.job_id = job.id
      and journal.kind = 'log'
      and journal.entry = candidate.entry
  )
  union all
  select
    job.id,
    job.attempt,
    'step'::text,
    candidate.entry,
    1,
    candidate.ordinality,
    job.journal_sequence
  from public.skill_run_jobs as job
  cross join lateral jsonb_array_elements(coalesce(job.steps, '[]'::jsonb))
    with ordinality as candidate(entry, ordinality)
  where not exists (
    select 1
    from public.skill_run_job_journal as journal
    where journal.job_id = job.id
      and journal.attempt = job.attempt
      and journal.kind = 'step'
      and journal.entry = candidate.entry
  )
), numbered as (
  select
    job_id,
    base_sequence + row_number() over (
      partition by job_id order by kind_order, ordinality
    ) as sequence,
    attempt,
    kind,
    entry
  from legacy_delta
)
insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry)
select job_id, sequence, attempt, kind, entry
from numbered
on conflict (job_id, sequence) do nothing;

update public.skill_run_jobs as job
set journal_sequence = journal.max_sequence
from (
  select job_id, max(sequence) as max_sequence
  from public.skill_run_job_journal
  group by job_id
) as journal
where job.id = journal.job_id
  and job.journal_sequence < journal.max_sequence;

update public.skill_run_jobs
set journal_cutover_sequence = journal_sequence
where journal_cutover_sequence < journal_sequence;

comment on column public.skill_run_jobs.journal_cutover_sequence is
  'Last sequence produced by the one-time legacy backfill; later entries are live/captured writes.';

alter table public.skill_run_job_journal
  drop constraint if exists skill_run_job_journal_entry_size_check;
alter table public.skill_run_job_journal
  add constraint skill_run_job_journal_entry_size_check
  check (pg_column_size(entry) <= 262144) not valid;

comment on table public.skill_run_job_journal is
  'Complete ordered journal retained until its parent skill_run_jobs row is deleted; entries are never truncated in place.';

-- Trigger functions are implementation details. They must not remain executable
-- through PostgREST roles even though the private schema is not exposed.
revoke all on function private.append_skill_run_retry_journal()
  from public, anon, authenticated;

create or replace function private.capture_skill_run_legacy_journal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_entry jsonb;
begin
  if current_setting('app.skill_run_journal_projection', true) = 'on' then
    return new;
  end if;

  -- Capture every occurrence added by a legacy read-modify-write logger. A
  -- multiset comparison preserves legitimate duplicate log lines.
  if new.logs is distinct from old.logs then
    for v_entry in
      select candidate.entry
      from jsonb_array_elements(coalesce(new.logs, '[]'::jsonb))
        with ordinality as candidate(entry, ordinality)
      where (
        select count(*)
        from jsonb_array_elements(coalesce(new.logs, '[]'::jsonb))
          with ordinality as prefix(entry, ordinality)
        where prefix.entry = candidate.entry
          and prefix.ordinality <= candidate.ordinality
      ) > (
        select count(*)
        from jsonb_array_elements(coalesce(old.logs, '[]'::jsonb)) as prior(entry)
        where prior.entry = candidate.entry
      )
      order by candidate.ordinality
    loop
      if jsonb_typeof(v_entry) <> 'object' or pg_column_size(v_entry) > 262144 then
        raise exception 'legacy skill-run log exceeds the journal payload contract' using errcode = '22023';
      end if;
      new.journal_sequence := new.journal_sequence + 1;
      insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry)
      values (new.id, new.journal_sequence, new.attempt, 'log', v_entry);
    end loop;
  end if;

  -- A legacy step write is an upsert by step id. Capture every new/changed
  -- state in NEW order; the projection later selects the last state per id.
  if new.steps is distinct from old.steps then
    for v_entry in
      select candidate.entry
      from jsonb_array_elements(coalesce(new.steps, '[]'::jsonb))
        with ordinality as candidate(entry, ordinality)
      where not exists (
        select 1
        from jsonb_array_elements(coalesce(old.steps, '[]'::jsonb)) as prior(entry)
        where prior.entry ->> 'id' = candidate.entry ->> 'id'
          and prior.entry = candidate.entry
      )
      order by candidate.ordinality
    loop
      if jsonb_typeof(v_entry) <> 'object'
         or nullif(v_entry ->> 'id', '') is null
         or pg_column_size(v_entry) > 262144 then
        raise exception 'legacy skill-run step violates the journal payload contract' using errcode = '22023';
      end if;
      new.journal_sequence := new.journal_sequence + 1;
      insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry)
      values (new.id, new.journal_sequence, new.attempt, 'step', v_entry);
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function private.capture_skill_run_legacy_journal()
  from public, anon, authenticated;

drop trigger if exists skill_run_jobs_capture_legacy_journal on public.skill_run_jobs;
create trigger skill_run_jobs_capture_legacy_journal
before update of steps, logs on public.skill_run_jobs
for each row execute function private.capture_skill_run_legacy_journal();

-- Replace the unfenced v1 RPC. A rejected fence returns NULL and writes nothing;
-- invalid payload shape/size remains an explicit input error.
drop function if exists public.append_skill_run_job_journal(uuid, text, jsonb);

create or replace function public.append_skill_run_job_journal(
  p_job_id uuid,
  p_owner text,
  p_expected_attempt integer,
  p_kind text,
  p_entry jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sequence bigint;
  v_attempt integer;
begin
  if p_kind not in ('step', 'log') then
    raise exception 'invalid skill-run journal kind: %', p_kind using errcode = '22023';
  end if;
  if p_entry is null
     or jsonb_typeof(p_entry) <> 'object'
     or pg_column_size(p_entry) > 262144 then
    raise exception 'skill-run journal entry violates the 256 KiB object contract' using errcode = '22023';
  end if;
  if p_owner is null or btrim(p_owner) = '' or p_expected_attempt <= 0 then
    raise exception 'skill-run journal owner and expected attempt are required' using errcode = '22023';
  end if;

  -- Single guarded UPDATE both validates and locks the live parent. A stale
  -- callback cannot append after cancel, reclaim, retry or lease expiry.
  update public.skill_run_jobs
     set journal_sequence = journal_sequence + 1,
         updated_at = now()
   where id = p_job_id
     and status = 'running'
     and lease_owner = p_owner
     and attempt = p_expected_attempt
     and lease_expires_at > now()
   returning journal_sequence, attempt into v_sequence, v_attempt;

  if not found then
    return null;
  end if;

  insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry)
  values (p_job_id, v_sequence, v_attempt, p_kind, p_entry);

  return v_sequence;
end;
$$;

revoke all on function public.append_skill_run_job_journal(uuid, text, integer, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.append_skill_run_job_journal(uuid, text, integer, text, jsonb)
  to service_role;

-- Lossless downgrade helper. Run this inside the rollback transaction before
-- dropping journal objects. The trigger bypass is transaction-local and avoids
-- recapturing the projection as new journal entries.
create or replace function private.project_skill_run_journal_to_legacy()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_projected integer;
begin
  perform set_config('app.skill_run_journal_projection', 'on', true);

  update public.skill_run_jobs as job
  set logs = coalesce((
        select jsonb_agg(entry order by sequence)
        from public.skill_run_job_journal
        where job_id = job.id and kind = 'log'
      ), '[]'::jsonb),
      steps = coalesce((
        select jsonb_agg(latest.entry order by latest.sequence)
        from (
          select distinct on (entry ->> 'id') entry, sequence
          from public.skill_run_job_journal
          where job_id = job.id
            and kind = 'step'
            and attempt = job.attempt
          order by entry ->> 'id', sequence desc
        ) as latest
      ), '[]'::jsonb)
  where job.journal_sequence > 0;

  get diagnostics v_projected = row_count;
  perform set_config('app.skill_run_journal_projection', 'off', true);
  return v_projected;
end;
$$;

revoke all on function private.project_skill_run_journal_to_legacy()
  from public, anon, authenticated;

-- Lossless rollback for both journal migrations:
--   begin;
--   select private.project_skill_run_journal_to_legacy();
--   drop trigger if exists skill_run_jobs_capture_legacy_journal on public.skill_run_jobs;
--   drop trigger if exists skill_run_jobs_append_retry_journal on public.skill_run_jobs;
--   drop function if exists private.capture_skill_run_legacy_journal();
--   drop function if exists private.append_skill_run_retry_journal();
--   drop function if exists private.project_skill_run_journal_to_legacy();
--   drop function if exists public.append_skill_run_job_journal(uuid, text, integer, text, jsonb);
--   drop table if exists public.skill_run_job_journal;
--   alter table public.skill_run_jobs drop column if exists journal_cutover_sequence;
--   alter table public.skill_run_jobs drop column if exists journal_sequence;
--   commit;
