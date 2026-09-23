export type TmdbListItem = {
  id: number;
  title: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  vote_average?: number;
  popularity?: number;
  genre_ids?: number[];
};

export type TmdbPage = { page: number; results: TmdbListItem[]; total_pages: number };

type ProviderEntry = { provider_name: string; logo_path: string };
export type TmdbRegionProviders = { flatrate?: ProviderEntry[]; rent?: ProviderEntry[]; buy?: ProviderEntry[] };

export type TmdbDetails = TmdbListItem & {
  runtime?: number | null;
  genres: { id: number; name: string }[];
  videos?: { results: { key: string; site: string; type: string; official?: boolean }[] };
  "watch/providers"?: { results: Record<string, TmdbRegionProviders> };
  external_ids?: { imdb_id?: string | null };
  keywords?: { keywords: { id: number; name: string }[] };
  credits?: {
    cast: { name: string; order: number }[];
    crew: { name: string; job: string }[];
  };
};
