import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MovieRepo } from "./service";

export function supabaseMovieRepo(db: SupabaseClient<Database>): MovieRepo {
  return {
    async getMany(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await db.from("movies").select("*").in("tmdb_id", ids);
      if (error) throw error;
      return data;
    },
    async upsert(rows) {
      const { error } = await db.from("movies").upsert(rows);
      if (error) throw error;
    },
  };
}
