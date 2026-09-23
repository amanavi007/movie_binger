import { describe, expect, it } from "vitest";
import { admin, newUser, type TestUser } from "./helpers";

let codeSeq = 0;
function nextCode() {
  const n = (Date.now() + codeSeq++) % 456976; // 26^4
  return [3, 2, 1, 0].map((p) => String.fromCharCode(65 + (Math.floor(n / 26 ** p) % 26))).join("");
}

async function roomWith(n: number) {
  const users: TestUser[] = [];
  for (let i = 0; i < n; i++) users.push(await newUser());
  const [host] = users;
  const code = nextCode();
  const { data: room, error } = await host.client
    .from("rooms").insert({ code, host_id: host.id, settings: { mood: "chill" } }).select().single();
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

describe("rooms", () => {
  it("only members can see a room and its members", async () => {
    const { room } = await roomWith(2);
    const outsider = await newUser();
    const r = await outsider.client.from("rooms").select("*").eq("id", room.id);
    expect(r.data).toEqual([]);
    const m = await outsider.client.from("room_members").select("*").eq("room_id", room.id);
    expect(m.data).toEqual([]);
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
    const { data } = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(data).toEqual({ status: "decided", winner_tmdb_id: 103 });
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
    let r = await admin().from("rooms").select("status").eq("id", room.id).single();
    expect(r.data?.status).toBe("voting");
    await c.client.from("room_votes").insert({ room_id: room.id, user_id: c.id, tmdb_id: 103 });
    r = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(r.data).toEqual({ status: "decided", winner_tmdb_id: 101 });
  });

  it("only the host can close a vote early", async () => {
    const { room, users: [host, other] } = await roomWith(2);
    await host.client.rpc("room_start_vote", { p_room_id: room.id });
    await other.client.from("room_votes").insert({ room_id: room.id, user_id: other.id, tmdb_id: 104 });
    const denied = await other.client.rpc("room_close_vote", { p_room_id: room.id });
    expect(denied.error).not.toBeNull();
    await host.client.rpc("room_close_vote", { p_room_id: room.id });
    const r = await admin().from("rooms").select("status,winner_tmdb_id").eq("id", room.id).single();
    expect(r.data).toEqual({ status: "decided", winner_tmdb_id: 104 });
  });
});
