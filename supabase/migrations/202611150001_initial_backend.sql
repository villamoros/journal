begin;

create extension if not exists pgcrypto;

create type public.locale_code as enum ('es', 'en');
create type public.comment_status as enum ('published', 'under_review', 'hidden', 'deleted');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.webhook_status as enum ('received', 'processing', 'processed', 'failed');
create type public.schedule_action as enum ('publish', 'unpublish');
create type public.schedule_status as enum ('pending', 'processing', 'completed', 'failed', 'cancelled');

create table public.profiles (
  id uuid primary key,
  clerk_user_id text not null unique,
  display_name text,
  avatar_url text,
  preferred_locale public.locale_code not null default 'es',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.article_registry (
  edition_id uuid primary key,
  group_id uuid not null,
  locale public.locale_code not null,
  slug text not null,
  title_snapshot text not null,
  published_at timestamptz,
  is_published boolean not null default false,
  synced_at timestamptz not null default now(),
  check (slug = lower(slug) and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create unique index article_registry_published_route_idx
  on public.article_registry (locale, slug)
  where is_published;

create table public.saved_articles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  edition_id uuid not null references public.article_registry(edition_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, edition_id)
);

create table public.reading_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  edition_id uuid not null references public.article_registry(edition_id) on delete cascade,
  progress_percent smallint not null default 0 check (progress_percent between 0 and 100),
  last_position text,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, edition_id)
);

create table public.comments (
  id uuid primary key,
  edition_id uuid not null references public.article_registry(edition_id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  parent_id uuid references public.comments(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 5000),
  status public.comment_status not null default 'published',
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  check (parent_id is null or parent_id <> id)
);

create index comments_edition_created_idx
  on public.comments (edition_id, created_at desc)
  where status = 'published';

create table public.comment_reports (
  id uuid primary key,
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 100),
  details text check (details is null or char_length(details) <= 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create unique index comment_reports_open_unique_idx
  on public.comment_reports (comment_id, reporter_id)
  where status in ('open', 'reviewing');

create table public.moderation_actions (
  id uuid primary key,
  comment_id uuid not null references public.comments(id) on delete restrict,
  actor_profile_id uuid not null references public.profiles(id) on delete restrict,
  action text not null,
  reason_code text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  idempotency_key text not null unique,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  status public.webhook_status not null default 'received',
  attempts smallint not null default 0 check (attempts >= 0),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error_code text
);

create table public.editorial_schedule (
  id uuid primary key,
  edition_id uuid not null references public.article_registry(edition_id) on delete cascade,
  action public.schedule_action not null,
  scheduled_at_utc timestamptz not null,
  source_timezone text not null default 'America/Bogota',
  status public.schedule_status not null default 'pending',
  claimed_at timestamptz,
  attempts smallint not null default 0 check (attempts >= 0),
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index editorial_schedule_active_unique_idx
  on public.editorial_schedule (edition_id, action)
  where status in ('pending', 'processing');

create table public.admin_audit_log (
  id uuid primary key,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  subject_type text not null,
  subject_id text not null,
  request_id uuid not null,
  reason_code text,
  metadata_minimized jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select profile.id
  from public.profiles as profile
  where profile.clerk_user_id = (select auth.jwt()->>'sub')
    and profile.deleted_at is null
  limit 1
$$;

revoke all on function public.current_profile_id() from public;
grant execute on function public.current_profile_id() to authenticated, service_role;

create or replace function public.protect_comment_user_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.jwt()->>'role') = 'authenticated' and (
    new.author_id is distinct from old.author_id
    or new.edition_id is distinct from old.edition_id
    or new.parent_id is distinct from old.parent_id
    or new.status is distinct from old.status
    or new.created_at is distinct from old.created_at
  ) then
    raise exception 'Comment ownership and placement fields are immutable';
  end if;

  return new;
end;
$$;

create trigger comments_protect_user_fields
before update on public.comments
for each row execute function public.protect_comment_user_fields();

alter table public.profiles enable row level security;
alter table public.article_registry enable row level security;
alter table public.saved_articles enable row level security;
alter table public.reading_progress enable row level security;
alter table public.comments enable row level security;
alter table public.comment_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.webhook_events enable row level security;
alter table public.editorial_schedule enable row level security;
alter table public.admin_audit_log enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (clerk_user_id = (select auth.jwt()->>'sub'));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (clerk_user_id = (select auth.jwt()->>'sub'));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (clerk_user_id = (select auth.jwt()->>'sub'))
  with check (clerk_user_id = (select auth.jwt()->>'sub'));

create policy article_registry_read_published on public.article_registry
  for select to anon, authenticated
  using (is_published);

create policy saved_articles_select_own on public.saved_articles
  for select to authenticated
  using (user_id = (select public.current_profile_id()));

create policy saved_articles_insert_own on public.saved_articles
  for insert to authenticated
  with check (user_id = (select public.current_profile_id()));

create policy saved_articles_delete_own on public.saved_articles
  for delete to authenticated
  using (user_id = (select public.current_profile_id()));

create policy reading_progress_select_own on public.reading_progress
  for select to authenticated
  using (user_id = (select public.current_profile_id()));

create policy reading_progress_insert_own on public.reading_progress
  for insert to authenticated
  with check (user_id = (select public.current_profile_id()));

create policy reading_progress_update_own on public.reading_progress
  for update to authenticated
  using (user_id = (select public.current_profile_id()))
  with check (user_id = (select public.current_profile_id()));

create policy comments_read_published on public.comments
  for select to anon, authenticated
  using (status = 'published');

create policy comments_insert_own on public.comments
  for insert to authenticated
  with check (
    author_id = (select public.current_profile_id())
    and status = 'published'
  );

create policy comments_update_own on public.comments
  for update to authenticated
  using (
    author_id = (select public.current_profile_id())
    and status = 'published'
  )
  with check (
    author_id = (select public.current_profile_id())
    and status = 'published'
  );

create policy comment_reports_select_own on public.comment_reports
  for select to authenticated
  using (reporter_id = (select public.current_profile_id()));

create policy comment_reports_insert_own on public.comment_reports
  for insert to authenticated
  with check (
    reporter_id = (select public.current_profile_id())
    and status = 'open'
  );

revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.article_registry to anon, authenticated;
grant select, insert, delete on public.saved_articles to authenticated;
grant select, insert, update on public.reading_progress to authenticated;
grant select on public.comments to anon;
grant select, insert, update on public.comments to authenticated;
grant select, insert on public.comment_reports to authenticated;

commit;
