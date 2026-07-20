-- Rollback STORY-23.W3.3 — remove vínculo pasta↔projeto.
-- Local: aplicar e, se necessário, `supabase db reset --local` para restaurar forward.

begin;

alter table public.marketing_projects
  drop constraint if exists marketing_projects_source_folder_slug_format;

alter table public.marketing_projects
  drop column if exists source_folder_bound_at;

alter table public.marketing_projects
  drop column if exists source_folder_slug;

commit;
