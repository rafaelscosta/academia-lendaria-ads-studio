-- Database-authoritative terminal CAS for durable skill runs (STORY-18.W1.3).
--
-- The application clock is deliberately absent from the fence. PostgreSQL
-- decides ownership and lease validity in the same UPDATE that persists the
-- terminal state, eliminating both clock skew and read/update TOCTOU windows.

create or replace function public.finalize_skill_run_job(
  p_job_id uuid,
  p_owner text,
  p_expected_attempt integer,
  p_expected_journal_sequence bigint,
  p_terminal_status text,
  p_proposal jsonb,
  p_skill_hash text,
  p_model text,
  p_error jsonb
)
returns setof public.skill_run_jobs
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := now();
begin
  if p_owner is null
     or btrim(p_owner) = ''
     or p_expected_attempt <= 0
     or p_expected_journal_sequence < 0 then
    raise exception 'skill-run terminal owner, attempt and journal watermark are required'
      using errcode = '22023';
  end if;

  if p_terminal_status = 'succeeded' then
    if p_proposal is null
       or jsonb_typeof(p_proposal) <> 'object'
       or nullif(btrim(p_skill_hash), '') is null
       or nullif(btrim(p_model), '') is null
       or p_error is not null then
      raise exception 'successful skill-run terminal payload is invalid'
        using errcode = '22023';
    end if;
  elsif p_terminal_status = 'failed' then
    if p_error is null
       or jsonb_typeof(p_error) <> 'object'
       or nullif(btrim(p_error ->> 'reason'), '') is null
       or p_proposal is not null
       or p_skill_hash is not null
       or p_model is not null then
      raise exception 'failed skill-run terminal payload is invalid'
        using errcode = '22023';
    end if;
  else
    raise exception 'invalid skill-run terminal status: %', p_terminal_status
      using errcode = '22023';
  end if;

  -- This is the sole terminal write. The row-level fence and mutation share the
  -- database transaction timestamp, so an expired/reclaimed attempt matches zero
  -- rows even if the application clock is behind.
  return query
  update public.skill_run_jobs as job
     set status = p_terminal_status,
         attempts = coalesce((
           select jsonb_agg(
             case
               when attempt.entry ->> 'status' = 'running'
                 and (attempt.entry ->> 'attempt')::integer = p_expected_attempt
               then case p_terminal_status
                 when 'succeeded' then
                   (attempt.entry - 'reason') || jsonb_build_object(
                     'status', 'succeeded',
                     'endedAt', v_now
                   )
                 else
                   attempt.entry || jsonb_build_object(
                     'status', 'failed',
                     'reason', p_error ->> 'reason',
                     'endedAt', v_now
                   )
               end
               else attempt.entry
             end
             order by attempt.ordinality
           )
           from jsonb_array_elements(coalesce(job.attempts, '[]'::jsonb))
             with ordinality as attempt(entry, ordinality)
         ), '[]'::jsonb),
         skill_hash = case
           when p_terminal_status = 'succeeded' then p_skill_hash
           else job.skill_hash
         end,
         proposal = case
           when p_terminal_status = 'succeeded' then p_proposal
           else job.proposal
         end,
         model = case
           when p_terminal_status = 'succeeded' then p_model
           else job.model
         end,
         error = case
           when p_terminal_status = 'succeeded' then null
           else p_error
         end,
         lease_owner = null,
         lease_expires_at = null,
         updated_at = v_now
   where job.id = p_job_id
     and job.status = 'running'
     and job.lease_owner = p_owner
     and job.attempt = p_expected_attempt
     and job.journal_sequence = p_expected_journal_sequence
     and job.lease_expires_at > now()
  returning job.*;
end;
$$;

revoke all on function public.finalize_skill_run_job(
  uuid, text, integer, bigint, text, jsonb, text, text, jsonb
) from public, anon, authenticated;

grant execute on function public.finalize_skill_run_job(
  uuid, text, integer, bigint, text, jsonb, text, text, jsonb
) to service_role;

-- Reversible rollback:
--   drop function if exists public.finalize_skill_run_job(
--     uuid, text, integer, bigint, text, jsonb, text, text, jsonb
--   );
