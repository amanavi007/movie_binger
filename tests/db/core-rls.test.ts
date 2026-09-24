import { describe, expect, it } from "vitest";
import { admin, newGuest, newUser, sql } from "./helpers";

describe("core schema + RLS", () => {
  it("creates a profile for new users and marks guests", async () => {
    const u = await newUser();
    const g = await newGuest();
    const { data } = await admin().from("profiles").select("id,is_guest,region").in("id", [u.id, g.id]);
    const byId = Object.fromEntries((data ?? []).map((p) => [p.id, p]));
    expect(byId[u.id]).toMatchObject({ is_guest: false, region: "US" });
    expect(byId[g.id]).toMatchObject({ is_guest: true });
  });

  it("lets a user manage only their own ratings", async () => {
    const a = await newUser();
    const b = await newUser();
    const ins = await a.client.from("ratings").insert({ user_id: a.id, tmdb_id: 603, rating: 4.5 });
    expect(ins.error).toBeNull();
    const asB = await b.client.from("ratings").select("*").eq("user_id", a.id);
    expect(asB.data).toEqual([]);
    const forge = await b.client.from("ratings").insert({ user_id: a.id, tmdb_id: 604, rating: 3 });
    expect(forge.error).not.toBeNull();
  });

  it("rejects ratings that are not half-steps in 0.5..5", async () => {
    const a = await newUser();
    for (const [i, rating] of [0, 0.3, 5.5, 2.25].entries()) {
      const { error } = await a.client.from("ratings").insert({ user_id: a.id, tmdb_id: 700 + i, rating });
      expect(error, `rating ${rating}`).not.toBeNull();
    }
  });

  it("isolates watches, watchlist, recommendations", async () => {
    const a = await newUser();
    const b = await newUser();
    await a.client.from("watches").insert({ user_id: a.id, tmdb_id: 1, watched_at: "2026-09-01" });
    await a.client.from("watchlist").insert({ user_id: a.id, tmdb_id: 2 });
    await a.client.from("recommendations").insert({ user_id: a.id, tmdb_id: 3, reason: "x", context: {} });
    for (const table of ["watches", "watchlist", "recommendations"] as const) {
      const { data } = await b.client.from(table).select("*").eq("user_id", a.id);
      expect(data, table).toEqual([]);
    }
  });

  it("hides connections and sync_outbox from clients entirely", async () => {
    const a = await newUser();
    await admin().from("connections").insert({ user_id: a.id, provider: "trakt", access_token: "secret" });
    const { data } = await a.client.from("connections").select("*");
    expect(data).toEqual([]);
    const write = await a.client.from("sync_outbox").insert({ user_id: a.id, provider: "trakt", action: "watched", payload: {} });
    expect(write.error).not.toBeNull();
  });

  it("lets everyone read movies but only the service role write them", async () => {
    const a = await newUser();
    const w = await a.client.from("movies").insert({ tmdb_id: 42, title: "Nope" });
    expect(w.error).not.toBeNull();
    await admin().from("movies").upsert({ tmdb_id: 43, title: "Yes" });
    const r = await a.client.from("movies").select("title").eq("tmdb_id", 43).single();
    expect(r.data?.title).toBe("Yes");
  });

  it("blocks a guest from self-upgrading is_guest but allows editing their own profile fields", async () => {
    const g = await newGuest();
    const forge = await g.client.from("profiles").update({ is_guest: false }).eq("id", g.id);
    expect(forge.error).not.toBeNull();
    const { data: unchanged } = await admin().from("profiles").select("is_guest").eq("id", g.id).single();
    expect(unchanged?.is_guest).toBe(true);
    const ok = await g.client.from("profiles").update({ region: "GB" }).eq("id", g.id);
    expect(ok.error).toBeNull();
  });

  it("upgrades a guest's profile via the anonymous-upgrade trigger", async () => {
    const g = await newGuest();
    await sql(
      `update auth.users set is_anonymous = false, raw_user_meta_data = '{"full_name":"Pat"}' where id = $1`,
      [g.id],
    );
    const { data } = await admin().from("profiles").select("is_guest,display_name").eq("id", g.id).single();
    expect(data?.is_guest).toBe(false);
    expect(data?.display_name).toBe("Pat");
  });
});
