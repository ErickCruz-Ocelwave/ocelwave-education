-- Identity, profile privacy, preferences, and role boundaries.
-- The first admin must be assigned manually after the owner's account exists.

create type public.app_role as enum ('user', 'editor', 'admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  bio text not null default '' check (char_length(bio) <= 500),
  occupation text check (occupation is null or char_length(occupation) <= 100),
  interests text[] not null default '{}',
  contact_email_public text,
  social_links jsonb not null default '{}'::jsonb check (jsonb_typeof(social_links) = 'object'),
  profile_visibility text not null default 'members'
    check (profile_visibility in ('public', 'members', 'private')),
  show_activity boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  language text not null default 'es' check (language in ('es', 'en')),
  notification_preferences jsonb not null default '{}'::jsonb
    check (jsonb_typeof(notification_preferences) = 'object'),
  privacy_preferences jsonb not null default '{}'::jsonb
    check (jsonb_typeof(privacy_preferences) = 'object'),
  updated_at timestamptz not null default now()
);

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.current_user_has_role(_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role = _role
  );
$$;

revoke all on function private.current_user_has_role(public.app_role) from public;
grant execute on function private.current_user_has_role(public.app_role) to authenticated;

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  requested_display_name text;
begin
  requested_username := lower(nullif(btrim(new.raw_user_meta_data ->> 'username'), ''));
  requested_display_name := nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '');

  if requested_username is null then
    requested_username := 'member_' || substring(replace(new.id::text, '-', '') from 1 for 12);
  elsif requested_username !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Username format is invalid';
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, requested_username, coalesce(requested_display_name, ''));

  insert into public.user_roles (user_id, role)
  values (new.id, 'user');

  insert into public.user_preferences (user_id)
  values (new.id);

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_preferences enable row level security;

create policy "Visible profiles can be read by their audience"
  on public.profiles
  for select
  to anon, authenticated
  using (
    id = (select auth.uid())
    or profile_visibility = 'public'
    or (profile_visibility = 'members' and (select auth.uid()) is not null)
  );

create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Users can read their own role; admins can read all roles"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or (select private.current_user_has_role('admin'))
  );

create policy "Users can manage only their own preferences"
  on public.user_preferences
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant usage on schema public to anon, authenticated;
grant select on public.profiles to anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;
revoke update on public.profiles from authenticated;
grant update (
  username,
  display_name,
  avatar_path,
  bio,
  occupation,
  interests,
  contact_email_public,
  social_links,
  profile_visibility,
  show_activity
) on public.profiles to authenticated;

grant select on public.user_roles to authenticated;
revoke insert, update, delete on public.user_roles from anon, authenticated;

grant select, insert, delete on public.user_preferences to authenticated;
revoke update on public.user_preferences from authenticated;
grant update (language, notification_preferences, privacy_preferences)
  on public.user_preferences to authenticated;
