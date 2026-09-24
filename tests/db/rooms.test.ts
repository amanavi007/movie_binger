import { describe, expect, it } from "vitest";
import { Client as PgClient } from "pg";
import { admin, newUser, sql, type TestUser } from "./helpers";

async function createRoom(host: TestUser) {
  const { data, error } = await host.client.rpc("room_create", { p_settings: { mood: "chill" }, p_nickname: "p0" });
  if (error) throw error;
  const [row] = data ?? [];
  if (!row) throw new Error("room_create returned no row");
  return row;
}

async function roomWith(n: number) {
  const users: TestUser[] = [];
  for (let i = 0; i < n; i++) users.push(await newUser());
  const [host] = users;
  const { id, code } = await createRoom(host);
  expect(code).toMatch(/^[A-HJ-NP-Z]{4}$/);
  const { data: room, error } = await host.client.from("rooms").select("*").eq("id", id).single();
  if (error) throw error;
  for (const [i, u] of users.entries()) {
    const j = await u.client.rpc("room_join", { p_code: code.toLowerCase(), p_nickname: `p${i}` });
    if (j.error) throw j.error;
    expect(j.data).toBe(room.id);
  }
  await admin().from("room_deck").insert([101, 102, 103, 104].map((tmdb_id, position) => ({ room_id: room.id, position, tmdb_id })));
  await admin().from("rooms").update({ status: "swiping" }).eq("id", room.id);
  return { room, users };
}

/** A raw pg connection inside an open transaction, acting as `userId` under RLS. */
async function pgAs(userId: string) {
  const c = new PgClient({ connectionString: process.env.SUPABASE_DB_URL });
  await c.connect();
  await c.query("begin");
  await c.query("set local role authenticated");
  await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated" })]);
  return c;
}

/**
 * Runs `stmt` ($1 room, $2 user, $3 tmdb_id) for both users in overlapping transactions:
 * A inserts, B inserts before A commits (B may block on A's room lock), then both commit.
 */
async function concurrently(stmt: string, roomId: string, a: TestUser, b: TestUser, tmdbId: number) {
  const ca = await pgAs(a.id);
  const cb = await pgAs(b.id);
  try {
    await ca.query(stmt, [roomId, a.id, tmdbId]);
    const bInsert = cb.query(stmt, [roomId, b.id, tmdbId]);
    await new Promise((r) => setTimeout(r, 100));
    await ca.query("commit");
    await bInsert;
    await cb.query("commit");
  } finally {
    await ca.end();
    await cb.end();
  }
}

async function roomState(roomId: string) {
  const { data } = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", roomId).single();
  return data;
}

describe("rooms", () => {
  it("only members can see a room and its members", async () => {
    const { room } = await roomWith(2);
    const outsider = await newUser();
    const r = await outsider.client.from("rooms").select("*").eq("id", room.id);
    expect(r.data).toEqual([]);
    const m = await outsider.client.from("room_members").select("*").eq("room_id", room.id);
    expect(m.data).toEqual([]);
  });

  it("room_create makes the caller host and first member of a lobby room", async () => {
    const host = await newUser();
    const { id } = await createRoom(host);
    const { data: room } = await host.client.from("rooms").select("host_id,status,settings").eq("id", id).single();
    expect(room).toEqual({ host_id: host.id, status: "lobby", settings: { mood: "chill" } });
    const { data: members } = await host.client.from("room_members").select("user_id,nickname").eq("room_id", id);
    expect(members).toEqual([{ user_id: host.id, nickname: "p0" }]);
  });

  it("room_create caps a host at 3 active rooms", async () => {
    const host = await newUser();
    for (let i = 0; i < 3; i++) await createRoom(host);
    const fourth = await host.client.rpc("room_create", { p_settings: {}, p_nickname: "h" });
    expect(fourth.error?.code).toBe("P0001");
    expect(fourth.error?.message).toBe("too many active rooms");
  });

  it("decided and expired rooms don't count toward the cap", async () => {
    const host = await newUser();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) ids.push((await createRoom(host)).id);
    await admin().from("rooms").update({ status: "decided" }).eq("id", ids[0]);
    await admin().from("rooms").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", ids[1]);
    const more = await host.client.rpc("room_create", { p_settings: {}, p_nickname: "h" });
    expect(more.error).toBeNull();
  });

  it("clients cannot insert rooms directly", async () => {
    const u = await newUser();
    const { error } = await u.client.from("rooms").insert({ code: "ABCD", host_id: u.id });
    expect(error).not.toBeNull();
  });

  it("the host can update settings but not status or winner", async () => {
    const { room, users: [host] } = await roomWith(2);
    const ok = await host.client.from("rooms").update({ settings: { mood: "loud" } }).eq("id", room.id);
    expect(ok.error).toBeNull();
    const status = await host.client.from("rooms").update({ status: "decided" }).eq("id", room.id);
    expect(status.error).not.toBeNull();
    const winner = await host.client.from("rooms").update({ winner_tmdb_id: 101 }).eq("id", room.id);
    expect(winner.error).not.toBeNull();
    const { data } = await admin().from("rooms").select("status,winner_tmdb_id,settings").eq("id", room.id).single();
    expect(data).toEqual({ status: "swiping", winner_tmdb_id: null, settings: { mood: "loud" } });
  });

  it("room_join rejects unknown codes", async () => {
    const u = await newUser();
    const { error } = await u.client.rpc("room_join", { p_code: "ZZZZ", p_nickname: "x" });
    expect(error).not.toBeNull();
  });

  it("swipes are private: members cannot read each other's swipes", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await a.client.from("room_swipes").insert({ room_id: room.id, user_id: a.id, tmdb_id: 101, yes: false });
    const seen = await b.client.from("room_swipes").select("*").eq("room_id", room.id);
    expect(seen.data).toEqual([]);
  });

  it("rejects a swipe for a movie that isn't in the deck", async () => {
    const { room, users: [a] } = await roomWith(2);
    const { error } = await a.client.from("room_swipes").insert({ room_id: room.id, user_id: a.id, tmdb_id: 999, yes: true });
    expect(error).not.toBeNull();
  });

  it("room_progress returns counts only", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await a.client.from("room_swipes").insert([
      { room_id: room.id, user_id: a.id, tmdb_id: 101, yes: true },
      { room_id: room.id, user_id: a.id, tmdb_id: 102, yes: false },
    ]);
    const { data } = await b.client.rpc("room_progress", { p_room_id: room.id });
    const rows = (data ?? []).sort((x, y) => x.nickname.localeCompare(y.nickname));
    expect(rows).toEqual([
      { user_id: a.id, nickname: "p0", swiped: 2 },
      { user_id: b.id, nickname: "p1", swiped: 0 },
    ]);
    expect(Object.keys(rows[0])).not.toContain("yes");
  });

  it("a unanimous yes decides the room", async () => {
    const { room, users } = await roomWith(3);
    for (const u of users) {
      await u.client.from("room_swipes").insert({ room_id: room.id, user_id: u.id, tmdb_id: 103, yes: true });
    }
    expect(await roomState(room.id)).toEqual({ status: "decided", winner_tmdb_id: 103 });
  });

  it("two simultaneous final yes swipes still decide the room", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await concurrently(
      "insert into public.room_swipes (room_id, user_id, tmdb_id, yes) values ($1, $2, $3, true)",
      room.id, a, b, 102,
    );
    expect(await roomState(room.id)).toEqual({ status: "decided", winner_tmdb_id: 102 });
  });

  it("room_start_vote is host-only and needs a swiping room", async () => {
    const { room, users: [host, other] } = await roomWith(2);
    const notHost = await other.client.rpc("room_start_vote", { p_room_id: room.id });
    expect(notHost.error?.code).toBe("42501");

    const lobbyHost = await newUser();
    const lobby = await createRoom(lobbyHost);
    const notSwiping = await lobbyHost.client.rpc("room_start_vote", { p_room_id: lobby.id });
    expect(notSwiping.error?.code).toBe("P0001");
    expect(notSwiping.error?.message).toBe("room is not swiping");

    expect((await roomState(room.id))?.status).toBe("swiping");
    const ok = await host.client.rpc("room_start_vote", { p_room_id: room.id });
    expect(ok.error).toBeNull();
    expect((await roomState(room.id))?.status).toBe("voting");
  });

  it("no match -> vote -> tiebreak by yes-count then deck position", async () => {
    const { room, users: [a, b, c] } = await roomWith(3);
    const swipe = (u: TestUser, tmdb_id: number, yes: boolean) =>
      u.client.from("room_swipes").insert({ room_id: room.id, user_id: u.id, tmdb_id, yes });
    // 101: 2 yes, 102: 2 yes, 103: 1 yes, 104: 0 yes
    await swipe(a, 101, true); await swipe(b, 101, true); await swipe(c, 101, false);
    await swipe(a, 102, true); await swipe(b, 102, false); await swipe(c, 102, true);
    await swipe(a, 103, false); await swipe(b, 103, true); await swipe(c, 103, false);
    const top = await a.client.rpc("room_start_vote", { p_room_id: room.id });
    expect(top.data?.map((r) => r.tmdb_id)).toEqual([101, 102, 103]);
    // vote 102, 101, 103 -> 1 vote each; tiebreak yes-count (101=102=2) then position -> 101
    await a.client.from("room_votes").insert({ room_id: room.id, user_id: a.id, tmdb_id: 102 });
    await b.client.from("room_votes").insert({ room_id: room.id, user_id: b.id, tmdb_id: 101 });
    expect((await roomState(room.id))?.status).toBe("voting");
    await c.client.from("room_votes").insert({ room_id: room.id, user_id: c.id, tmdb_id: 103 });
    expect(await roomState(room.id)).toEqual({ status: "decided", winner_tmdb_id: 101 });
  });

  it("rejects a vote for a movie that isn't in the deck", async () => {
    const { room, users: [host] } = await roomWith(2);
    await host.client.rpc("room_start_vote", { p_room_id: room.id });
    const { error } = await host.client.from("room_votes").insert({ room_id: room.id, user_id: host.id, tmdb_id: 999 });
    expect(error).not.toBeNull();
  });

  it("two simultaneous final votes still decide the room", async () => {
    const { room, users: [a, b] } = await roomWith(2);
    await a.client.rpc("room_start_vote", { p_room_id: room.id });
    await concurrently(
      "insert into public.room_votes (room_id, user_id, tmdb_id) values ($1, $2, $3)",
      room.id, a, b, 104,
    );
    expect(await roomState(room.id)).toEqual({ status: "decided", winner_tmdb_id: 104 });
  });

  it("only the host can close a vote early", async () => {
    const { room, users: [host, other] } = await roomWith(2);
    await host.client.rpc("room_start_vote", { p_room_id: room.id });
    await other.client.from("room_votes").insert({ room_id: room.id, user_id: other.id, tmdb_id: 104 });
    const denied = await other.client.rpc("room_close_vote", { p_room_id: room.id });
    expect(denied.error).not.toBeNull();
    await host.client.rpc("room_close_vote", { p_room_id: room.id });
    expect(await roomState(room.id)).toEqual({ status: "decided", winner_tmdb_id: 104 });
  });

  it("clients can execute only the private functions RLS policies call", async () => {
    const rows = await sql<{ fn: string; authenticated: boolean; anon: boolean }>(
      `select p.oid::regprocedure::text as fn,
              has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
              has_function_privilege('anon', p.oid, 'execute') as anon
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'private' order by 1`,
    );
    expect(rows.filter((r) => r.anon)).toEqual([]);
    expect(rows.filter((r) => r.authenticated).map((r) => r.fn)).toEqual([
      "private.is_room_member(uuid)",
      "private.room_status_of(uuid)",
    ]);
  });
});
