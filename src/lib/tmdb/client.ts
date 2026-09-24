import type { TmdbDetails, TmdbPage } from "./types";

export class TmdbError extends Error {
  constructor(public status: number, public path: string) {
    super(`TMDB ${status} on ${path}`);
    this.name = "TmdbError";
  }
}

type Deps = {
  apiKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const MAX_RETRIES = 3;

export function createTmdb(deps: Deps) {
  const base = deps.baseUrl ?? "https://api.themoviedb.org/3";
  const doFetch = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function get<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const qs = new URLSearchParams({ api_key: deps.apiKey, language: "en-US", ...params });
    for (let attempt = 0; ; attempt++) {
      let status = 0;
      try {
        const res = await doFetch(`${base}${path}?${qs}`, { signal: AbortSignal.timeout(8000) });
        if (res.ok) return (await res.json()) as T;
        status = res.status;
      } catch {
        status = 0; // network error, including a request timeout
      }
      const retryable = status === 0 || status === 429 || status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) throw new TmdbError(status, path);
      await sleep(250 * 2 ** attempt);
    }
  }

  return {
    discover: (params: Record<string, string>) =>
      get<TmdbPage>("/discover/movie", { include_adult: "false", ...params }),
    details: (id: number) =>
      get<TmdbDetails>(`/movie/${id}`, { append_to_response: "videos,watch/providers,external_ids,keywords,credits" }),
    search: (query: string) => get<TmdbPage>("/search/movie", { query, include_adult: "false" }),
    recommendations: (id: number) => get<TmdbPage>(`/movie/${id}/recommendations`),
    similar: (id: number) => get<TmdbPage>(`/movie/${id}/similar`),
    trending: () => get<TmdbPage>("/trending/movie/week"),
  };
}

export type Tmdb = ReturnType<typeof createTmdb>;
