-- Rooms hardening: serialize the match/vote triggers, move room creation behind an RPC,
-- lock down host updates, require deck membership for swipes and votes, and tighten
-- private.* function privileges.

-- 1. Race-free triggers -------------------------------------------------------
-- Each trigger locks the room row first, so concurrent final swipes/votes run one after
-- the other and the later one sees the earlier one's row (read committed takes a fresh
-- snapshot for each statement after the lock is granted).
create or replace function private.check_room_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare members integer; yeses integer;
begin
  perform 1 from public.rooms where id = new.room_id for update;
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

create or replace function private.check_vote_complete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.rooms where id = new.room_id for update;
  if (select count(*) from public.room_votes where room_id = new.room_id)
     >= (select count(*) from public.room_members where room_id = new.room_id) then
    perform private.decide_vote(new.room_id);
  end if;
  return new;
end $$;

-- 2. Room creation only through room_create -----------------------------------
drop policy "rooms: host creates" on public.rooms;
revoke insert on public.rooms from authenticated, anon;

create function public.room_create(p_settings jsonb, p_nickname text)
returns table (id uuid, code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := (select auth.uid());
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  new_id uuid;
  new_code text;
  attempt integer := 0;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- serialize room creation per host so the cap can't be raced
  perform pg_advisory_xact_lock(hashtextextended('room_create:' || uid::text, 0));
  if (select count(*) from public.rooms r
       where r.host_id = uid and r.status <> 'decided' and r.expires_at > now()) >= 3 then
    raise exception 'too many active rooms' using errcode = 'P0001';
  end if;
  loop
    attempt := attempt + 1;
    new_code := '';
    for i in 1..4 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    begin
      insert into public.rooms (code, host_id, settings, status)
      values (new_code, uid, coalesce(p_settings, '{}'::jsonb), 'lobby')
      returning public.rooms.id into new_id;
      exit;
    exception when unique_violation then
      if attempt >= 10 then
        raise;
      end if;
    end;
  end loop;
  insert into public.room_members (room_id, user_id, nickname) values (new_id, uid, p_nickname);
  return query select new_id, new_code;
end $$;
revoke execute on function public.room_create(jsonb, text) from public, anon;
grant execute on function public.room_create(jsonb, text) to authenticated;

-- 3. Hosts may change settings only; status/winner move via triggers, RPCs or service role
revoke update on public.rooms from authenticated;
grant update (settings) on public.rooms to authenticated;

-- 4. Swipes and votes must target a movie in the room's deck -------------------
drop policy "room_swipes: insert own while swiping" on public.room_swipes;
create policy "room_swipes: insert own while swiping" on public.room_swipes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'swiping'
    and exists (select 1 from public.room_deck d
                 where d.room_id = room_swipes.room_id and d.tmdb_id = room_swipes.tmdb_id)
  );

drop policy "room_votes: insert own while voting" on public.room_votes;
create policy "room_votes: insert own while voting" on public.room_votes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and private.is_room_member(room_id)
    and private.room_status_of(room_id) = 'voting'
    and exists (select 1 from public.room_deck d
                 where d.room_id = room_votes.room_id and d.tmdb_id = room_votes.tmdb_id)
  );

-- 5. Only the host starts the vote, and only from swiping ----------------------
create or replace function public.room_start_vote(p_room_id uuid)
returns table (tmdb_id integer, yes_count integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare r_host uuid; r_status public.room_status;
begin
  select host_id, status into r_host, r_status from public.rooms where id = p_room_id for update;
  if r_host is null or r_host <> (select auth.uid()) then
    raise exception 'only the host can start the vote' using errcode = '42501';
  end if;
  if r_status <> 'swiping' then
    raise exception 'room is not swiping' using errcode = 'P0001';
  end if;
  update public.rooms set status = 'voting' where id = p_room_id;
  return query
    select d.tmdb_id, (count(s.user_id) filter (where s.yes))::integer as yes_count
      from public.room_deck d
      left join public.room_swipes s on s.room_id = d.room_id and s.tmdb_id = d.tmdb_id
     where d.room_id = p_room_id
     group by d.tmdb_id, d.position
     order by yes_count desc, d.position asc
     limit 3;
end $$;

-- 6. merge_guest also carries over the guest's region and Letterboxd username --------
create or replace function public.merge_guest(p_guest uuid, p_user uuid) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.ratings (user_id, tmdb_id, rating, liked, source, updated_at)
    select p_user, tmdb_id, rating, liked, source, updated_at from public.ratings where user_id = p_guest
    on conflict (user_id, tmdb_id) do nothing;
  insert into public.watches (user_id, tmdb_id, watched_at, source, external_id)
    select p_user, tmdb_id, watched_at, source, external_id from public.watches where user_id = p_guest
    on conflict (user_id, source, external_id) do nothing;
  insert into public.watchlist (user_id, tmdb_id, added_at, source)
    select p_user, tmdb_id, added_at, source from public.watchlist where user_id = p_guest
    on conflict (user_id, tmdb_id) do nothing;
  update public.recommendations set user_id = p_user where user_id = p_guest;
  update public.rooms set host_id = p_user where host_id = p_guest;
  insert into public.room_members (room_id, user_id, nickname, joined_at)
    select room_id, p_user, nickname, joined_at from public.room_members where user_id = p_guest
    on conflict (room_id, user_id) do nothing;
  insert into public.room_swipes (room_id, user_id, tmdb_id, yes)
    select room_id, p_user, tmdb_id, yes from public.room_swipes where user_id = p_guest
    on conflict (room_id, user_id, tmdb_id) do nothing;
  insert into public.room_votes (room_id, user_id, tmdb_id)
    select room_id, p_user, tmdb_id from public.room_votes where user_id = p_guest
    on conflict (room_id, user_id) do nothing;
  update public.profiles u
     set region = case when u.region is null or u.region = 'US' then g.region else u.region end,
         letterboxd_username = coalesce(u.letterboxd_username, g.letterboxd_username)
    from public.profiles g
   where u.id = p_user and g.id = p_guest;
end $$;
revoke execute on function public.merge_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_guest(uuid, uuid) to service_role;

-- 7. private.* is not client-callable, except the helpers RLS policies use ------
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_room_member(uuid) to authenticated;
grant execute on function private.room_status_of(uuid) to authenticated;
