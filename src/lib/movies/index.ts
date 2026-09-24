import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createTmdb, type Tmdb } from "@/lib/tmdb/client";
import { createOmdb } from "@/lib/omdb";
import { env } from "@/lib/env";
import { supabaseMovieRepo } from "./repo";
import { createMovieService } from "./service";
import type { MovieService } from "@/lib/contracts/movies";

export { createMovieService, rowToMovie, type MovieRepo } from "./service";

let tmdbInstance: Tmdb | undefined;
let serviceInstance: MovieService | undefined;

export function tmdb(): Tmdb {
  tmdbInstance ??= createTmdb({ apiKey: env.tmdbKey(), baseUrl: env.tmdbBaseUrl() });
  return tmdbInstance;
}

export function movieService(): MovieService {
  serviceInstance ??= createMovieService({
    repo: supabaseMovieRepo(createSupabaseAdmin()),
    tmdb: tmdb(),
    omdb: createOmdb({ apiKey: env.omdbKey() }),
  });
  return serviceInstance;
}
