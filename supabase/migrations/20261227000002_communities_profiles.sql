-- Profiles, six library pillars, and the learning community foundation.

-- Keep existing category ids so any existing resources remain attached.
update public.categories set
  slug = 'ciberseguridad-hacking', name_es = 'Ciberseguridad y hacking', name_en = 'Cybersecurity and hacking',
  description_es = 'Seguridad digital y hacking ético.', description_en = 'Digital security and ethical hacking.', sort_order = 4
where slug = 'ciberseguridad';
update public.categories set
  slug = 'desarrollo-software-hardware-ia', name_es = 'Programación, hardware e IA', name_en = 'Programming, hardware, and AI',
  description_es = 'Software, computación, arquitectura e inteligencia artificial.', description_en = 'Software, computing, architecture, and artificial intelligence.', sort_order = 6
where slug = 'programacion-desarrollo';
update public.categories set
  slug = 'informatica-tecnologias', name_es = 'Informática y tecnologías', name_en = 'Computing and technology',
  description_es = 'Informática general y herramientas de ofimática.', description_en = 'General computing and office productivity tools.', sort_order = 1
where slug = 'inteligencia-artificial';
update public.categories set
  slug = 'infraestructura-tecnologica', name_es = 'Infraestructura tecnológica', name_en = 'Technology infrastructure',
  description_es = 'Infraestructura y servicios tecnológicos.', description_en = 'Technology infrastructure and services.', sort_order = 5
where slug = 'infraestructura-tecnologica';
update public.categories set
  slug = 'startups-emprendimiento', name_es = 'Startups y emprendimiento', name_en = 'Startups and entrepreneurship',
  description_es = 'Recursos para startups y emprendimiento tecnológico.', description_en = 'Resources for technology startups and entrepreneurship.', sort_order = 2
where slug = 'hardware-arquitectura';
update public.categories set
  slug = 'ciencia-innovacion-matematicas', name_es = 'Ciencia, innovación y matemáticas', name_en = 'Science, innovation, and mathematics',
  description_es = 'Ciencia, innovación y fundamentos matemáticos.', description_en = 'Science, innovation, and mathematical foundations.', sort_order = 3
where slug = 'ciencia-matematicas';

insert into public.subcategories (category_id, slug, name_es, name_en, sort_order)
select category.id, sub.slug, sub.name_es, sub.name_en, sub.sort_order
from (values
  ('informatica-tecnologias', 'informatica-general', 'Informática general', 'General computing', 1),
  ('informatica-tecnologias', 'ofimatica', 'Ofimática', 'Office productivity', 2),
  ('ciencia-innovacion-matematicas', 'ciencia-innovacion', 'Ciencia e innovación', 'Science and innovation', 1),
  ('ciencia-innovacion-matematicas', 'matematicas', 'Matemáticas', 'Mathematics', 2),
  ('desarrollo-software-hardware-ia', 'programacion-desarrollo', 'Programación y desarrollo', 'Programming and development', 1),
  ('desarrollo-software-hardware-ia', 'hardware-arquitectura', 'Hardware y arquitectura', 'Hardware and architecture', 2),
  ('desarrollo-software-hardware-ia', 'inteligencia-artificial', 'Inteligencia artificial', 'Artificial intelligence', 3)
) as sub(category_slug, slug, name_es, name_en, sort_order)
join public.categories as category on category.slug = sub.category_slug
on conflict (category_id, slug) do update set
  name_es = excluded.name_es,
  name_en = excluded.name_en,
  sort_order = excluded.sort_order;

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_es text not null,
  name_en text not null,
  description_es text not null default '',
  description_en text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.community_memberships (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.community_moderators (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  appointed_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.account_restrictions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 3 and 1000),
  ends_at timestamptz,
  set_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  title text not null default '' check (char_length(title) <= 180),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  is_anonymous boolean not null default false,
  public_author_id uuid generated always as (case when is_anonymous then null else author_id end) stored,
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.community_post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  storage_path text not null unique,
  alt_text text not null default '' check (char_length(alt_text) <= 240),
  created_at timestamptz not null default now()
);

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  parent_comment_id uuid,
  author_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  is_anonymous boolean not null default false,
  public_author_id uuid generated always as (case when is_anonymous then null else author_id end) stored,
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, post_id),
  constraint community_comments_parent_same_post
    foreign key (parent_comment_id, post_id)
    references public.community_comments(id, post_id)
    on delete cascade
);

create table public.community_reactions (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reaction text not null check (reaction in ('support', 'useful', 'insightful')),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id, reaction)
);

create table public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table public.resource_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id uuid not null references public.resources(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'resource')),
  target_id uuid not null,
  community_id uuid references public.communities(id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 80),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'dismissed')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

create table public.user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null references auth.users(id) on delete restrict,
  community_id uuid references public.communities(id) on delete set null,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('follow', 'comment', 'reply', 'reaction', 'resource_rating')),
  reference_type text not null check (reference_type in ('profile', 'post', 'comment', 'resource')),
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index community_posts_feed_idx on public.community_posts (community_id, created_at desc) where status = 'published';
create index community_posts_author_idx on public.community_posts (author_id, created_at desc);
create index community_comments_post_idx on public.community_comments (post_id, created_at);
create index community_reports_open_idx on public.community_reports (created_at desc) where status in ('open', 'under_review');
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index follows_followed_idx on public.follows (followed_id, created_at desc);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id, blocker_id);

create function private.current_user_is_suspended(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.account_restrictions as restriction
    where restriction.user_id = p_user_id
      and (restriction.ends_at is null or restriction.ends_at > now())
  );
$$;

create function private.can_moderate_community(p_community_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.current_user_has_role('admin'))
    or exists (
      select 1 from public.community_moderators as moderator
      where moderator.community_id = p_community_id
        and moderator.user_id = (select auth.uid())
    );
$$;

revoke all on function private.current_user_is_suspended(uuid) from public;
revoke all on function private.can_moderate_community(uuid) from public;
grant execute on function private.current_user_is_suspended(uuid) to authenticated;
grant execute on function private.can_moderate_community(uuid) to authenticated;

create view public.community_directory as
select community.id, community.slug, community.name_es, community.name_en,
  community.description_es, community.description_en, community.category_id,
  count(membership.user_id)::bigint as member_count
from public.communities as community
left join public.community_memberships as membership
  on membership.community_id = community.id
where community.is_active
group by community.id;

create view public.resource_rating_summaries as
select resource.id as resource_id,
  coalesce(round(avg(rating.rating)::numeric, 2), 0) as average_rating,
  count(rating.user_id)::bigint as rating_count
from public.resources as resource
left join public.resource_ratings as rating on rating.resource_id = resource.id
where resource.status = 'published'
group by resource.id;

create view public.community_post_reaction_summaries as
select reaction.post_id, reaction.reaction, count(*)::bigint as reaction_count,
  coalesce(bool_or(reaction.user_id = (select auth.uid())), false) as current_user_reacted
from public.community_reactions as reaction
join public.community_posts as post on post.id = reaction.post_id and post.status = 'published'
group by reaction.post_id, reaction.reaction;

create view public.profile_activity_counts as
select profile.id as user_id,
  (select count(*)::bigint from public.follows as follow where follow.followed_id = profile.id) as follower_count,
  (select count(*)::bigint from public.community_posts as post
    where post.author_id = profile.id and post.is_anonymous = false and post.status = 'published') as post_count
from public.profiles as profile
where profile.profile_visibility = 'public' and profile.show_activity;

create function private.users_block_each_other(p_first uuid, p_second uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_blocks as block
    where (block.blocker_id = p_first and block.blocked_id = p_second)
       or (block.blocker_id = p_second and block.blocked_id = p_first)
  );
$$;
revoke all on function private.users_block_each_other(uuid, uuid) from public;
grant execute on function private.users_block_each_other(uuid, uuid) to authenticated;

create function private.enforce_post_image_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.community_posts as post where post.id = new.post_id for update;
  if (select count(*) from public.community_post_images where post_id = new.post_id) >= 10 then
    raise exception 'A community post can have at most 10 images';
  end if;
  return new;
end;
$$;
revoke all on function private.enforce_post_image_limit() from public;
create trigger community_post_images_limit before insert on public.community_post_images
  for each row execute function private.enforce_post_image_limit();

alter table public.communities enable row level security;
alter table public.community_memberships enable row level security;
alter table public.community_moderators enable row level security;
alter table public.account_restrictions enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_post_images enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_reactions enable row level security;
alter table public.follows enable row level security;
alter table public.resource_ratings enable row level security;
alter table public.community_reports enable row level security;
alter table public.user_blocks enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.notifications enable row level security;

create trigger communities_set_updated_at before update on public.communities
  for each row execute function public.set_updated_at();
create trigger community_posts_set_updated_at before update on public.community_posts
  for each row execute function public.set_updated_at();
create trigger community_comments_set_updated_at before update on public.community_comments
  for each row execute function public.set_updated_at();
create trigger resource_ratings_set_updated_at before update on public.resource_ratings
  for each row execute function public.set_updated_at();

create policy "Active communities are public" on public.communities
  for select to anon, authenticated using (is_active);
create policy "Admins manage communities" on public.communities
  for all to authenticated
  using ((select private.current_user_has_role('admin')))
  with check ((select private.current_user_has_role('admin')));

create policy "Members can read their memberships" on public.community_memberships
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users join active communities" on public.community_memberships
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.communities as c where c.id = community_id and c.is_active)
  );
create policy "Users leave their communities" on public.community_memberships
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Moderators can remove memberships" on public.community_memberships
  for delete to authenticated using ((select private.can_moderate_community(community_id)));

create policy "Users read their moderator assignments" on public.community_moderators
  for select to authenticated using (user_id = (select auth.uid()) or (select private.current_user_has_role('admin')));
create policy "Admins assign community moderators" on public.community_moderators
  for all to authenticated
  using ((select private.current_user_has_role('admin')))
  with check ((select private.current_user_has_role('admin')) and appointed_by = (select auth.uid()));

create policy "Visible community posts are readable" on public.community_posts
  for select to authenticated using (
    (status = 'published' and not (select private.users_block_each_other(author_id, (select auth.uid()))))
    or author_id = (select auth.uid())
    or (select private.can_moderate_community(community_id))
  );
create policy "Members create community posts" on public.community_posts
  for insert to authenticated with check (
    author_id = (select auth.uid())
    and status = 'published'
    and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (
      select 1 from public.community_memberships as membership
      where membership.community_id = community_posts.community_id and membership.user_id = (select auth.uid())
    )
  );
create policy "Authors update their posts" on public.community_posts
  for update to authenticated using (author_id = (select auth.uid()) and status = 'published')
  with check (author_id = (select auth.uid()) and status = 'published');
create policy "Authors delete their posts" on public.community_posts
  for delete to authenticated using (author_id = (select auth.uid()));

create policy "Post images follow post visibility" on public.community_post_images
  for select to authenticated using (
    exists (select 1 from public.community_posts as post
      where post.id = community_post_images.post_id and ((post.status = 'published' and not (select private.users_block_each_other(post.author_id, (select auth.uid())))) or post.author_id = (select auth.uid())
        or (select private.can_moderate_community(post.community_id))))
  );
create policy "Authors add post image records" on public.community_post_images
  for insert to authenticated with check (
    exists (select 1 from public.community_posts as post
      where post.id = community_post_images.post_id and post.author_id = (select auth.uid()) and post.status = 'published')
  );
create policy "Authors remove post image records" on public.community_post_images
  for delete to authenticated using (
    exists (select 1 from public.community_posts as post where post.id = community_post_images.post_id and post.author_id = (select auth.uid()))
  );

create policy "Visible comments are readable" on public.community_comments
  for select to authenticated using (
    (status = 'published' and not (select private.users_block_each_other(author_id, (select auth.uid())))
      and exists (select 1 from public.community_posts as post
        where post.id = community_comments.post_id and post.status = 'published'
          and not (select private.users_block_each_other(post.author_id, (select auth.uid())))))
    or author_id = (select auth.uid())
    or exists (select 1 from public.community_posts as post
      where post.id = community_comments.post_id and (select private.can_moderate_community(post.community_id)))
  );
create policy "Members comment on visible posts" on public.community_comments
  for insert to authenticated with check (
    author_id = (select auth.uid()) and status = 'published'
    and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.community_posts as post
      join public.community_memberships as membership on membership.community_id = post.community_id
      where post.id = post_id and post.status = 'published' and membership.user_id = (select auth.uid()))
  );
create policy "Authors update their comments" on public.community_comments
  for update to authenticated using (author_id = (select auth.uid()) and status = 'published')
  with check (author_id = (select auth.uid()) and status = 'published');
create policy "Authors delete their comments" on public.community_comments
  for delete to authenticated using (author_id = (select auth.uid()));

create policy "Users read reactions" on public.community_reactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users add their own reactions" on public.community_reactions
  for insert to authenticated with check (
    user_id = (select auth.uid()) and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.community_posts as post where post.id = post_id and post.status = 'published')
  );
create policy "Users remove their own reactions" on public.community_reactions
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users read follows involving themselves" on public.follows
  for select to authenticated using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));
create policy "Users follow accounts" on public.follows
  for insert to authenticated with check (
    follower_id = (select auth.uid())
    and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.profiles as profile where profile.id = followed_id and profile.profile_visibility <> 'private')
  );
create policy "Users unfollow accounts" on public.follows
  for delete to authenticated using (follower_id = (select auth.uid()));

create policy "Users read their own ratings" on public.resource_ratings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users rate published resources" on public.resource_ratings
  for insert to authenticated with check (
    user_id = (select auth.uid()) and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.resources as resource where resource.id = resource_id and resource.status = 'published')
  );
create policy "Users update their ratings" on public.resource_ratings
  for update to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid()) and not (select private.current_user_is_suspended((select auth.uid())))
    and exists (select 1 from public.resources as resource where resource.id = resource_id and resource.status = 'published')
  );
create policy "Users remove their ratings" on public.resource_ratings
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Users read own reports and moderators read assigned reports" on public.community_reports
  for select to authenticated using (
    reporter_id = (select auth.uid()) or (select private.can_moderate_community(community_id))
  );
create policy "Users file reports" on public.community_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));

create function private.validate_community_report()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  resolved_community uuid;
begin
  if new.target_type = 'post' then
    select post.community_id into resolved_community
    from public.community_posts as post
    where post.id = new.target_id and post.status = 'published';
  elsif new.target_type = 'comment' then
    select post.community_id into resolved_community
    from public.community_comments as comment
    join public.community_posts as post on post.id = comment.post_id
    where comment.id = new.target_id and comment.status = 'published' and post.status = 'published';
  elsif new.target_type = 'profile' then
    if not exists (select 1 from public.profiles as profile where profile.id = new.target_id) then
      raise exception 'Profile not found';
    end if;
  elsif new.target_type = 'resource' then
    if not exists (select 1 from public.resources as resource where resource.id = new.target_id and resource.status = 'published') then
      raise exception 'Published resource not found';
    end if;
  end if;
  if new.target_type in ('post', 'comment') and resolved_community is null then
    raise exception 'Published community content not found';
  end if;
  new.community_id := resolved_community;
  return new;
end;
$$;
revoke all on function private.validate_community_report() from public;
create trigger community_reports_validate before insert on public.community_reports
  for each row execute function private.validate_community_report();

create policy "Users read their own blocks" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "Users block accounts" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "Users unblock accounts" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

create policy "Moderators read their moderation audit" on public.moderation_actions
  for select to authenticated using (
    (select private.current_user_has_role('admin'))
    or (community_id is not null and (select private.can_moderate_community(community_id)))
  );

create policy "Users read their notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users mark their notifications read" on public.notifications
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Only the safe author id is selectable: anonymous post ids remain private.
revoke all on public.community_posts from anon, authenticated;
grant select (id, community_id, public_author_id, title, body, is_anonymous, status, created_at, updated_at)
  on public.community_posts to authenticated;
grant insert (community_id, author_id, title, body, is_anonymous)
  on public.community_posts to authenticated;
grant update (title, body, is_anonymous) on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
revoke all on public.community_comments from anon, authenticated;
grant select (id, post_id, parent_comment_id, public_author_id, body, is_anonymous, status, created_at, updated_at)
  on public.community_comments to authenticated;
grant insert (post_id, parent_comment_id, author_id, body, is_anonymous)
  on public.community_comments to authenticated;
grant update (body, is_anonymous) on public.community_comments to authenticated;
grant delete on public.community_comments to authenticated;

grant select on public.communities, public.community_directory to anon, authenticated;
grant select on public.community_post_reaction_summaries, public.profile_activity_counts to anon, authenticated;
grant insert, update, delete on public.communities to authenticated;
grant select, insert, delete on public.community_memberships to authenticated;
grant select, insert, delete on public.community_moderators to authenticated;
grant select, insert, delete on public.community_post_images to authenticated;
grant select, insert, delete on public.community_reactions to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, update, delete on public.resource_ratings to authenticated;
grant select, insert on public.community_reports to authenticated;
grant select, insert, delete on public.user_blocks to authenticated;
grant select on public.moderation_actions to authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant select on public.resource_rating_summaries to anon, authenticated;
revoke all on public.account_restrictions from anon, authenticated;

create function public.moderate_community_item(
  p_target_type text,
  p_target_id uuid,
  p_action text,
  p_reason text,
  p_community_id uuid default null,
  p_suspend_until timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  moderator uuid := (select auth.uid());
begin
  if moderator is null or char_length(btrim(p_reason)) < 3 then
    raise exception 'A signed-in moderator and a reason are required';
  end if;
  if p_community_id is null then
    if not (select private.current_user_has_role('admin')) then
      raise exception 'Only admins can moderate global targets';
    end if;
  elsif not (select private.can_moderate_community(p_community_id)) then
    raise exception 'Not permitted to moderate this community';
  end if;

  if p_action in ('hide', 'restore') and p_target_type = 'post' then
    update public.community_posts set status = case when p_action = 'hide' then 'hidden' else 'published' end
    where id = p_target_id and community_id = p_community_id;
    if not found then raise exception 'Post not found in this community'; end if;
  elsif p_action in ('hide', 'restore') and p_target_type = 'comment' then
    update public.community_comments as comment
    set status = case when p_action = 'hide' then 'hidden' else 'published' end
    from public.community_posts as post
    where comment.id = p_target_id and post.id = comment.post_id and post.community_id = p_community_id;
    if not found then raise exception 'Comment not found in this community'; end if;
    elsif p_action in ('suspend', 'unsuspend') and p_target_type = 'profile' then
    if not (select private.current_user_has_role('admin')) then
      raise exception 'Only admins can suspend or unsuspend accounts';
    end if;

    if p_action = 'suspend' then
      insert into public.account_restrictions (user_id, reason, ends_at, set_by)
      values (p_target_id, p_reason, p_suspend_until, moderator)
      on conflict (user_id) do update set
        reason = excluded.reason,
        ends_at = excluded.ends_at,
        set_by = excluded.set_by,
        updated_at = now();
    else
      delete from public.account_restrictions where user_id = p_target_id;
    end if;
  elsif p_action in ('resolve', 'dismiss') and p_target_type = 'report' then
    update public.community_reports set status = case when p_action = 'resolve' then 'resolved' else 'dismissed' end,
      reviewed_by = moderator, reviewed_at = now()
    where id = p_target_id and (community_id is not distinct from p_community_id);
    if not found then raise exception 'Report not found'; end if;
  else
    raise exception 'Unsupported moderation action';
  end if;

  insert into public.moderation_actions (moderator_id, community_id, target_type, target_id, action, reason)
  values (moderator, p_community_id, p_target_type, p_target_id, p_action, btrim(p_reason));
end;
$$;
revoke all on function public.moderate_community_item(text, uuid, text, text, uuid, timestamptz) from public;
grant execute on function public.moderate_community_item(text, uuid, text, text, uuid, timestamptz) to authenticated;

create function private.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, actor_id, kind, reference_type, reference_id)
  values (new.followed_id, new.follower_id, 'follow', 'profile', new.followed_id);
  return new;
end;
$$;
create trigger follows_notify after insert on public.follows
  for each row execute function private.notify_follow();

create function private.notify_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
begin
  if new.parent_comment_id is not null then
    select author_id into recipient from public.community_comments where id = new.parent_comment_id;
  else
    select author_id into recipient from public.community_posts where id = new.post_id;
  end if;
  if recipient is not null and recipient <> new.author_id then
    insert into public.notifications (user_id, actor_id, kind, reference_type, reference_id)
    values (recipient, case when new.is_anonymous then null else new.author_id end,
      case when new.parent_comment_id is null then 'comment' else 'reply' end,
      case when new.parent_comment_id is null then 'post' else 'comment' end,
      coalesce(new.parent_comment_id, new.post_id));
  end if;
  return new;
end;
$$;
create trigger comments_notify after insert on public.community_comments
  for each row execute function private.notify_comment();

create function private.notify_reaction() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
begin
  select author_id into recipient from public.community_posts where id = new.post_id;
  if recipient is not null and recipient <> new.user_id then
    insert into public.notifications (user_id, actor_id, kind, reference_type, reference_id)
    values (recipient, new.user_id, 'reaction', 'post', new.post_id);
  end if;
  return new;
end;
$$;
create trigger reactions_notify after insert on public.community_reactions
  for each row execute function private.notify_reaction();

create function private.notify_resource_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
begin
  select author_profile_id into recipient from public.resources
  where id = new.resource_id and status = 'published';
  if recipient is not null and recipient <> new.user_id then
    insert into public.notifications (user_id, actor_id, kind, reference_type, reference_id)
    values (recipient, new.user_id, 'resource_rating', 'resource', new.resource_id);
  end if;
  return new;
end;
$$;
create trigger resource_ratings_notify after insert or update on public.resource_ratings
  for each row execute function private.notify_resource_rating();

insert into public.communities (slug, name_es, name_en, description_es, description_en, category_id)
select community.slug, community.name_es, community.name_en, community.description_es, community.description_en, category.id
from (values
  ('informatica-tecnologias', 'Informática y tecnologías', 'Computing and technology', 'Conversaciones sobre informática y tecnología en general.', 'Conversations about computing and technology in general.'),
  ('ofimatica', 'Ofimática', 'Office productivity', 'Dudas y recursos sobre herramientas de ofimática.', 'Questions and resources about office productivity tools.'),
  ('startups-emprendimiento', 'Startups y emprendimiento', 'Startups and entrepreneurship', 'Ideas y aprendizaje alrededor de startups y emprendimiento.', 'Ideas and learning around startups and entrepreneurship.'),
  ('ciencia-innovacion', 'Ciencia e innovación', 'Science and innovation', 'Conversaciones sobre ciencia, innovación y matemáticas.', 'Conversations about science, innovation, and mathematics.'),
  ('ciberseguridad-hacking', 'Ciberseguridad y hacking', 'Cybersecurity and hacking', 'Aprendizaje de seguridad digital y hacking ético.', 'Learning about digital security and ethical hacking.'),
  ('infraestructura-tecnologica', 'Infraestructura tecnológica', 'Technology infrastructure', 'Sistemas, redes y servicios tecnológicos.', 'Systems, networks, and technology services.'),
  ('programacion-desarrollo', 'Programación y desarrollo', 'Programming and development', 'Software, lenguajes y desarrollo.', 'Software, programming languages, and development.'),
  ('hardware-arquitectura', 'Hardware y arquitectura', 'Hardware and architecture', 'Componentes, computación y arquitectura de sistemas.', 'Components, computing, and systems architecture.'),
  ('inteligencia-artificial', 'Inteligencia artificial', 'Artificial intelligence', 'Aprendizaje y conversación sobre inteligencia artificial.', 'Learning and conversations about artificial intelligence.'),
  ('matematicas', 'Matemáticas', 'Mathematics', 'Dudas y recursos de matemáticas aplicadas.', 'Questions and resources about applied mathematics.')
) as community(slug, name_es, name_en, description_es, description_en)
left join public.categories as category on category.slug = case
  when community.slug in ('informatica-tecnologias', 'ofimatica') then 'informatica-tecnologias'
  when community.slug = 'startups-emprendimiento' then 'startups-emprendimiento'
  when community.slug in ('ciencia-innovacion', 'matematicas') then 'ciencia-innovacion-matematicas'
  when community.slug = 'ciberseguridad-hacking' then 'ciberseguridad-hacking'
  when community.slug = 'infraestructura-tecnologica' then 'infraestructura-tecnologica'
  else 'desarrollo-software-hardware-ia'
end
on conflict (slug) do update set name_es = excluded.name_es, name_en = excluded.name_en,
  description_es = excluded.description_es, description_en = excluded.description_en,
  category_id = excluded.category_id, is_active = true;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-images', 'community-images', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Members read community images" on storage.objects
  for select to authenticated using (
    bucket_id = 'community-images'
    and exists (
      select 1 from public.community_post_images as image
      join public.community_posts as post on post.id = image.post_id
      where image.storage_path = storage.objects.name
        and (post.status = 'published' or post.author_id = (select auth.uid())
          or (select private.can_moderate_community(post.community_id)))
    )
  );
create policy "Members upload their community images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'community-images'
    and exists (
      select 1 from public.community_posts as post
      join public.community_memberships as membership
        on membership.community_id = post.community_id and membership.user_id = (select auth.uid())
      where post.id::text = split_part(storage.objects.name, '/', 1)
        and post.author_id = (select auth.uid()) and post.status = 'published'
    )
    and not (select private.current_user_is_suspended((select auth.uid())))
  );
create policy "Authors delete their community images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'community-images'
    and exists (select 1 from public.community_post_images as image
      join public.community_posts as post on post.id = image.post_id
      where image.storage_path = storage.objects.name and post.author_id = (select auth.uid()))
  );
