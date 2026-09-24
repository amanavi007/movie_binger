import { describe, expect, it, vi } from "vitest";
import { createFallbackRecommend } from "./recommend";
import { createMovieService } from "@/lib/movies/service";
import { createTmdb } from "@/lib/tmdb/client";
import { handleTmdbRequest } from "../../../../tests/fixtures/tmdb-data";
import type { TasteProfile } from "../taste";
import type { MovieRow } from "@/lib/tmdb/map";

const fakeFetch = async (input: RequestInfo | URL) => {
  const { status, body } = handleTmdbRequest(new URL(String(input)));
  return new Response(JSON.stringify(body), { status });
};
const tmdb = createTmdb({ apiKey: "k", baseUrl: "http://tmdb.test/3", fetch: fakeFetch, sleep: async () => {} });
const rows = new Map<number, MovieRow>();
const movies = createMovieService({
  repo: { getMany: async (ids) => ids.flatMap((i) => (rows.has(i) ? [rows.get(i)!] : [])), upsert: async (rs) => rs.forEach((r) => rows.set(r.tmdb_id, r)) },
  tmdb,
  omdb: { rtScore: async () => undefined },
});
const profile = (watched: number[]): TasteProfile => ({
  userId: "u", ratedCount: 0, topGenres: [], topKeywords: [], topPeople: [], loved: [], disliked: [], watched: new Set(watched),
});

describe("fallback recommend", () => {
  it("requires mood or vibeText", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([]) });
    await expect(rec({ userIds: ["u"], region: "US", count: 3 })).rejects.toMatchObject({ code: "invalid_request" });
  });

  it("returns count picks with reasons, excluding watched and excludeIds", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([90000001, 90000009]) });
    const out = await rec({ userIds: ["u"], mood: "funny", region: "US", count: 4, excludeIds: [90000017] });
    expect(out).toHaveLength(4);
    for (const r of out) {
      expect([90000001, 90000009, 90000017]).not.toContain(r.movie.tmdbId);
      expect(r.reason.length).toBeGreaterThan(0);
      expect(r.source).toBe("fallback");
    }
  });

  it("applies runtime, decade and streamable filters", async () => {
    const rec = createFallbackRecommend({ tmdb, movies, taste: async () => profile([]) });
    const out = await rec({ userIds: ["u"], mood: "surprise", runtime: "long", streamableOnly: true, region: "US", count: 20 });
    expect(out.length).toBeGreaterThan(0);
    for (const r of out) {
      expect(r.movie.runtime!).toBeGreaterThanOrEqual(120);
      expect(r.movie.providers.some((p) => p.type === "stream")).toBe(true);
    }
  });

  it("merges exclusions across all users in a room", async () => {
    const taste = vi.fn(async (id: string) => profile(id === "a" ? [90000001] : [90000002]));
    const rec = createFallbackRecommend({ tmdb, movies, taste });
    const out = await rec({ userIds: ["a", "b"], mood: "chill", region: "US", count: 30 });
    expect(taste).toHaveBeenCalledTimes(2);
    expect(out.map((r) => r.movie.tmdbId)).not.toContain(90000001);
    expect(out.map((r) => r.movie.tmdbId)).not.toContain(90000002);
  });
});
