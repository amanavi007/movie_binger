import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { GetTasteProfile, TasteProfile, Weighted } from "../taste";
import type { Movie, MovieService } from "../movies";

export type RatedFilm = {
  tmdbId: number;
  rating: number;
  liked: boolean;
  updatedAt: string;
  movie?: Pick<Movie, "genres" | "keywords" | "directors" | "topCast">;
};

const clamp = (n: number) => Math.max(-1, Math.min(1, n));

function top(acc: Map<string, number[]>): Weighted[] {
  return [...acc]
    .map(([name, ws]) => ({ name, weight: clamp(ws.reduce((a, b) => a + b, 0) / ws.length) }))
    .sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name))
    .slice(0, 20);
}

/** Wave 0 basic profile: plain averages, no recency decay. W1-companion replaces it. */
export function computeBasicTasteProfile(userId: string, rated: RatedFilm[], watchedIds: number[]): TasteProfile {
  const genres = new Map<string, number[]>();
  const keywords = new Map<string, number[]>();
  const people = new Map<string, number[]>();
  const add = (m: Map<string, number[]>, k: string, w: number) => m.set(k, [...(m.get(k) ?? []), w]);

  for (const r of rated) {
    if (!r.movie) continue;
    const w = (r.rating - 3) / 2 + (r.liked ? 0.25 : 0);
    r.movie.genres.forEach((g) => add(genres, g, w));
    r.movie.keywords.forEach((k) => add(keywords, k, w));
    [...r.movie.directors, ...r.movie.topCast].forEach((p) => add(people, p, w));
  }

  const recent = [...rated].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    userId,
    ratedCount: rated.length,
    topGenres: top(genres),
    topKeywords: top(keywords),
    topPeople: top(people),
    loved: recent.filter((r) => r.rating >= 4.5 || r.liked).map((r) => r.tmdbId).slice(0, 25),
    disliked: recent.filter((r) => r.rating <= 2).map((r) => r.tmdbId).slice(0, 25),
    watched: new Set([...watchedIds, ...rated.map((r) => r.tmdbId)]),
  };
}

export function createBasicTaste({ db, movies }: { db: SupabaseClient<Database>; movies: MovieService }): GetTasteProfile {
  return async (userId) => {
    const [ratings, watches] = await Promise.all([
      db.from("ratings").select("tmdb_id,rating,liked,updated_at").eq("user_id", userId),
      db.from("watches").select("tmdb_id").eq("user_id", userId),
    ]);
    if (ratings.error) throw ratings.error;
    if (watches.error) throw watches.error;
    const films = new Map((await movies.getMovies(ratings.data.map((r) => r.tmdb_id), "US")).map((m) => [m.tmdbId, m]));
    return computeBasicTasteProfile(
      userId,
      ratings.data.map((r) => ({
        tmdbId: r.tmdb_id, rating: Number(r.rating), liked: r.liked, updatedAt: r.updated_at, movie: films.get(r.tmdb_id),
      })),
      watches.data.map((w) => w.tmdb_id),
    );
  };
}
