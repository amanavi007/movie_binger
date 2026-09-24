import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { movieService, tmdb } from "@/lib/movies";
import type { GetTasteProfile } from "./taste";
import type { Recommend } from "./recommend";
import type { EmitLibraryEvent } from "./events";
import { createBasicTaste } from "./reference/taste";
import { createFallbackRecommend } from "./reference/recommend";
import { createEmitLibraryEvent } from "./reference/emit";

/**
 * The single place where cross-feature implementations are wired.
 * Wave 1: point these at your feature's implementation only on your own branch, and record the swap
 * as a Contract Change Request in your report. The Wave 2 integrator applies the swaps on revamp/main.
 */
let taste: GetTasteProfile | undefined;
let recommend: Recommend | undefined;
let emit: EmitLibraryEvent | undefined;

export const registry = {
  getTasteProfile: ((userId) => {
    taste ??= createBasicTaste({ db: createSupabaseAdmin(), movies: movieService() });
    return taste(userId);
  }) as GetTasteProfile,
  recommend: ((req) => {
    recommend ??= createFallbackRecommend({ tmdb: tmdb(), movies: movieService(), taste: registry.getTasteProfile });
    return recommend(req);
  }) as Recommend,
  emitLibraryEvent: ((e, source) => {
    emit ??= createEmitLibraryEvent({ db: createSupabaseAdmin() });
    return emit(e, source);
  }) as EmitLibraryEvent,
};
