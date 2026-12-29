-- Ocelwave Education Phase E operations.
-- Safe to re-run: tables are IF NOT EXISTS, policies/triggers are replaced, and
-- the notifications check constraint is dropped and recreated deterministically.

-- Initial launch rule: only the founder's admin role can manage editorial resources.
-- This supersedes the earlier admin-or-editor helper without changing existing rows.
create or replace function private.current_user_can_manage_resources()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_user_has_role('admin'));
$$;
revoke all on function private.current_user_can_manage_resources() from public;
grant execute on function private.current_user_can_manage_resources() to authenticated;

-- New-resource notifications are generated when a resource first becomes published.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('follow', 'comment', 'reply', 'reaction', 'resource_rating', 'resource_published'));

create or replace function private.notify_resource_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, actor_id, kind, reference_type, reference_id)
  select auth_user.id, new.created_by, 'resource_published', 'resource', new.id
  from auth.users as auth_user
  left join public.user_preferences as preference on preference.user_id = auth_user.id
  where auth_user.id <> new.created_by
    and coalesce(preference.notification_preferences ->> 'new_resources', 'true') <> 'false';
  return new;
end;
$$;
revoke all on function private.notify_resource_published() from public;

drop trigger if exists resources_notify_publish_insert on public.resources;
create trigger resources_notify_publish_insert
  after insert on public.resources
  for each row when (new.status = 'published')
  execute function private.notify_resource_published();

drop trigger if exists resources_notify_publish_update on public.resources;
create trigger resources_notify_publish_update
  after update of status on public.resources
  for each row when (new.status = 'published' and old.status is distinct from new.status)
  execute function private.notify_resource_published();

-- Sponsor registry. No payment data is stored here; donations use an external provider link.
create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  website_url text not null check (website_url ~* '^https://'),
  logo_url text check (logo_url is null or logo_url ~* '^https://'),
  disclosure_label text not null default 'Patrocinado por' check (char_length(disclosure_label) between 2 and 80),
  active boolean not null default false,
  start_at timestamptz,
  end_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsors_valid_window check (end_at is null or start_at is null or end_at > start_at)
);

create table if not exists public.resource_sponsors (
  resource_id uuid not null references public.resources(id) on delete cascade,
  sponsor_id uuid not null references public.sponsors(id) on delete cascade,
  placement text not null check (placement in ('resource_card', 'resource_detail')),
  disclosure_text text not null default 'Patrocinado por' check (char_length(disclosure_text) between 2 and 120),
  created_at timestamptz not null default now(),
  primary key (resource_id, sponsor_id, placement)
);

create index if not exists sponsors_active_window_idx on public.sponsors(active, start_at, end_at);
create index if not exists resource_sponsors_sponsor_idx on public.resource_sponsors(sponsor_id);

alter table public.sponsors enable row level security;
alter table public.resource_sponsors enable row level security;

drop policy if exists "Public can read active sponsors" on public.sponsors;
create policy "Public can read active sponsors" on public.sponsors
  for select to anon, authenticated
  using (active and (start_at is null or start_at <= now()) and (end_at is null or end_at > now()));

drop policy if exists "Admins manage sponsors" on public.sponsors;
create policy "Admins manage sponsors" on public.sponsors
  for all to authenticated
  using ((select private.current_user_has_role('admin')))
  with check ((select private.current_user_has_role('admin')));

drop policy if exists "Public can read placements for published resources" on public.resource_sponsors;
create policy "Public can read placements for published resources" on public.resource_sponsors
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sponsors as sponsor
      where sponsor.id = sponsor_id and sponsor.active
        and (sponsor.start_at is null or sponsor.start_at <= now())
        and (sponsor.end_at is null or sponsor.end_at > now())
    )
    and exists (
      select 1 from public.resources as resource
      where resource.id = resource_id and resource.status = 'published'
    )
  );

drop policy if exists "Admins manage resource sponsor placements" on public.resource_sponsors;
create policy "Admins manage resource sponsor placements" on public.resource_sponsors
  for all to authenticated
  using ((select private.current_user_has_role('admin')))
  with check ((select private.current_user_has_role('admin')));

grant select on public.sponsors, public.resource_sponsors to anon, authenticated;
grant insert, update, delete on public.sponsors, public.resource_sponsors to authenticated;

-- Keep the updated_at timestamp consistent for sponsor edits.
drop trigger if exists sponsors_set_updated_at on public.sponsors;
create trigger sponsors_set_updated_at
  before update on public.sponsors
  for each row execute function public.set_updated_at();

-- Minimal aggregate dashboard statistics, accessible only to an authenticated admin.
create or replace function public.get_admin_platform_stats()
returns table (
  total_accounts bigint,
  published_resources bigint,
  active_communities bigint,
  published_posts bigint,
  open_reports bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.current_user_has_role('admin')) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query
  select
    (select count(*) from auth.users),
    (select count(*) from public.resources where status = 'published'),
    (select count(*) from public.communities where is_active),
    (select count(*) from public.community_posts where status = 'published'),
    (select count(*) from public.community_reports where status in ('open', 'under_review'));
end;
$$;
revoke all on function public.get_admin_platform_stats() from public;
grant execute on function public.get_admin_platform_stats() to authenticated;

-- Store explicit acceptance of the privacy notice and terms during registration.
create table if not exists public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  privacy_version text not null check (char_length(privacy_version) between 1 and 40),
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  unique (user_id, privacy_version, terms_version)
);

alter table public.legal_acceptances enable row level security;
drop policy if exists "Users read their own legal acceptance" on public.legal_acceptances;
create policy "Users read their own legal acceptance" on public.legal_acceptances
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Users record their own legal acceptance" on public.legal_acceptances;
create policy "Users record their own legal acceptance" on public.legal_acceptances
  for insert to authenticated with check (user_id = (select auth.uid()));
grant select, insert on public.legal_acceptances to authenticated;
revoke update, delete on public.legal_acceptances from anon, authenticated;

-- Database-side rate limits complement the UI limits; they cannot be bypassed by direct API calls.
create or replace function private.enforce_community_write_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid;
  item_count bigint;
  max_count integer;
  rate_window interval;
begin
  actor_id := coalesce(
    nullif(to_jsonb(new) ->> 'author_id', '')::uuid,
    nullif(to_jsonb(new) ->> 'reporter_id', '')::uuid,
    nullif(to_jsonb(new) ->> 'user_id', '')::uuid
  );
  if actor_id is null then raise exception 'Could not determine activity owner'; end if;

  -- Serialize writes per actor/table so concurrent requests cannot bypass the window.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text || ':' || tg_table_name, 0)
  );

  if tg_table_name = 'community_posts' then
    max_count := 4; rate_window := interval '15 minutes';
    select count(*) into item_count from public.community_posts where author_id = actor_id and created_at >= now() - rate_window;
  elsif tg_table_name = 'community_comments' then
    max_count := 20; rate_window := interval '10 minutes';
    select count(*) into item_count from public.community_comments where author_id = actor_id and created_at >= now() - rate_window;
  elsif tg_table_name = 'community_reports' then
    max_count := 5; rate_window := interval '1 hour';
    select count(*) into item_count from public.community_reports where reporter_id = actor_id and created_at >= now() - rate_window;
  elsif tg_table_name = 'community_reactions' then
    max_count := 60; rate_window := interval '10 minutes';
    select count(*) into item_count from public.community_reactions where user_id = actor_id and created_at >= now() - rate_window;
  else
    raise exception 'Rate limit trigger attached to unsupported table';
  end if;

  if item_count >= max_count then
    raise exception 'Rate limit reached. Please try again later.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_community_write_rate_limit() from public;

drop trigger if exists community_posts_rate_limit on public.community_posts;
create trigger community_posts_rate_limit before insert on public.community_posts
  for each row execute function private.enforce_community_write_rate_limit();

drop trigger if exists community_comments_rate_limit on public.community_comments;
create trigger community_comments_rate_limit before insert on public.community_comments
  for each row execute function private.enforce_community_write_rate_limit();

drop trigger if exists community_reports_rate_limit on public.community_reports;
create trigger community_reports_rate_limit before insert on public.community_reports
  for each row execute function private.enforce_community_write_rate_limit();

drop trigger if exists community_reactions_rate_limit on public.community_reactions;
create trigger community_reactions_rate_limit before insert on public.community_reactions
  for each row execute function private.enforce_community_write_rate_limit();

-- Private profile avatars. Visibility follows the profile row's RLS policy.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Visible profile avatars can be read" on storage.objects;
create policy "Visible profile avatars can be read" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'profile-avatars'
    and exists (
      select 1 from public.profiles as profile
      where profile.avatar_path = storage.objects.name
    )
  );
drop policy if exists "Users upload their own profile avatar" on storage.objects;
create policy "Users upload their own profile avatar" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Users update their own profile avatar" on storage.objects;
create policy "Users update their own profile avatar" on storage.objects
  for update to authenticated using (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  ) with check (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Users delete their own profile avatar" on storage.objects;
create policy "Users delete their own profile avatar" on storage.objects
  for delete to authenticated using (
    bucket_id = 'profile-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Minimal member directory for the founder; never returns account email addresses.
create or replace function public.get_admin_people()
returns table (
  user_id uuid,
  username text,
  display_name text,
  role text,
  joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.current_user_has_role('admin')) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query
  select profile.id, profile.username, profile.display_name, role_row.role::text, profile.created_at
  from public.profiles as profile
  join public.user_roles as role_row on role_row.user_id = profile.id
  order by profile.created_at desc;
end;
$$;
revoke all on function public.get_admin_people() from public;
grant execute on function public.get_admin_people() to authenticated;

create or replace function public.admin_update_member_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.current_user_has_role('admin')) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'The current administrator role cannot be changed here';
  end if;
  if p_role is null or p_role not in ('user'::public.app_role, 'editor'::public.app_role) then
    raise exception 'Only user or editor roles can be assigned through this panel';
  end if;
  update public.user_roles
  set role = p_role
  where user_id = p_user_id and role <> 'admin'::public.app_role;
  if not found then raise exception 'Member not found or protected administrator account'; end if;
end;
$$;
revoke all on function public.admin_update_member_role(uuid, public.app_role) from public;
grant execute on function public.admin_update_member_role(uuid, public.app_role) to authenticated;

create or replace function public.admin_manage_community_moderator(
  p_community_id uuid,
  p_user_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if not (select private.current_user_has_role('admin')) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_action = 'assign' then
    if not exists (select 1 from public.profiles where id = p_user_id) then
      raise exception 'Member not found';
    end if;
    if not exists (select 1 from public.communities where id = p_community_id and is_active) then
      raise exception 'Active community not found';
    end if;
    insert into public.community_moderators (community_id, user_id, appointed_by)
    values (p_community_id, p_user_id, actor)
    on conflict (community_id, user_id) do nothing;
  elsif p_action = 'remove' then
    delete from public.community_moderators
    where community_id = p_community_id and user_id = p_user_id;
    if not found then raise exception 'Moderator assignment not found'; end if;
  else
    raise exception 'Unsupported moderator action';
  end if;

  insert into public.moderation_actions (moderator_id, community_id, target_type, target_id, action, reason)
  values (
    actor, p_community_id, 'profile', p_user_id,
    case when p_action = 'assign' then 'assign_community_moderator' else 'remove_community_moderator' end,
    case when p_action = 'assign' then 'Assigned as community moderator by administrator' else 'Community moderator assignment removed by administrator' end
  );
end;
$$;
revoke all on function public.admin_manage_community_moderator(uuid, uuid, text) from public;
grant execute on function public.admin_manage_community_moderator(uuid, uuid, text) to authenticated;
