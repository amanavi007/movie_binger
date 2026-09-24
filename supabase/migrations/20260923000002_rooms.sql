create type public.room_status as enum ('lobby', 'swiping', 'voting', 'decided');

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code char(4) not null check (code ~ '^[A-Z]{4}$'),
  host_id uuid not null references auth.users on delete cascade,
  settings jsonb not null default '{}',
  status public.room_status not null default 'lobby',
  winner_tmdb_id integer,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create unique index rooms_active_code_idx on public.rooms (code) where status <> 'decided';

create table public.room_members (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.room_deck (
  room_id uuid not null references public.rooms on delete cascade,
  position integer not null,
  tmdb_id integer not null,
  reason text,
  primary key (room_id, position)
);

create table public.room_swipes (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  yes boolean not null,
  primary key (room_id, user_id, tmdb_id)
);

create table public.room_votes (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  tmdb_id integer not null,
  primary key (room_id, user_id)
);

-- membership helper (security definer avoids RLS recursion on room_members)
create function private.is_room_member(p_room_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.room_members
     where room_id = p_room_id and user_id = (select auth.uid())
  );
$$;
grant execute on function private.is_room_member(uuid) to authenticated;

create function private.room_status_of(p_room_id uuid) returns public.room_status
language sql stable security definer set search_path = '' as $$
  select status from public.rooms where id = p_room_id;
$$;
grant execute on function private.room_status_of(uuid) to authenticated;

alter table public.rooms enable row level security;
create policy "rooms: members read" on public.rooms for select to authenticated
  using (host_id = (select auth.uid()) or private.is_room_member(id));
create policy "rooms: host creates" on public.rooms for insert to authenticated
  with check (host_id = (select auth.uid()));
create policy "rooms: host updates" on public.rooms for update to authenticated
  using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));

alter table public.room_members enable row level security;
create policy "room_members: members read" on public.room_members for select to authenticated
  using (private.is_room_member(room_id));
create policy "room_members: leave" on public.room_members for delete to authenticated
  using (user_id = (select auth.uid()));

alter table public.room_deck enable row level security;
create policy "room_deck: members read" on public.room_deck for select to authenticated
  using (private.is_room_member(room_id));

alter table public.room_swipes enable row level security;
create policy "room_swipes: read own" on public.room_swipes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "room_swipes: insert own while swiping" on public.room_swipes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'swiping'
  );

alter table public.room_votes enable row level security;
create policy "room_votes: read own" on public.room_votes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "room_votes: insert own while voting" on public.room_votes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'voting'
  );

-- RPCs -----------------------------------------------------------------------
create function public.room_join(p_code text, p_nickname text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select id into r from public.rooms
   where code = upper(p_code) and status <> 'decided' and expires_at > now()
   order by created_at desc limit 1;
  if r is null then
    raise exception 'room not found' using errcode = 'P0002';
  end if;
  insert into public.room_members (room_id, user_id, nickname)
  values (r, (select auth.uid()), p_nickname)
  on conflict (room_id, user_id) do update set nickname = excluded.nickname;
  return r;
end $$;
grant execute on function public.room_join(text, text) to authenticated;

create function public.room_progress(p_room_id uuid)
returns table (user_id uuid, nickname text, swiped integer)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.nickname, count(s.tmdb_id)::integer
    from public.room_members m
    left join public.room_swipes s on s.room_id = m.room_id and s.user_id = m.user_id
   where m.room_id = p_room_id and private.is_room_member(p_room_id)
   group by m.user_id, m.nickname, m.joined_at
   order by m.joined_at;
$$;
grant execute on function public.room_progress(uuid) to authenticated;

create function private.check_room_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare members integer; yeses integer;
begin
  if not new.yes then return new; end if;
  select count(*) into members from public.room_members where room_id = new.room_id;
  select count(*) into yeses from public.room_swipes
   where room_id = new.room_id and tmdb_id = new.tmdb_id and yes;
  if yeses >= members then
    update public.rooms set status = 'decided', winner_tmdb_id = new.tmdb_id
     where id = new.room_id and status = 'swiping';
  end if;
  return new;
end $$;
create trigger room_swipes_match after insert on public.room_swipes
  for each row execute function private.check_room_match();

create function public.room_start_vote(p_room_id uuid)
returns table (tmdb_id integer, yes_count integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not private.is_room_member(p_room_id) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  update public.rooms set status = 'voting' where id = p_room_id and status = 'swiping';
  return query
    select d.tmdb_id, (count(s.user_id) filter (where s.yes))::integer as yes_count
      from public.room_deck d
      left join public.room_swipes s on s.room_id = d.room_id and s.tmdb_id = d.tmdb_id
     where d.room_id = p_room_id
     group by d.tmdb_id, d.position
     order by yes_count desc, d.position asc
     limit 3;
end $$;
grant execute on function public.room_start_vote(uuid) to authenticated;

create function private.decide_vote(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare w integer;
begin
  select d.tmdb_id into w
    from public.room_deck d
   where d.room_id = p_room_id
     and exists (select 1 from public.room_votes v where v.room_id = p_room_id and v.tmdb_id = d.tmdb_id)
   order by
     (select count(*) from public.room_votes v where v.room_id = p_room_id and v.tmdb_id = d.tmdb_id) desc,
     (select count(*) from public.room_swipes s where s.room_id = p_room_id and s.tmdb_id = d.tmdb_id and s.yes) desc,
     d.position asc
   limit 1;
  if w is not null then
    update public.rooms set status = 'decided', winner_tmdb_id = w
     where id = p_room_id and status = 'voting';
  end if;
end $$;

create function private.check_vote_complete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.room_votes where room_id = new.room_id)
     >= (select count(*) from public.room_members where room_id = new.room_id) then
    perform private.decide_vote(new.room_id);
  end if;
  return new;
end $$;
create trigger room_votes_complete after insert on public.room_votes
  for each row execute function private.check_vote_complete();

create function public.room_close_vote(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.rooms where id = p_room_id and host_id = (select auth.uid())) then
    raise exception 'only the host can close the vote' using errcode = '42501';
  end if;
  perform private.decide_vote(p_room_id);
end $$;
grant execute on function public.room_close_vote(uuid) to authenticated;

alter publication supabase_realtime add table public.rooms, public.room_members;
