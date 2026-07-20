-- pgTAP — STORY-23.W3.3 source folder binding columns + format check.

begin;

create extension if not exists pgtap with schema extensions;
select plan(5);

select has_column(
  'public',
  'marketing_projects',
  'source_folder_slug',
  'marketing_projects.source_folder_slug exists'
);

select has_column(
  'public',
  'marketing_projects',
  'source_folder_bound_at',
  'marketing_projects.source_folder_bound_at exists'
);

select col_type_is(
  'public',
  'marketing_projects',
  'source_folder_slug',
  'text',
  'source_folder_slug is text'
);

select col_type_is(
  'public',
  'marketing_projects',
  'source_folder_bound_at',
  'timestamp with time zone',
  'source_folder_bound_at is timestamptz'
);

select ok(
  exists (
    select 1
    from pg_constraint
    where conname = 'marketing_projects_source_folder_slug_format'
      and conrelid = 'public.marketing_projects'::regclass
  ),
  'format check constraint present for source_folder_slug'
);

select * from finish();
rollback;
