import { describe, expect, it } from "vitest";
import { admin, newGuest, newUser, sql } from "./helpers";

describe("ops", () => {
  it("schedules the three cron jobs", async () => {
    const jobs = await sql<{ jobname: string; schedule: string }>(
      "select jobname, schedule from cron.job where jobname like 'mb-%' order by jobname",
    );
    expect(jobs).toEqual([
      { jobname: "mb-outbox", schedule: "*/5 * * * *" },
      { jobname: "mb-room-cleanup", schedule: "7 * * * *" },
      { jobname: "mb-sync", schedule: "0 */6 * * *" },
    ]);
  });

  it("merge_guest is not callable by clients", async () => {
    const u = await newUser();
    const { error } = await u.client.rpc("merge_guest", { p_guest: u.id, p_user: u.id });
    expect(error).not.toBeNull();
  });

  it("call_app is not callable by clients", async () => {
    const [authenticated] = await sql<{ has_privilege: boolean }>(
      "select has_function_privilege('authenticated', 'private.call_app(text)', 'execute') as has_privilege",
    );
    expect(authenticated.has_privilege).toBe(false);
    const [anon] = await sql<{ has_privilege: boolean }>(
      "select has_function_privilege('anon', 'private.call_app(text)', 'execute') as has_privilege",
    );
    expect(anon.has_privilege).toBe(false);
  });

  it("merge_guest moves guest data, keeping the permanent user's row on conflict", async () => {
    const guest = await newGuest();
    const user = await newUser();
    await guest.client.from("ratings").insert([
      { user_id: guest.id, tmdb_id: 1, rating: 5 },
      { user_id: guest.id, tmdb_id: 2, rating: 1 },
    ]);
    await user.client.from("ratings").insert({ user_id: user.id, tmdb_id: 2, rating: 4 });
    await guest.client.from("watchlist").insert({ user_id: guest.id, tmdb_id: 9 });
    await guest.client.from("watches").insert({ user_id: guest.id, tmdb_id: 1, watched_at: "2026-09-20" });

    const { error } = await admin().rpc("merge_guest", { p_guest: guest.id, p_user: user.id });
    expect(error).toBeNull();

    const { data: ratings } = await admin().from("ratings").select("tmdb_id,rating").eq("user_id", user.id).order("tmdb_id");
    expect(ratings).toEqual([{ tmdb_id: 1, rating: 5 }, { tmdb_id: 2, rating: 4 }]);
    const { data: wl } = await admin().from("watchlist").select("tmdb_id").eq("user_id", user.id);
    expect(wl).toEqual([{ tmdb_id: 9 }]);
    const { data: w } = await admin().from("watches").select("tmdb_id").eq("user_id", user.id);
    expect(w).toEqual([{ tmdb_id: 1 }]);
  });

  it("merge_guest fills the permanent profile's unset region and letterboxd_username from the guest", async () => {
    const guest = await newGuest();
    const user = await newUser();
    await guest.client.from("profiles").update({ region: "GB", letterboxd_username: "guesty" }).eq("id", guest.id);

    const { error } = await admin().rpc("merge_guest", { p_guest: guest.id, p_user: user.id });
    expect(error).toBeNull();

    const { data } = await admin().from("profiles").select("region,letterboxd_username").eq("id", user.id).single();
    expect(data).toEqual({ region: "GB", letterboxd_username: "guesty" });
  });

  it("merge_guest keeps the permanent profile's own region and letterboxd_username", async () => {
    const guest = await newGuest();
    const user = await newUser();
    await guest.client.from("profiles").update({ region: "GB", letterboxd_username: "guesty" }).eq("id", guest.id);
    await user.client.from("profiles").update({ region: "CA", letterboxd_username: "mine" }).eq("id", user.id);

    const { error } = await admin().rpc("merge_guest", { p_guest: guest.id, p_user: user.id });
    expect(error).toBeNull();

    const { data } = await admin().from("profiles").select("region,letterboxd_username").eq("id", user.id).single();
    expect(data).toEqual({ region: "CA", letterboxd_username: "mine" });
  });
});
