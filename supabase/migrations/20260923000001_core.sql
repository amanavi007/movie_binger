-- Core schema: enums, identity, movie cache, companion, integrations.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create type public.sync_source as enum ('app', 'trakt', 'simkl', 'letterboxd');
create type public.rec_feedback as enum ('saved', 'dismissed', 'watched');
create type public.connection_status as enum ('active', 'needs_reauth', 'disconnected');
create type public.outbox_action as enum ('rating_set', 'rating_removed', 'watched', 'watchlist_add', 'watchlist_remove');
create type public.outbox_status as enum ('pending', 'done', 'failed');

-- identity -------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  avatar_url text,
  region text not null default 'US',
  is_guest boolean not null default false,
  letterboxd_username text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles: read own" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url, region, letterboxd_username) on public.profiles to authenticated;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url, is_guest)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.is_anonymous, false)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_upgraded() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set is_guest = false,
         display_name = coalesce(display_name, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
         avatar_url = coalesce(avatar_url, new.raw_user_meta_data ->> 'avatar_url')
   where id = new.id;
  return new;
end $$;
create trigger on_auth_user_upgraded after update of is_anonymous on auth.users
  for each row when (old.is_anonymous and not new.is_anonymous)
  execute function private.handle_user_upgraded();

-- movie cache ----------------------------------------------------------------
create table public.movies (
  tmdb_id integer primary key,
  imdb_id text,
  title text not null,
  year integer,
  runtime integer,
  overview text,
  genres jsonb not null default '[]',
  keywords jsonb not null default '[]',
  directors jsonb not null default '[]',
  top_cast jsonb not null default '[]',
  poster_path text,
  backdrop_path text,
  trailer_key text,
  rt_score text,
  providers jsonb not null default '{}',
  details_fetched_at timestamptz,
  providers_fetched_at timestamptz
);
alter table public.movies enable row level security;
create policy "movies: public read" on public.movies for select to anon, authenticated using (true);

-- companion ------------------------------------------------------------------
create table public.ratings (
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  rating numeric(2,1) not null check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
  liked boolean not null default false,
  source public.sync_source not null default 'app',
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create table public.watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  watched_at date not null,
  source public.sync_source not null default 'app',
  external_id text,
  unique (user_id, source, external_id)
);
create index watches_user_idx on public.watches (user_id, watched_at desc);

create table public.watchlist (
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  added_at timestamptz not null default now(),
  source public.sync_source not null default 'app',
  primary key (user_id, tmdb_id)
);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  reason text,
  context jsonb not null default '{}',
  feedback public.rec_feedback,
  created_at timestamptz not null default now()
);
create index recommendations_user_idx on public.recommendations (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['ratings', 'watches', 'watchlist', 'recommendations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "%1$s: own rows" on public.%1$I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- integrations (service role only: RLS on, no policies) ----------------------
create table public.connections (
  user_id uuid not null references auth.users on delete cascade,
  provider public.sync_source not null check (provider <> 'app'),
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  external_username text,
  last_synced_at timestamptz,
  status public.connection_status not null default 'active',
  primary key (user_id, provider)
);
alter table public.connections enable row level security;

create table public.sync_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  provider public.sync_source not null,
  action public.outbox_action not null,
  payload jsonb not null default '{}',
  attempts integer not null default 0,
  status public.outbox_status not null default 'pending',
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now()
);
create index sync_outbox_due_idx on public.sync_outbox (status, next_attempt_at);
alter table public.sync_outbox enable row level security;
