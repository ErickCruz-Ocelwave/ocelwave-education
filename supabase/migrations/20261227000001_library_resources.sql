-- Editorial library, user reading activity, and private document buckets.

create type public.resource_source_type as enum (
  'original',
  'official_link',
  'licensed',
  'external_resource'
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_es text not null,
  name_en text not null,
  description_es text not null default '',
  description_en text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_es text not null,
  name_en text not null,
  description_es text not null default '',
  description_en text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category_id, slug),
  unique (id, category_id)
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary text not null check (char_length(summary) between 5 and 360),
  description text not null default '',
  category_id uuid not null references public.categories (id) on delete restrict,
  subcategory_id uuid,
  author_name text,
  author_profile_id uuid references public.profiles (id) on delete set null,
  language text not null default 'es' check (language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  level text not null default 'all' check (level in ('beginner', 'intermediate', 'advanced', 'all')),
  format text not null default 'pdf' check (format in ('pdf', 'epub', 'web', 'other')),
  page_count integer check (page_count is null or page_count > 0),
  resource_type text not null default 'guide'
    check (resource_type in ('guide', 'manual', 'ebook', 'documentation', 'external')),
  source_type public.resource_source_type not null,
  source_url text,
  license_name text,
  full_file_path text,
  preview_file_path text,
  cover_path text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_by uuid not null references auth.users (id) on delete restrict,
  updated_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resources_subcategory_matches_category
    foreign key (subcategory_id, category_id)
    references public.subcategories (id, category_id)
    on delete restrict,
  constraint resources_link_has_url check (
    source_type not in ('official_link', 'external_resource') or source_url is not null
  ),
  constraint resources_license_has_name check (
    source_type <> 'licensed' or nullif(btrim(license_name), '') is not null
  ),
  constraint resources_full_file_is_permitted check (
    full_file_path is null or source_type in ('original', 'licensed')
  )
);

create table public.resource_sources (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources (id) on delete cascade,
  source_name text not null,
  source_url text not null,
  license_name text,
  attribution text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.reading_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  last_viewed_at timestamptz not null default now(),
  view_count bigint not null default 1 check (view_count > 0),
  primary key (user_id, resource_id)
);

create table public.downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resource_id uuid not null references public.resources (id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'requested' check (status in ('requested', 'completed', 'failed'))
);

create index resources_published_recent_idx
  on public.resources (published_at desc)
  where status = 'published';
create index resources_published_category_idx
  on public.resources (category_id, published_at desc)
  where status = 'published';
create index resources_published_subcategory_idx
  on public.resources (subcategory_id, published_at desc)
  where status = 'published';
create index resource_sources_resource_id_idx on public.resource_sources (resource_id);
create index favorites_user_created_idx on public.favorites (user_id, created_at desc);
create index reading_history_user_viewed_idx on public.reading_history (user_id, last_viewed_at desc);
create index downloads_user_created_idx on public.downloads (user_id, created_at desc);

create function private.current_user_can_manage_resources()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_user_has_role('admin'))
      or (select private.current_user_has_role('editor'));
$$;

revoke all on function private.current_user_can_manage_resources() from public;
grant execute on function private.current_user_can_manage_resources() to authenticated;

create function public.record_resource_view(p_resource_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return;
  end if;

  insert into public.reading_history (user_id, resource_id, last_viewed_at, view_count)
  select (select auth.uid()), resource.id, now(), 1
  from public.resources as resource
  where resource.id = p_resource_id
    and resource.status = 'published'
  on conflict (user_id, resource_id)
  do update set
    last_viewed_at = excluded.last_viewed_at,
    view_count = public.reading_history.view_count + 1;
end;
$$;

revoke all on function public.record_resource_view(uuid) from public;
grant execute on function public.record_resource_view(uuid) to authenticated;

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();
create trigger subcategories_set_updated_at
  before update on public.subcategories
  for each row execute function public.set_updated_at();
create trigger resources_set_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
alter table public.subcategories enable row level security;
alter table public.resources enable row level security;
alter table public.resource_sources enable row level security;
alter table public.favorites enable row level security;
alter table public.reading_history enable row level security;
alter table public.downloads enable row level security;

create policy "Active categories are public"
  on public.categories for select to anon, authenticated
  using (is_active);
create policy "Editors can read all categories"
  on public.categories for select to authenticated
  using ((select private.current_user_can_manage_resources()));
create policy "Editors manage categories"
  on public.categories for all to authenticated
  using ((select private.current_user_can_manage_resources()))
  with check ((select private.current_user_can_manage_resources()));

create policy "Active subcategories are public"
  on public.subcategories for select to anon, authenticated
  using (
    (is_active and exists (
      select 1 from public.categories as category
      where category.id = category_id and category.is_active
    ))
  );
create policy "Editors can read all subcategories"
  on public.subcategories for select to authenticated
  using ((select private.current_user_can_manage_resources()));
create policy "Editors manage subcategories"
  on public.subcategories for all to authenticated
  using ((select private.current_user_can_manage_resources()))
  with check ((select private.current_user_can_manage_resources()));

create policy "Published resources are public; editors can see drafts"
  on public.resources for select to anon, authenticated
  using (status = 'published');
create policy "Editors can read all resources"
  on public.resources for select to authenticated
  using ((select private.current_user_can_manage_resources()));
create policy "Editors create resources"
  on public.resources for insert to authenticated
  with check (
    (select private.current_user_can_manage_resources())
    and created_by = (select auth.uid())
    and updated_by = (select auth.uid())
  );
create policy "Editors update resources"
  on public.resources for update to authenticated
  using ((select private.current_user_can_manage_resources()))
  with check (
    (select private.current_user_can_manage_resources())
    and updated_by = (select auth.uid())
  );

create policy "Published resource sources are public"
  on public.resource_sources for select to anon, authenticated
  using (
    exists (
      select 1 from public.resources as resource
      where resource.id = resource_id and resource.status = 'published'
    )
  );
create policy "Editors can read all resource sources"
  on public.resource_sources for select to authenticated
  using ((select private.current_user_can_manage_resources()));
create policy "Editors manage resource sources"
  on public.resource_sources for all to authenticated
  using ((select private.current_user_can_manage_resources()))
  with check ((select private.current_user_can_manage_resources()));

create policy "Users manage their own favorites"
  on public.favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.resources as resource
      where resource.id = resource_id and resource.status = 'published'
    )
  );
create policy "Users manage their own reading history"
  on public.reading_history for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.resources as resource
      where resource.id = resource_id and resource.status = 'published'
    )
  );
create policy "Users read and record their own downloads"
  on public.downloads for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Users record their own downloads"
  on public.downloads for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.resources as resource
      where resource.id = resource_id
        and resource.status = 'published'
        and resource.full_file_path is not null
    )
  );

grant select on public.categories, public.subcategories, public.resources, public.resource_sources to anon, authenticated;
grant insert, update on public.categories, public.subcategories to authenticated;
grant insert on public.resources to authenticated;
revoke update on public.resources from authenticated;
grant update (
  title, slug, summary, description, category_id, subcategory_id, author_name,
  author_profile_id, language, level, format, page_count, resource_type,
  source_type, source_url, license_name, full_file_path, preview_file_path,
  cover_path, status, published_at, updated_by
) on public.resources to authenticated;
grant insert, update, delete on public.resource_sources to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.reading_history to authenticated;
grant select, insert on public.downloads to authenticated;
revoke update, delete on public.downloads from authenticated;

insert into public.categories (slug, name_es, name_en, description_es, description_en, sort_order)
values
  ('ciberseguridad', 'Ciberseguridad', 'Cybersecurity', 'Seguridad, redes y hacking ético.', 'Security, networks, and ethical hacking.', 1),
  ('programacion-desarrollo', 'Programación y desarrollo', 'Programming and development', 'Lenguajes, software y desarrollo.', 'Languages, software, and development.', 2),
  ('inteligencia-artificial', 'Inteligencia artificial', 'Artificial intelligence', 'Conceptos y recursos de inteligencia artificial.', 'Artificial intelligence concepts and resources.', 3),
  ('infraestructura-tecnologica', 'Infraestructura tecnológica', 'Technology infrastructure', 'Infraestructura y servicios tecnológicos.', 'Technology infrastructure and services.', 4),
  ('hardware-arquitectura', 'Hardware y arquitectura', 'Hardware and architecture', 'Hardware y arquitectura de sistemas.', 'Hardware and systems architecture.', 5),
  ('ciencia-matematicas', 'Ciencia y matemáticas', 'Science and mathematics', 'Ciencia y matemáticas aplicadas a tecnología.', 'Science and mathematics applied to technology.', 6)
on conflict (slug) do nothing;

insert into storage.buckets (id, name, public, allowed_mime_types)
values
  ('resource-files', 'resource-files', false, array['application/pdf']),
  ('resource-previews', 'resource-previews', false, array['application/pdf']),
  ('resource-covers', 'resource-covers', false, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set name = excluded.name,
    public = false,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Published previews can be signed and read"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'resource-previews'
    and exists (
      select 1 from public.resources as resource
      where resource.preview_file_path = storage.objects.name
        and resource.status = 'published'
    )
  );
create policy "Editors can read all resource previews"
  on storage.objects for select to authenticated
  using (bucket_id = 'resource-previews' and (select private.current_user_can_manage_resources()));
create policy "Editors upload resource previews"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'resource-previews' and (select private.current_user_can_manage_resources()));
create policy "Editors update resource previews"
  on storage.objects for update to authenticated
  using (bucket_id = 'resource-previews' and (select private.current_user_can_manage_resources()))
  with check (bucket_id = 'resource-previews' and (select private.current_user_can_manage_resources()));
create policy "Editors delete resource previews"
  on storage.objects for delete to authenticated
  using (bucket_id = 'resource-previews' and (select private.current_user_can_manage_resources()));

create policy "Published files can be signed and read by members"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resource-files'
    and (
      (select private.current_user_can_manage_resources())
      or exists (
        select 1 from public.resources as resource
        where resource.full_file_path = storage.objects.name
          and resource.status = 'published'
      )
    )
  );
create policy "Editors upload resource files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'resource-files' and (select private.current_user_can_manage_resources()));
create policy "Editors update resource files"
  on storage.objects for update to authenticated
  using (bucket_id = 'resource-files' and (select private.current_user_can_manage_resources()))
  with check (bucket_id = 'resource-files' and (select private.current_user_can_manage_resources()));
create policy "Editors delete resource files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'resource-files' and (select private.current_user_can_manage_resources()));

create policy "Published covers can be signed and read"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'resource-covers'
    and exists (
      select 1 from public.resources as resource
      where resource.cover_path = storage.objects.name
        and resource.status = 'published'
    )
  );
create policy "Editors can read all resource covers"
  on storage.objects for select to authenticated
  using (bucket_id = 'resource-covers' and (select private.current_user_can_manage_resources()));
create policy "Editors upload resource covers"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'resource-covers' and (select private.current_user_can_manage_resources()));
create policy "Editors update resource covers"
  on storage.objects for update to authenticated
  using (bucket_id = 'resource-covers' and (select private.current_user_can_manage_resources()))
  with check (bucket_id = 'resource-covers' and (select private.current_user_can_manage_resources()));
create policy "Editors delete resource covers"
  on storage.objects for delete to authenticated
  using (bucket_id = 'resource-covers' and (select private.current_user_can_manage_resources()));
