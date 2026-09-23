import type { Database } from "@/lib/supabase/database.types";
import type { WatchProvider } from "@/lib/contracts/movies";
import type { TmdbDetails, TmdbRegionProviders } from "./types";

export type MovieRow = Database["public"]["Tables"]["movies"]["Row"];

function regionProviders(p: TmdbRegionProviders): WatchProvider[] {
  const map = (list: TmdbRegionProviders["flatrate"], type: WatchProvider["type"]) =>
    (list ?? []).map((x) => ({ name: x.provider_name, logoPath: x.logo_path, type }));
  return [...map(p.flatrate, "stream"), ...map(p.rent, "rent"), ...map(p.buy, "buy")];
}

export function detailsToRow(d: TmdbDetails, fetchedAt: Date): MovieRow {
  const iso = fetchedAt.toISOString();
  const providers: Record<string, WatchProvider[]> = {};
  for (const [region, p] of Object.entries(d["watch/providers"]?.results ?? {})) {
    providers[region] = regionProviders(p);
  }
  const videos = d.videos?.results ?? [];
  const trailer =
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer" && v.official) ??
    videos.find((v) => v.site === "YouTube" && v.type === "Trailer");
  return {
    tmdb_id: d.id,
    imdb_id: d.external_ids?.imdb_id ?? null,
    title: d.title,
    year: d.release_date ? Number(d.release_date.slice(0, 4)) : null,
    runtime: d.runtime || null,
    overview: d.overview || null,
    genres: d.genres.map((g) => g.name),
    keywords: (d.keywords?.keywords ?? []).slice(0, 20).map((k) => k.name),
    directors: (d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name),
    top_cast: [...(d.credits?.cast ?? [])].sort((a, b) => a.order - b.order).slice(0, 8).map((c) => c.name),
    poster_path: d.poster_path ?? null,
    backdrop_path: d.backdrop_path ?? null,
    trailer_key: trailer?.key ?? null,
    rt_score: null,
    providers,
    details_fetched_at: iso,
    providers_fetched_at: iso,
  };
}
