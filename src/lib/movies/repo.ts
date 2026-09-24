import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MovieRepo } from "./service";

// Postgres/PostgREST `in` filters get unwieldy past a few hundred values; batch to stay safe.
const GET_MANY_BATCH_SIZE = 150;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function supabaseMovieRepo(db: SupabaseClient<Database>): MovieRepo {
  return {
    async getMany(ids) {
      if (ids.length === 0) return [];
      const batches = await Promise.all(
        chunk(ids, GET_MANY_BATCH_SIZE).map(async (batch) => {
          const { data, error } = await db.from("movies").select("*").in("tmdb_id", batch);
          if (error) throw error;
          return data;
        }),
      );
      return batches.flat();
    },
    async upsert(rows) {
      const { error } = await db.from("movies").upsert(rows);
      if (error) throw error;
    },
  };
}
