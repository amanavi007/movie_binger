import { ApiError } from "@/lib/errors";
import type { Tmdb } from "@/lib/tmdb/client";
import type { Mood, Recommend, RecommendRequest } from "../recommend";
import type { Movie, MovieService } from "../movies";
import type { GetTasteProfile } from "../taste";

export const MOOD_CONFIG: Record<Mood, { genres: number[]; vibe: string; sortBy: string }> = {
  chill: { genres: [35, 18, 10749, 16, 10751], vibe: "soft, comforting", sortBy: "vote_average.desc" },
  intense: { genres: [28, 53, 80, 9648, 27], vibe: "high-tension", sortBy: "popularity.desc" },
  funny: { genres: [35, 16, 10751], vibe: "lighthearted", sortBy: "popularity.desc" },
  emotional: { genres: [18, 10749, 10402, 36], vibe: "tender, dramatic", sortBy: "vote_average.desc" },
  surprise: { genres: [12, 14, 878, 9648, 27, 37, 99], vibe: "unexpected", sortBy: "popularity.desc" },
};

function discoverParams(req: RecommendRequest, mood: Mood): Record<string, string> {
  const cfg = MOOD_CONFIG[mood];
  const p: Record<string, string> = {
    "vote_count.gte": "50",
    sort_by: cfg.sortBy,
    with_genres: cfg.genres.join("|"), // "|" = any of these genres
  };
  if (req.runtime === "short") p["with_runtime.lte"] = "105";
  if (req.runtime === "long") p["with_runtime.gte"] = "120";
  if (req.decade) {
    p["primary_release_date.gte"] = `${req.decade}-01-01`;
    p["primary_release_date.lte"] = `${req.decade + 9}-12-31`;
  }
  if (req.streamableOnly) {
    p.watch_region = req.region;
    p.with_watch_monetization_types = "flatrate";
  }
  return p;
}

function passes(m: Movie, req: RecommendRequest): boolean {
  if (req.runtime === "short" && m.runtime && m.runtime > 105) return false;
  if (req.runtime === "long" && m.runtime && m.runtime < 120) return false;
  if (req.decade && m.year && (m.year < req.decade || m.year > req.decade + 9)) return false;
  if (req.streamableOnly && !m.providers.some((p) => p.type === "stream")) return false;
  return true;
}

type Deps = { tmdb: Pick<Tmdb, "discover" | "recommendations">; movies: MovieService; taste: GetTasteProfile };

/** Wave 0 reference recommender (no LLM). W1-recommender replaces it. */
export function createFallbackRecommend({ tmdb, movies, taste }: Deps): Recommend {
  return async (req) => {
    if (!req.mood && !req.vibeText?.trim()) {
      throw new ApiError("invalid_request", "Pick a mood or describe a vibe.", 400);
    }
    const mood = req.mood ?? "surprise";
    const profiles = await Promise.all(req.userIds.map((id) => taste(id)));
    const excluded = new Set([...(req.excludeIds ?? []), ...profiles.flatMap((p) => [...p.watched])]);

    const params = discoverParams(req, mood);
    const [p1, p2, seeded] = await Promise.all([
      tmdb.discover({ ...params, page: "1" }),
      tmdb.discover({ ...params, page: "2" }),
      req.seedTmdbId ? tmdb.recommendations(req.seedTmdbId) : Promise.resolve({ results: [] }),
    ]);
    const ids = [...new Set([...seeded.results, ...p1.results, ...p2.results].map((r) => r.id))]
      .filter((id) => !excluded.has(id))
      .slice(0, Math.max(req.count * 3, 20));

    const vibe = MOOD_CONFIG[mood].vibe;
    return (await movies.getMovies(ids, req.region))
      .filter((m) => passes(m, req))
      .slice(0, req.count)
      .map((movie) => ({ movie, reason: `A ${vibe} pick for tonight.`, source: "fallback" as const }));
  };
}
