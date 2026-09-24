import type { TmdbDetails, TmdbListItem, TmdbPage, TmdbRegionProviders } from "@/lib/tmdb/types";

const GENRES: [number, string][] = [
  [35, "Comedy"], [18, "Drama"], [28, "Action"], [53, "Thriller"],
  [878, "Science Fiction"], [10749, "Romance"], [16, "Animation"], [27, "Horror"],
];

function watchProviders(i: number): Record<string, TmdbRegionProviders> {
  return i % 2 === 0 ? { US: { flatrate: [{ provider_name: "Fixflix", logo_path: "/fx.png" }] } } : {};
}

export const fixtureMovies: TmdbDetails[] = Array.from({ length: 40 }, (_, i) => {
  const id = 90000001 + i;
  const g1 = GENRES[i % GENRES.length];
  const g2 = GENRES[(i + 3) % GENRES.length];
  return {
    id,
    title: `Fixture Film ${i + 1}`,
    release_date: `${1975 + ((i * 7) % 50)}-06-15`,
    runtime: 85 + ((i * 9) % 70),
    overview: `Synthetic overview for fixture film ${i + 1}.`,
    poster_path: null,
    backdrop_path: null,
    vote_average: 5 + (i % 5),
    popularity: 100 - i,
    genre_ids: [g1[0], g2[0]],
    genres: [{ id: g1[0], name: g1[1] }, { id: g2[0], name: g2[1] }],
    videos: { results: [{ key: `yt${id}`, site: "YouTube", type: "Trailer", official: true }] },
    "watch/providers": { results: watchProviders(i) },
    external_ids: { imdb_id: `tt${9000000 + id}` },
    keywords: { keywords: [{ id: i, name: `theme-${i % 6}` }] },
    credits: { cast: [{ name: `Actor ${i % 10}`, order: 0 }], crew: [{ name: `Director ${i % 7}`, job: "Director" }] },
  };
});

const byId = new Map(fixtureMovies.map((m) => [m.id, m]));
const toItem = ({ id, title, release_date, poster_path, backdrop_path, overview, vote_average, popularity, genre_ids }: TmdbDetails): TmdbListItem =>
  ({ id, title, release_date, poster_path, backdrop_path, overview, vote_average, popularity, genre_ids });

function page(items: TmdbDetails[], pageNo: number): TmdbPage {
  const size = 20;
  return {
    page: pageNo,
    results: items.slice((pageNo - 1) * size, pageNo * size).map(toItem),
    total_pages: Math.max(1, Math.ceil(items.length / size)),
  };
}

function discover(q: URLSearchParams): TmdbDetails[] {
  let items = fixtureMovies;
  const genres = q.get("with_genres");
  if (genres) {
    const any = genres.includes("|");
    const ids = genres.split(/[|,]/).map(Number);
    items = items.filter((m) => (any ? ids.some((g) => m.genre_ids!.includes(g)) : ids.every((g) => m.genre_ids!.includes(g))));
  }
  const lte = q.get("with_runtime.lte");
  const gte = q.get("with_runtime.gte");
  if (lte) items = items.filter((m) => (m.runtime ?? 0) <= Number(lte));
  if (gte) items = items.filter((m) => (m.runtime ?? 0) >= Number(gte));
  const from = q.get("primary_release_date.gte");
  const to = q.get("primary_release_date.lte");
  if (from) items = items.filter((m) => m.release_date! >= from);
  if (to) items = items.filter((m) => m.release_date! <= to);
  return items;
}

/** Pure request handler shared by MSW (tests) and scripts/fake-tmdb.ts (e2e). */
export function handleTmdbRequest(url: URL): { status: number; body: unknown } {
  const path = url.pathname.replace(/^\/3/, "");
  const q = url.searchParams;
  const pageNo = Number(q.get("page") ?? "1");
  let m: RegExpMatchArray | null;
  if (path === "/discover/movie") return { status: 200, body: page(discover(q), pageNo) };
  if (path === "/trending/movie/week") return { status: 200, body: page(fixtureMovies, pageNo) };
  if (path === "/search/movie") {
    const term = (q.get("query") ?? "").toLowerCase();
    return { status: 200, body: page(fixtureMovies.filter((f) => f.title.toLowerCase().includes(term)), 1) };
  }
  if ((m = path.match(/^\/movie\/(\d+)\/(recommendations|similar)$/))) {
    const start = fixtureMovies.findIndex((f) => f.id === Number(m![1]));
    if (start < 0) return { status: 404, body: { status_message: "not found" } };
    const related = [...fixtureMovies.slice(start + 1), ...fixtureMovies.slice(0, start)].slice(0, 10);
    return { status: 200, body: page(related, 1) };
  }
  if ((m = path.match(/^\/movie\/(\d+)$/))) {
    const found = byId.get(Number(m[1]));
    return found ? { status: 200, body: found } : { status: 404, body: { status_message: "not found" } };
  }
  return { status: 404, body: { status_message: `no fixture for ${path}` } };
}
