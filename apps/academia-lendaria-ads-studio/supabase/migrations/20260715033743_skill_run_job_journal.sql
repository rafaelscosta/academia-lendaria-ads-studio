-- Append-efficient skill-run journal (STORY-18.W1.3).
--
-- `steps` and `logs` on skill_run_jobs are retained as a reversible legacy
-- snapshot. Existing entries are backfilled into this append-only table; new
-- writes allocate a monotonic per-job sequence by atomically incrementing the
-- parent's small counter. Claim/cancel/complete/fail CAS predicates stay on the
-- parent row and are intentionally unchanged.

alter table public.skill_run_jobs
  add column if not exists journal_sequence bigint not null default 0
  check (journal_sequence >= 0);

create table if not exists public.skill_run_job_journal (
  job_id uuid not null references public.skill_run_jobs(id) on delete cascade,
  sequence bigint not null check (sequence > 0),
  attempt integer not null check (attempt > 0),
  kind text not null check (kind in ('step', 'log')),
  entry jsonb not null check (jsonb_typeof(entry) = 'object'),
  created_at timestamptz not null default now(),
  primary key (job_id, sequence)
);

create index if not exists skill_run_job_journal_attempt_idx
  on public.skill_run_job_journal (job_id, attempt, sequence);

alter table public.skill_run_job_journal enable row level security;

-- Backend-only journal: no browser role receives table or RPC access. The
-- service-role server client remains the sole writer/reader.
revoke all on table public.skill_run_job_journal from public, anon, authenticated;
grant select, insert on table public.skill_run_job_journal to service_role;

-- Preserve jobs created before this migration, including running jobs. Arrays
-- remain untouched for a lossless rollback; projection switches to the journal
-- whenever journal_sequence > 0.
with legacy_entries as (
  select
    job.id as job_id,
    job.attempt,
    'step'::text as kind,
    item.entry,
    job.created_at,
    0 as kind_order,
    item.ordinality
  from public.skill_run_jobs as job
  cross join lateral jsonb_array_elements(coalesce(job.steps, '[]'::jsonb))
    with ordinality as item(entry, ordinality)
  union all
  select
    job.id,
    job.attempt,
    'log'::text,
    item.entry,
    job.created_at,
    1,
    item.ordinality
  from public.skill_run_jobs as job
  cross join lateral jsonb_array_elements(coalesce(job.logs, '[]'::jsonb))
    with ordinality as item(entry, ordinality)
), numbered as (
  select
    job_id,
    row_number() over (partition by job_id order by kind_order, ordinality) as sequence,
    attempt,
    kind,
    entry,
    created_at
  from legacy_entries
)
insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry, created_at)
select job_id, sequence, attempt, kind, entry, created_at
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

create or replace function public.append_skill_run_job_journal(
  p_job_id uuid,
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
  if p_entry is null or jsonb_typeof(p_entry) <> 'object' then
    raise exception 'skill-run journal entry must be a JSON object' using errcode = '22023';
  end if;

  -- The parent UPDATE takes a row lock. Concurrent appends serialize only on a
  -- constant-size counter and therefore receive unique, gap-free sequences.
  update public.skill_run_jobs
     set journal_sequence = journal_sequence + 1,
         updated_at = now()
   where id = p_job_id
   returning journal_sequence, attempt into v_sequence, v_attempt;

  if not found then
    raise exception 'skill-run job not found: %', p_job_id using errcode = 'P0002';
  end if;

  insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry)
  values (p_job_id, v_sequence, v_attempt, p_kind, p_entry);

  return v_sequence;
end;
$$;

revoke all on function public.append_skill_run_job_journal(uuid, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.append_skill_run_job_journal(uuid, text, jsonb)
  to service_role;

-- Retry audit is part of the same terminal->queued CAS transaction. The BEFORE
-- trigger advances the same sequence counter and appends a synthetic log without
-- requiring a second network round-trip that could fail after the CAS committed.
create or replace function private.append_skill_run_retry_journal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status in ('succeeded', 'failed', 'cancelled')
     and new.status = 'queued'
     and new.attempt = old.attempt + 1 then
    new.journal_sequence := old.journal_sequence + 1;
    insert into public.skill_run_job_journal (job_id, sequence, attempt, kind, entry, created_at)
    values (
      new.id,
      new.journal_sequence,
      new.attempt,
      'log',
      jsonb_build_object(
        'level', 'info',
        'message', format('retry: nova tentativa #%s', new.attempt),
        'timestamp', coalesce(new.updated_at, now())
      ),
      coalesce(new.updated_at, now())
    );
  end if;
  return new;
end;
$$;

drop trigger if exists skill_run_jobs_append_retry_journal on public.skill_run_jobs;
create trigger skill_run_jobs_append_retry_journal
before update of status, attempt on public.skill_run_jobs
for each row execute function private.append_skill_run_retry_journal();

-- Reversible rollback (legacy arrays were deliberately preserved):
--   drop trigger if exists skill_run_jobs_append_retry_journal on public.skill_run_jobs;
--   drop function if exists private.append_skill_run_retry_journal();
--   drop function if exists public.append_skill_run_job_journal(uuid, text, jsonb);
--   drop table if exists public.skill_run_job_journal;
--   alter table public.skill_run_jobs drop column if exists journal_sequence;
