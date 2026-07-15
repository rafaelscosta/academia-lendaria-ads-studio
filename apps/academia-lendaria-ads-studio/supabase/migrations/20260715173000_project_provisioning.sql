-- Story 17.W4.1: commit marker distribuído entre Supabase e filesystem local.
-- O slug é global porque a raiz física canônica é `projetos/{slug}`, sem eixo
-- de workspace. Duplicatas preexistentes fazem a migration falhar fechado.
create unique index if not exists marketing_projects_global_slug_key
  on public.marketing_projects(slug);

create table if not exists public.project_provisioning_requests (
  idempotency_key uuid primary key,
  actor_user_id uuid not null references auth.users(id),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null unique references public.marketing_projects(id) on delete cascade,
  brief_id uuid not null unique references public.project_brief_revisions(id) on delete cascade,
  request_hash text not null check (request_hash ~ '^[0-9a-f]{64}$'),
  status text not null check (status in ('prepared', 'completed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.project_provisioning_requests enable row level security;
revoke all on table public.project_provisioning_requests from public, anon, authenticated;
grant select, insert, update on table public.project_provisioning_requests to service_role;

create or replace function private.project_provisioning_payload(
  p_idempotency_key uuid,
  p_replayed boolean
)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
  select jsonb_build_object(
    'replayed', p_replayed,
    'project', jsonb_build_object(
      'id', project.id,
      'workspaceId', project.workspace_id,
      'slug', project.slug,
      'name', project.name,
      'status', project.status,
      'activeBriefRevisionId', project.active_brief_revision_id,
      'createdAt', project.created_at,
      'updatedAt', project.updated_at
    ),
    'brief', jsonb_build_object(
      'id', brief.id,
      'workspaceId', brief.workspace_id,
      'projectId', brief.project_id,
      'revision', brief.revision,
      'schemaVersion', brief.schema_version,
      'status', brief.status,
      'data', brief.data,
      'fieldSources', brief.field_sources,
      'createdAt', brief.created_at,
      'updatedAt', brief.updated_at
    )
  )
  from public.project_provisioning_requests request
  join public.marketing_projects project on project.id = request.project_id
  join public.project_brief_revisions brief on brief.id = request.brief_id
  where request.idempotency_key = p_idempotency_key;
$$;

revoke all on function private.project_provisioning_payload(uuid, boolean) from public;

create or replace function public.inspect_project_provisioning(
  p_actor_user_id uuid,
  p_workspace_id uuid,
  p_idempotency_key uuid,
  p_request_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.project_provisioning_requests%rowtype;
begin
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = p_actor_user_id
  ) then
    raise exception 'project-provisioning:forbidden' using errcode = '42501';
  end if;
  select * into existing
  from public.project_provisioning_requests
  where idempotency_key = p_idempotency_key;
  if not found then
    return jsonb_build_object('exists', false);
  end if;
  if existing.actor_user_id <> p_actor_user_id
    or existing.workspace_id <> p_workspace_id
    or existing.request_hash <> p_request_hash then
    raise exception 'project-provisioning:conflict:idempotency-key' using errcode = '23505';
  end if;
  return jsonb_build_object('exists', true, 'status', existing.status);
end;
$$;

create or replace function public.prepare_project_provisioning(
  p_actor_user_id uuid,
  p_workspace_id uuid,
  p_project_id uuid,
  p_brief_id uuid,
  p_idempotency_key uuid,
  p_request_hash text,
  p_slug text,
  p_name text,
  p_brief_data jsonb,
  p_field_sources jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.project_provisioning_requests%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('project-slug:' || p_slug, 0));

  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = p_actor_user_id
  ) then
    raise exception 'project-provisioning:forbidden' using errcode = '42501';
  end if;

  select * into existing
  from public.project_provisioning_requests
  where idempotency_key = p_idempotency_key;

  if found then
    if existing.actor_user_id <> p_actor_user_id
      or existing.workspace_id <> p_workspace_id
      or existing.project_id <> p_project_id
      or existing.brief_id <> p_brief_id
      or existing.request_hash <> p_request_hash then
      raise exception 'project-provisioning:conflict:idempotency-key' using errcode = '23505';
    end if;
    return private.project_provisioning_payload(p_idempotency_key, true);
  end if;

  begin
    insert into public.marketing_projects (
      id, workspace_id, slug, name, status, active_brief_revision_id
    ) values (
      p_project_id, p_workspace_id, p_slug, p_name, 'active', null
    );

    insert into public.project_brief_revisions (
      id, workspace_id, project_id, revision, schema_version, status, data, field_sources
    ) values (
      p_brief_id, p_workspace_id, p_project_id, 1, '1.0.0', 'draft', p_brief_data, p_field_sources
    );

    insert into public.project_provisioning_requests (
      idempotency_key, actor_user_id, workspace_id, project_id, brief_id, request_hash, status
    ) values (
      p_idempotency_key, p_actor_user_id, p_workspace_id, p_project_id, p_brief_id, p_request_hash, 'prepared'
    );
  exception when unique_violation then
    raise exception 'project-provisioning:conflict:slug-or-id' using errcode = '23505';
  end;

  return private.project_provisioning_payload(p_idempotency_key, false);
end;
$$;

create or replace function public.complete_project_provisioning(
  p_actor_user_id uuid,
  p_idempotency_key uuid,
  p_request_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.project_provisioning_requests%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));

  select * into existing
  from public.project_provisioning_requests
  where idempotency_key = p_idempotency_key
  for update;

  if not found then
    raise exception 'project-provisioning:conflict:missing-prepare' using errcode = '23505';
  end if;
  if existing.actor_user_id <> p_actor_user_id or existing.request_hash <> p_request_hash then
    raise exception 'project-provisioning:conflict:idempotency-key' using errcode = '23505';
  end if;
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = existing.workspace_id and user_id = p_actor_user_id
  ) then
    raise exception 'project-provisioning:forbidden' using errcode = '42501';
  end if;
  if existing.status = 'completed' then
    return private.project_provisioning_payload(p_idempotency_key, true);
  end if;

  update public.project_brief_revisions
  set status = 'active', updated_at = now()
  where id = existing.brief_id
    and project_id = existing.project_id
    and workspace_id = existing.workspace_id
    and status in ('draft', 'active');
  if not found then
    raise exception 'project-provisioning:conflict:brief' using errcode = '23505';
  end if;

  update public.marketing_projects
  set active_brief_revision_id = existing.brief_id, updated_at = now()
  where id = existing.project_id
    and workspace_id = existing.workspace_id
    and (active_brief_revision_id is null or active_brief_revision_id = existing.brief_id);
  if not found then
    raise exception 'project-provisioning:conflict:commit-marker' using errcode = '23505';
  end if;

  update public.project_provisioning_requests
  set status = 'completed', completed_at = now()
  where idempotency_key = p_idempotency_key;

  return private.project_provisioning_payload(p_idempotency_key, false);
end;
$$;

create or replace function public.abort_project_provisioning(
  p_actor_user_id uuid,
  p_idempotency_key uuid,
  p_request_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing public.project_provisioning_requests%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  select * into existing
  from public.project_provisioning_requests
  where idempotency_key = p_idempotency_key
  for update;
  if not found then return false; end if;
  if existing.actor_user_id <> p_actor_user_id or existing.request_hash <> p_request_hash then
    raise exception 'project-provisioning:conflict:idempotency-key' using errcode = '23505';
  end if;
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = existing.workspace_id and user_id = p_actor_user_id
  ) then
    raise exception 'project-provisioning:forbidden' using errcode = '42501';
  end if;
  if existing.status <> 'prepared' then
    raise exception 'project-provisioning:conflict:already-completed' using errcode = '23505';
  end if;
  delete from public.marketing_projects
  where id = existing.project_id and active_brief_revision_id is null;
  return found;
end;
$$;

revoke all on function public.inspect_project_provisioning(uuid, uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.prepare_project_provisioning(
  uuid, uuid, uuid, uuid, uuid, text, text, text, jsonb, jsonb
) from public, anon, authenticated;
revoke all on function public.complete_project_provisioning(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.abort_project_provisioning(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.inspect_project_provisioning(uuid, uuid, uuid, text)
  to service_role;
grant execute on function public.prepare_project_provisioning(
  uuid, uuid, uuid, uuid, uuid, text, text, text, jsonb, jsonb
) to service_role;
grant execute on function public.complete_project_provisioning(uuid, uuid, text)
  to service_role;
grant execute on function public.abort_project_provisioning(uuid, uuid, text)
  to service_role;
