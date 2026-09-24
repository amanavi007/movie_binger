import { describe, expect, it } from "vitest";
import { computeBasicTasteProfile, type RatedFilm } from "./taste";

const film = (genres: string[], directors: string[] = []) => ({ genres, keywords: [], directors, topCast: [] });

describe("computeBasicTasteProfile", () => {
  const rated: RatedFilm[] = [
    { tmdbId: 1, rating: 5, liked: false, updatedAt: "2026-09-01", movie: film(["Sci-Fi"], ["Villeneuve"]) },
    { tmdbId: 2, rating: 4.5, liked: false, updatedAt: "2026-09-03", movie: film(["Sci-Fi", "Drama"]) },
    { tmdbId: 3, rating: 1, liked: false, updatedAt: "2026-09-02", movie: film(["Horror"]) },
    { tmdbId: 4, rating: 3, liked: true, updatedAt: "2026-08-01", movie: film(["Drama"]) },
  ];
  const p = computeBasicTasteProfile("u", rated, [9]);

  it("weights genres by (rating-3)/2 (+0.25 if liked), averaged and clamped", () => {
    expect(p.topGenres[0]).toEqual({ name: "Sci-Fi", weight: 0.875 });
    expect(p.topGenres.find((g) => g.name === "Horror")?.weight).toBe(-1);
    expect(p.topGenres.every((g) => g.weight >= -1 && g.weight <= 1)).toBe(true);
    expect(p.topPeople).toEqual([{ name: "Villeneuve", weight: 1 }]);
  });

  it("builds loved/disliked (recent first) and watched", () => {
    expect(p.loved).toEqual([2, 1, 4]);
    expect(p.disliked).toEqual([3]);
    expect([...p.watched].sort()).toEqual([1, 2, 3, 4, 9]);
    expect(p.ratedCount).toBe(4);
  });

  it("handles an empty history", () => {
    expect(computeBasicTasteProfile("u", [], [])).toMatchObject({ ratedCount: 0, topGenres: [], loved: [], disliked: [] });
  });
});
