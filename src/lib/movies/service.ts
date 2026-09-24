import type { Json } from "@/lib/supabase/database.types";
import type { Movie, MovieService, WatchProvider } from "@/lib/contracts/movies";
import type { Tmdb } from "@/lib/tmdb/client";
import type { Omdb } from "@/lib/omdb";
import { detailsToRow, type MovieRow } from "@/lib/tmdb/map";

export interface MovieRepo {
  getMany(ids: number[]): Promise<MovieRow[]>;
  upsert(rows: MovieRow[]): Promise<void>;
}

const DAY = 86_400_000;
export const DETAILS_TTL = 30 * DAY;
export const PROVIDERS_TTL = 3 * DAY;

// Small in-file concurrency limiter so a big getMovies() call doesn't fan out unbounded TMDB
// requests. No dependency: a fixed pool of workers pulls the next index off a shared cursor.
const MAX_REFRESH_CONCURRENCY = 6;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    for (let i = next++; i < items.length; i = next++) {
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const stringList = (j: Json | null): string[] =>
  Array.isArray(j) ? j.filter((x): x is string => typeof x === "string") : [];

export function rowToMovie(row: MovieRow, region: string): Movie {
  const providers = (row.providers as Record<string, WatchProvider[]> | null)?.[region] ?? [];
  return {
    tmdbId: row.tmdb_id,
    imdbId: row.imdb_id ?? undefined,
    title: row.title,
    year: row.year ?? undefined,
    runtime: row.runtime ?? undefined,
    overview: row.overview ?? undefined,
    genres: stringList(row.genres),
    keywords: stringList(row.keywords),
    directors: stringList(row.directors),
    topCast: stringList(row.top_cast),
    posterPath: row.poster_path ?? undefined,
    backdropPath: row.backdrop_path ?? undefined,
    trailerKey: row.trailer_key ?? undefined,
    rtScore: row.rt_score ?? undefined,
    providers,
  };
}

type Deps = { repo: MovieRepo; tmdb: Pick<Tmdb, "details">; omdb: Omdb; now?: () => Date };

export function createMovieService({ repo, tmdb, omdb, now = () => new Date() }: Deps): MovieService {
  const age = (iso: string | null, t: number) => (iso ? t - Date.parse(iso) : Infinity);

  async function getMovies(ids: number[], region: string): Promise<Movie[]> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return [];
    const cached = new Map((await repo.getMany(unique)).map((r) => [r.tmdb_id, r]));
    const t = now().getTime();

    const toRefresh = unique.filter((id) => {
      const r = cached.get(id);
      return !r || age(r.details_fetched_at, t) > DETAILS_TTL || age(r.providers_fetched_at, t) > PROVIDERS_TTL;
    });

    const refreshed = await mapWithConcurrency(
      toRefresh,
      MAX_REFRESH_CONCURRENCY,
      async (id): Promise<MovieRow | null> => {
        try {
          const prev = cached.get(id);
          const row = detailsToRow(await tmdb.details(id), now());
          const detailsFresh = prev && age(prev.details_fetched_at, t) <= DETAILS_TTL;
          if (detailsFresh) {
            row.rt_score = prev.rt_score;
            row.details_fetched_at = prev.details_fetched_at;
          } else if (row.imdb_id) {
            row.rt_score = (await omdb.rtScore(row.imdb_id)) ?? prev?.rt_score ?? null;
          }
          return row;
        } catch (e) {
          console.warn(`movies: refresh failed for ${id}; using cache if present`, e);
          return null;
        }
      },
    );

    const good = refreshed.filter((r): r is MovieRow => r !== null);
    if (good.length > 0) {
      await repo.upsert(good);
      good.forEach((r) => cached.set(r.tmdb_id, r));
    }
    return unique.flatMap((id) => {
      const r = cached.get(id);
      return r ? [rowToMovie(r, region)] : [];
    });
  }

  return {
    getMovies,
    getMovie: async (id, region) => (await getMovies([id], region))[0] ?? null,
  };
}
