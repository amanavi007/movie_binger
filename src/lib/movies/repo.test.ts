import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MovieRow } from "@/lib/tmdb/map";
import { supabaseMovieRepo } from "./repo";

function makeRow(id: number): MovieRow {
  return {
    backdrop_path: null,
    details_fetched_at: null,
    directors: [],
    genres: [],
    imdb_id: null,
    keywords: [],
    overview: null,
    poster_path: null,
    providers: {},
    providers_fetched_at: null,
    rt_score: null,
    runtime: null,
    title: `Movie ${id}`,
    tmdb_id: id,
    top_cast: [],
    trailer_key: null,
    year: null,
  };
}

function fakeDb() {
  const inCalls: number[][] = [];
  const client = {
    from: () => ({
      select: () => ({
        in: (_col: string, ids: number[]) => {
          inCalls.push(ids);
          return Promise.resolve({ data: ids.map(makeRow), error: null });
        },
      }),
    }),
  } as unknown as SupabaseClient<Database>;
  return { client, inCalls };
}

describe("supabaseMovieRepo getMany", () => {
  it("chunks ids into batches of 150", async () => {
    const ids = Array.from({ length: 320 }, (_, i) => i + 1);
    const { client, inCalls } = fakeDb();
    const repo = supabaseMovieRepo(client);
    const rows = await repo.getMany(ids);
    expect(inCalls.map((c) => c.length)).toEqual([150, 150, 20]);
    expect(rows).toHaveLength(320);
    expect(rows.map((r) => r.tmdb_id)).toEqual(ids);
  });

  it("makes a single batch and query for 150 or fewer ids", async () => {
    const ids = [1, 2, 3];
    const { client, inCalls } = fakeDb();
    const repo = supabaseMovieRepo(client);
    await repo.getMany(ids);
    expect(inCalls).toEqual([ids]);
  });

  it("returns [] and skips the query for an empty id list", async () => {
    const { client, inCalls } = fakeDb();
    const repo = supabaseMovieRepo(client);
    expect(await repo.getMany([])).toEqual([]);
    expect(inCalls).toHaveLength(0);
  });
});
