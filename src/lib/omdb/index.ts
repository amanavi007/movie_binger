type Deps = { apiKey?: string; fetch?: typeof fetch };
type OmdbBody = { Response?: string; Ratings?: { Source: string; Value: string }[] };

export function createOmdb(deps: Deps) {
  const doFetch = deps.fetch ?? fetch;
  return {
    async rtScore(imdbId: string): Promise<string | undefined> {
      if (!deps.apiKey) return undefined;
      try {
        const res = await doFetch(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${deps.apiKey}`);
        if (!res.ok) return undefined;
        const body = (await res.json()) as OmdbBody;
        if (body.Response !== "True") return undefined;
        return body.Ratings?.find((r) => r.Source === "Rotten Tomatoes")?.Value;
      } catch {
        return undefined;
      }
    },
  };
}

export type Omdb = ReturnType<typeof createOmdb>;
