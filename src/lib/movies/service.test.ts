import { describe, expect, it, vi } from "vitest";
import { createMovieService, type MovieRepo } from "./service";
import { detailsToRow, type MovieRow } from "@/lib/tmdb/map";
import { fixtureMovies } from "../../../tests/fixtures/tmdb-data";

const NOW = new Date("2026-09-23T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

function memRepo(seed: MovieRow[] = []): MovieRepo & { rows: Map<number, MovieRow> } {
  const rows = new Map(seed.map((r) => [r.tmdb_id, r]));
  return {
    rows,
    getMany: async (ids) => ids.flatMap((id) => (rows.has(id) ? [rows.get(id)!] : [])),
    upsert: async (list) => list.forEach((r) => rows.set(r.tmdb_id, r)),
  };
}
const fix = (id: number) => fixtureMovies.find((m) => m.id === id)!;
const fakeTmdb = () => ({ details: vi.fn(async (id: number) => fix(id)) });
const omdb = { rtScore: vi.fn(async () => "88%") };

describe("movie service", () => {
  it("fetches, caches, and maps missing movies (with RT score)", async () => {
    const repo = memRepo();
    const tmdb = fakeTmdb();
    const svc = createMovieService({ repo, tmdb, omdb, now: () => NOW });
    const [m] = await svc.getMovies([90000002], "US");
    expect(m).toMatchObject({ tmdbId: 90000002, title: "Fixture Film 2", rtScore: "88%", genres: expect.any(Array) });
    expect(repo.rows.get(90000002)?.rt_score).toBe("88%");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
  });

  it("serves fresh cache without calling TMDB", async () => {
    const repo = memRepo([detailsToRow(fix(90000001), daysAgo(1))]);
    const tmdb = fakeTmdb();
    const svc = createMovieService({ repo, tmdb, omdb, now: () => NOW });
    await svc.getMovies([90000001], "US");
    expect(tmdb.details).not.toHaveBeenCalled();
  });

  it("refreshes when providers are older than 3 days but keeps the RT score without re-calling OMDB", async () => {
    const row = { ...detailsToRow(fix(90000001), daysAgo(1)), rt_score: "70%", providers_fetched_at: daysAgo(4).toISOString() };
    const repo = memRepo([row]);
    const tmdb = fakeTmdb();
    const localOmdb = { rtScore: vi.fn(async () => "99%") };
    const svc = createMovieService({ repo, tmdb, omdb: localOmdb, now: () => NOW });
    const [m] = await svc.getMovies([90000001], "US");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
    expect(localOmdb.rtScore).not.toHaveBeenCalled();
    expect(m.rtScore).toBe("70%");
  });

  it("refreshes details older than 30 days", async () => {
    const repo = memRepo([detailsToRow(fix(90000001), daysAgo(31))]);
    const tmdb = fakeTmdb();
    await createMovieService({ repo, tmdb, omdb, now: () => NOW }).getMovies([90000001], "US");
    expect(tmdb.details).toHaveBeenCalledTimes(1);
  });

  it("serves stale cache when TMDB fails, and skips ids it cannot resolve", async () => {
    const repo = memRepo([detailsToRow(fix(90000001), daysAgo(90))]);
    const tmdb = { details: vi.fn(async () => { throw new Error("down"); }) };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = await createMovieService({ repo, tmdb, omdb, now: () => NOW }).getMovies([90000001, 90000005], "US");
    expect(out.map((m) => m.tmdbId)).toEqual([90000001]);
    warn.mockRestore();
  });

  it("preserves input order, de-duplicates, and filters providers by region", async () => {
    const svc = createMovieService({ repo: memRepo(), tmdb: fakeTmdb(), omdb, now: () => NOW });
    const out = await svc.getMovies([90000003, 90000001, 90000003], "US");
    expect(out.map((m) => m.tmdbId)).toEqual([90000003, 90000001]);
    expect(out[1].providers).toEqual([{ name: "Fixflix", logoPath: "/fx.png", type: "stream" }]);
    expect((await svc.getMovies([90000001], "GB"))[0].providers).toEqual([]);
  });

  it("getMovie returns null for unknown ids", async () => {
    const tmdb = { details: vi.fn(async () => { throw new Error("404"); }) };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createMovieService({ repo: memRepo(), tmdb, omdb, now: () => NOW }).getMovie(5, "US")).toBeNull();
    warn.mockRestore();
  });

  it("limits concurrent TMDB detail fetches to 6 in-flight", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const tmdb = {
      details: vi.fn(async (id: number) => {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((r) => setTimeout(r, 10));
        inFlight--;
        return fix(id);
      }),
    };
    const ids = fixtureMovies.slice(0, 20).map((m) => m.id);
    const svc = createMovieService({ repo: memRepo(), tmdb, omdb, now: () => NOW });
    const out = await svc.getMovies(ids, "US");
    expect(out).toHaveLength(20);
    expect(tmdb.details).toHaveBeenCalledTimes(20);
    expect(maxInFlight).toBe(6);
  });
});
