import { describe, expect, it } from "vitest";
import type { GetTasteProfile } from "@/lib/contracts/taste";
import { admin, newUser } from "../db/helpers";

/**
 * Reusable contract suite for GetTasteProfile. Needs the local Supabase stack (db vitest project).
 * `getImpl` is called inside each test, so it may build the implementation lazily.
 */
export function describeTasteContract(getImpl: () => GetTasteProfile) {
  describe("contract: getTasteProfile", () => {
    it("reflects ratings and watches", async () => {
      const u = await newUser();
      await admin().from("ratings").insert([
        { user_id: u.id, tmdb_id: 90000001, rating: 5 },
        { user_id: u.id, tmdb_id: 90000002, rating: 1.5 },
      ]);
      await admin().from("watches").insert({ user_id: u.id, tmdb_id: 90000003, watched_at: "2026-09-01" });
      const p = await getImpl()(u.id);
      expect(p.userId).toBe(u.id);
      expect(p.ratedCount).toBe(2);
      expect(p.loved).toContain(90000001);
      expect(p.disliked).toContain(90000002);
      for (const id of [90000001, 90000002, 90000003]) expect(p.watched.has(id)).toBe(true);
      for (const w of [...p.topGenres, ...p.topKeywords, ...p.topPeople]) {
        expect(w.weight).toBeGreaterThanOrEqual(-1);
        expect(w.weight).toBeLessThanOrEqual(1);
      }
    });

    it("returns an empty profile for a new user", async () => {
      const u = await newUser();
      const p = await getImpl()(u.id);
      expect(p).toMatchObject({ ratedCount: 0, loved: [], disliked: [] });
      expect(p.watched.size).toBe(0);
    });
  });
}
