import { describe, expect, it } from "vitest";
import { outboxRowsFor } from "./events";

describe("outboxRowsFor", () => {
  const e = { type: "rating_set", userId: "u1", tmdbId: 603, rating: 4.5, liked: true } as const;

  it("queues one row per active provider", () => {
    expect(outboxRowsFor(e, "app", ["trakt", "simkl"])).toEqual([
      { user_id: "u1", provider: "trakt", action: "rating_set", payload: { tmdbId: 603, rating: 4.5, liked: true } },
      { user_id: "u1", provider: "simkl", action: "rating_set", payload: { tmdbId: 603, rating: 4.5, liked: true } },
    ]);
  });

  it("never echoes an event back to the provider it came from", () => {
    expect(outboxRowsFor(e, "trakt", ["trakt", "simkl"]).map((r) => r.provider)).toEqual(["simkl"]);
  });

  it("maps watched and watchlist payloads", () => {
    expect(outboxRowsFor({ type: "watched", userId: "u", tmdbId: 1, watchedAt: "2026-09-01" }, "app", ["simkl"])[0].payload)
      .toEqual({ tmdbId: 1, watchedAt: "2026-09-01" });
    expect(outboxRowsFor({ type: "watchlist_remove", userId: "u", tmdbId: 2 }, "letterboxd", ["trakt"])[0])
      .toMatchObject({ action: "watchlist_remove", payload: { tmdbId: 2 } });
  });
});
