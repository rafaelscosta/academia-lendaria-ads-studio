begin;

select plan(14);

select has_column('public', 'skill_run_jobs', 'retry_eligible_until', 'retry eligibility is explicit and database-authoritative');
select has_function('public', 'preview_evidence_retention', array['jsonb', 'timestamp with time zone'], 'preview RPC exists');
select has_function('public', 'approve_evidence_retention_run', array['uuid', 'text', 'timestamp with time zone', 'text'], 'approval RPC exists');
select has_function('public', 'apply_evidence_retention', array['uuid', 'jsonb', 'timestamp with time zone'], 'apply RPC exists');

select results_eq(
  $$select count(*)::bigint from information_schema.role_usage_grants
    where object_schema = 'private' and object_type = 'SCHEMA'
      and grantee = 'service_role' and privilege_type = 'USAGE'$$,
  array[1::bigint],
  'service role has explicit private schema usage'
);
select results_eq(
  $$select count(*)::bigint from information_schema.role_usage_grants
    where object_schema = 'private' and object_type = 'SCHEMA'
      and grantee in ('anon', 'authenticated') and privilege_type = 'USAGE'$$,
  array[0::bigint],
  'client roles have no private schema usage through retention'
);

set local role service_role;
select lives_ok(
  $$select count(*) from private.runtime_retention_runs$$,
  'SET ROLE service_role can reach only the granted private retention surface'
);
reset role;

select throws_ok(
  $$select * from public.apply_evidence_retention(
    '90000000-0000-0000-0000-000000000099', '{}'::jsonb, '2026-08-01'
  )$$,
  'P0002', null, 'apply without a persisted approved preview fails closed'
);

select results_eq(
  $$select count(*)::bigint from pg_proc
    where oid = 'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)'::regprocedure
      and prosecdef$$,
  array[0::bigint],
  'apply remains SECURITY INVOKER'
);
select results_eq(
  $$select count(*)::bigint from pg_proc
    where oid in (
      'public.preview_evidence_retention(jsonb,timestamp with time zone)'::regprocedure,
      'public.approve_evidence_retention_run(uuid,text,timestamp with time zone,text)'::regprocedure,
      'public.apply_evidence_retention(uuid,jsonb,timestamp with time zone)'::regprocedure
    ) and proconfig @> array['search_path=']$$,
  array[3::bigint],
  'all retention RPCs pin an empty search_path'
);

select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee in ('anon', 'authenticated')$$,
  array[0::bigint],
  'client roles have no retention RPC authority'
);
select results_eq(
  $$select count(*)::bigint from information_schema.routine_privileges
    where routine_schema = 'public'
      and routine_name in ('preview_evidence_retention', 'approve_evidence_retention_run', 'apply_evidence_retention')
      and grantee = 'service_role' and privilege_type = 'EXECUTE'$$,
  array[3::bigint],
  'service role has exactly the three retention RPC grants'
);

select has_table('private', 'runtime_retention_results', 'preview/apply aggregates are persisted for idempotent replay');
select col_is_pk('private', 'runtime_retention_candidates', array['run_id', 'category', 'entity_id', 'subentity_key'], 'log candidates are granular by sequence');

select * from finish();
rollback;
