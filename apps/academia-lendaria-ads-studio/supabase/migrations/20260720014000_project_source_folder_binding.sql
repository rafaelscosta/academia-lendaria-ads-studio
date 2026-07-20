-- STORY-23.W3.3 — vínculo pasta↔projeto para re-scan sob demanda (audit 1.5 / 1.8).
-- source_folder_slug: pasta sob projectsRoot (pode diferir do slug do projeto no banco).
-- source_folder_bound_at: quando o vínculo foi gravado (confirm/bind).

alter table public.marketing_projects
  add column if not exists source_folder_slug text;

alter table public.marketing_projects
  add column if not exists source_folder_bound_at timestamptz;

comment on column public.marketing_projects.source_folder_slug is
  'Slug da pasta em projectsRoot vinculada ao projeto para rescan on-demand (STORY-23.W3.3).';

comment on column public.marketing_projects.source_folder_bound_at is
  'Timestamp ISO do último bind pasta↔projeto (STORY-23.W3.3).';

-- Segmento de pasta real sob projectsRoot: sem path separators / traversal.
-- (Nomes de diretório não são necessariamente kebab-case de slug de projeto.)
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'marketing_projects_source_folder_slug_format'
      and conrelid = 'public.marketing_projects'::regclass
  ) then
    alter table public.marketing_projects
      add constraint marketing_projects_source_folder_slug_format
      check (
        source_folder_slug is null
        or (
          length(btrim(source_folder_slug)) > 0
          and source_folder_slug !~ '[/\\]'
          and source_folder_slug not in ('.', '..')
          and position('..' in source_folder_slug) = 0
        )
      );
  end if;
end;
$$;
