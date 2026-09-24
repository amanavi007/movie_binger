import { describe, expect, it } from "vitest";
import type { Recommend } from "@/lib/contracts/recommend";
import { admin, newUser } from "../db/helpers";

/**
 * Reusable contract suite for Recommend. Needs the local Supabase stack (db vitest project).
 * `getImpl` is called inside each test, so it may build the implementation lazily.
 */
export function describeRecommendContract(getImpl: () => Recommend) {
  describe("contract: recommend", () => {
    it("returns at most count well-formed picks, never watched or excluded", async () => {
      const u = await newUser();
      await admin().from("watches").insert({ user_id: u.id, tmdb_id: 90000001, watched_at: "2026-09-01" });
      const out = await getImpl()({ userIds: [u.id], mood: "chill", region: "US", count: 5, excludeIds: [90000002] });
      expect(out.length).toBeGreaterThan(0);
      expect(out.length).toBeLessThanOrEqual(5);
      const ids = out.map((r) => r.movie.tmdbId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).not.toContain(90000001);
      expect(ids).not.toContain(90000002);
      for (const r of out) {
        expect(r.movie.title).toBeTruthy();
        expect(r.reason.trim().length).toBeGreaterThan(0);
        expect(["llm", "fallback"]).toContain(r.source);
      }
    });

    it("works for vibeText without a mood", async () => {
      const u = await newUser();
      const out = await getImpl()({ userIds: [u.id], vibeText: "cozy and short", runtime: "short", region: "US", count: 3 });
      for (const r of out) if (r.movie.runtime) expect(r.movie.runtime).toBeLessThanOrEqual(105);
    });

    it("rejects requests with neither mood nor vibeText", async () => {
      const u = await newUser();
      await expect(getImpl()({ userIds: [u.id], region: "US", count: 3 })).rejects.toMatchObject({ code: "invalid_request" });
    });

    it("excludes anything any room member has watched", async () => {
      const a = await newUser();
      const b = await newUser();
      await admin().from("watches").insert({ user_id: b.id, tmdb_id: 90000003, watched_at: "2026-09-01" });
      const out = await getImpl()({ userIds: [a.id, b.id], mood: "chill", region: "US", count: 20 });
      expect(out.map((r) => r.movie.tmdbId)).not.toContain(90000003);
    });
  });
}
