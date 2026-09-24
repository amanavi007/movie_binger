create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Settings read by cron jobs. Set per environment:
--   insert into private.app_config values ('app_url','https://…'),('cron_secret','…')
--   on conflict (key) do update set value = excluded.value;
create table private.app_config (key text primary key, value text not null);
insert into private.app_config (key, value) values
  ('app_url', 'http://host.docker.internal:3000'),
  ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex'));  -- random per environment; replace with the real CRON_SECRET

create function private.call_app(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare base text; secret text;
begin
  select value into base from private.app_config where key = 'app_url';
  select value into secret from private.app_config where key = 'cron_secret';
  perform net.http_post(
    url := base || p_path,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
end $$;
revoke execute on function private.call_app(text) from public, anon, authenticated;

select cron.schedule('mb-sync', '0 */6 * * *', $$ select private.call_app('/api/integrations/cron/sync') $$);
select cron.schedule('mb-outbox', '*/5 * * * *', $$ select private.call_app('/api/integrations/cron/outbox') $$);
select cron.schedule('mb-room-cleanup', '7 * * * *', $$ delete from public.rooms where expires_at < now() $$);

-- Guest -> permanent account merge. Called only from the auth callback with the service role.
-- The permanent account wins on conflicts. The caller deletes the guest auth user afterwards
-- (which cascades any leftover guest rows).
create function public.merge_guest(p_guest uuid, p_user uuid) returns void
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
end $$;
revoke execute on function public.merge_guest(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_guest(uuid, uuid) to service_role;
