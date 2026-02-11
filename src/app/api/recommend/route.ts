import { NextRequest } from "next/server";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

const MOOD_MAP: Record<
  string,
  {
    genres: number[];
    vibe: string;
    sortBy?: string;
  }
> = {
  chill: { genres: [35, 18, 10749, 16, 10751], vibe: "soft, comforting", sortBy: "vote_average.desc" },
  intense: { genres: [28, 53, 80, 9648, 27], vibe: "high tension", sortBy: "popularity.desc" },
  funny: { genres: [35, 16, 10751], vibe: "lighthearted", sortBy: "popularity.desc" },
  emotional: { genres: [18, 10749, 10402, 36], vibe: "tender, dramatic", sortBy: "vote_average.desc" },
  surprise: { genres: [12, 14, 878, 9648, 27, 37, 99], vibe: "unexpected" },
};

const buildRuntimeFilter = (time: string | null): Record<string, string> => {
  if (!time) return {};
  if (time === "90") {
    return { "with_runtime.lte": "105" };
  }
  if (time === "120") {
    return { "with_runtime.gte": "120" };
  }
  return {};
};

const buildDecadeFilter = (decade: string | null): Record<string, string> => {
  if (!decade || decade === "any") return {};
  
  // Extract the start year from decade string (e.g., "2020s" -> 2020)
  const startYear = parseInt(decade.replace(/s$/, ""));
  const endYear = startYear + 9;
  
  return {
    "primary_release_date.gte": `${startYear}-01-01`,
    "primary_release_date.lte": `${endYear}-12-31`,
  };
};

const pickKey = (key: string | null) => {
  if (!key) return "chill";
  const normalized = key.toLowerCase();
  if (MOOD_MAP[normalized]) return normalized;
  return "chill";
};

const mapMovies = (data: any) =>
  (data?.results ?? []).slice(0, 10).map((movie: any) => ({
    id: movie.id,
    title: movie.title,
    overview: movie.overview,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    releaseDate: movie.release_date,
    voteAverage: movie.vote_average,
    popularity: movie.popularity,
  }));

const enrichMovies = async (movies: any[], apiKey: string, omdbApiKey: string) => {
  const detailPromises = movies.map(async (movie) => {
    try {
      if (!movie?.id) return movie;

      const detailParams = new URLSearchParams({
        api_key: apiKey,
        language: "en-US",
      });

      // Fetch movie details, trailer, providers, and external IDs in parallel
      const [detailResponse, videosResponse, providersResponse, externalIdsResponse] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/movie/${movie.id}?${detailParams.toString()}`, 
          { next: { revalidate: 600 } }),
        fetch(`${TMDB_BASE_URL}/movie/${movie.id}/videos?${detailParams.toString()}`, 
          { next: { revalidate: 600 } }),
        fetch(`${TMDB_BASE_URL}/movie/${movie.id}/watch/providers?${detailParams.toString()}`, 
          { next: { revalidate: 600 } }),
        fetch(`${TMDB_BASE_URL}/movie/${movie.id}/external_ids?${detailParams.toString()}`, 
          { next: { revalidate: 600 } }),
      ]);

      if (!detailResponse.ok) {
        console.error(`Failed to fetch details for movie ${movie.id}`);
        return movie;
      }

      const detail = await detailResponse.json();

      // Process trailer
      let trailerKey = undefined;
      if (videosResponse.ok) {
        try {
          const videosData = await videosResponse.json();
          const trailer = videosData.results?.find(
            (video: any) => video.type === "Trailer" && video.site === "YouTube"
          );
          trailerKey = trailer?.key;
        } catch (e) {
          console.error(`Error parsing videos for movie ${movie.id}:`, e);
        }
      }

      // Process watch providers
      let watchProviders = undefined;
      if (providersResponse.ok) {
        try {
          const providersData = await providersResponse.json();
          const usProviders = providersData.results?.US;
          
          if (usProviders) {
            const allProviders = [
              ...(usProviders.flatrate ?? []).map((p: any) => ({ ...p, type: 'stream' as const })),
              ...(usProviders.buy ?? []).map((p: any) => ({ ...p, type: 'buy' as const })),
              ...(usProviders.rent ?? []).map((p: any) => ({ ...p, type: 'rent' as const })),
            ];

            watchProviders = allProviders.map((provider: any) => ({
              name: provider.provider_name,
              logoPath: provider.logo_path,
              type: provider.type,
            }));
          }
        } catch (e) {
          console.error(`Error parsing providers for movie ${movie.id}:`, e);
        }
      }

      // Process IMDB ID and Rotten Tomatoes score
      let imdbId = undefined;
      let rottenTomatoesScore = undefined;
      if (externalIdsResponse.ok) {
        try {
          const externalIds = await externalIdsResponse.json();
          imdbId = externalIds.imdb_id;
          
          // Fetch Rotten Tomatoes score from OMDB if we have IMDB ID
          if (imdbId) {
            try {
              const omdbResponse = await fetch(
                `https://www.omdbapi.com/?i=${imdbId}&apikey=${omdbApiKey}`,
                { next: { revalidate: 86400 } }
              );
              if (omdbResponse.ok) {
                const omdbData = await omdbResponse.json();
                if (omdbData.Response === "True") {
                  const rtRating = omdbData.Ratings?.find(
                    (r: any) => r.Source === "Rotten Tomatoes"
                  );
                  rottenTomatoesScore = rtRating?.Value;
                }
              }
            } catch (e) {
              console.error(`Error fetching OMDB data for movie ${movie.id}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error parsing external IDs for movie ${movie.id}:`, e);
        }
      }

      return {
        ...movie,
        runtime: detail.runtime,
        genres: (detail.genres ?? []).map((genre: any) => genre.name),
        trailerKey,
        watchProviders,
        imdbId,
        rottenTomatoesScore,
      };
    } catch (error) {
      console.error(`Error enriching movie ${movie?.id}:`, error);
      return movie;
    }
  });

  return Promise.all(detailPromises);
};

export async function GET(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  const omdbApiKey = process.env.OMDB_API_KEY;
  
  if (!apiKey) {
    return Response.json(
      { error: "Missing TMDB_API_KEY" },
      { status: 500 }
    );
  }
  
  if (!omdbApiKey) {
    return Response.json(
      { error: "Missing OMDB_API_KEY" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const mood = pickKey(searchParams.get("mood"));
  const time = searchParams.get("time");
  const decade = searchParams.get("decade");
  const seed = searchParams.get("seed")?.trim();
  const preferencesParam = searchParams.get("preferences");
  const moodConfig = MOOD_MAP[mood];

  // Parse user preferences - but keep this completely optional
  let preferences: Array<{ id: number; rating: 'loved' | 'disliked' }> = [];
  let lovedGenres: number[] = [];
  
  if (preferencesParam) {
    try {
      preferences = JSON.parse(decodeURIComponent(preferencesParam));
      
      // Only fetch loved genres if we have preferences
      if (preferences.length > 0) {
        const lovedMovies = preferences.filter(p => p.rating === 'loved');
        if (lovedMovies.length > 0) {
          const genrePromises = lovedMovies.slice(0, 3).map(async (pref) => {
            try {
              const detailParams = new URLSearchParams({
                api_key: apiKey,
                language: "en-US",
              });
              const response = await fetch(
                `${TMDB_BASE_URL}/movie/${pref.id}?${detailParams.toString()}`,
                { next: { revalidate: 86400 } }
              );
              if (response.ok) {
                const detail = await response.json();
                return (detail.genres ?? []).map((g: any) => g.id);
              }
            } catch (e) {
              console.error('Error fetching genre for movie:', pref.id, e);
            }
            return [];
          });
          
          const allGenres = await Promise.all(genrePromises);
          const flatGenres = allGenres.flat();
          
          // Get unique genres
          lovedGenres = [...new Set(flatGenres)].slice(0, 3);
        }
      }
    } catch (e) {
      console.error('Failed to parse preferences:', e);
    }
  }

  // Combine mood genres with loved genres (if any)
  const genresToUse = lovedGenres.length > 0 
    ? [...new Set([...lovedGenres, ...moodConfig.genres])]
    : moodConfig.genres;

  const resolveSeedMovieId = async (query: string) => {
    const seedParams = new URLSearchParams({
      api_key: apiKey,
      language: "en-US",
      include_adult: "false",
      query,
      page: "1",
    });

    const seedResponse = await fetch(
      `${TMDB_BASE_URL}/search/movie?${seedParams.toString()}`,
      { next: { revalidate: 600 } }
    );

    if (!seedResponse.ok) return null;
    const seedData = await seedResponse.json();
    return seedData?.results?.[0]?.id ?? null;
  };

  const params = new URLSearchParams({
    api_key: apiKey,
    language: "en-US",
    include_adult: "false",
    "vote_count.gte": "50",
    sort_by: moodConfig.sortBy ?? "popularity.desc",
    with_genres: genresToUse.slice(0, 3).join(","),  // Limit to 3 genres max
    page: String(Math.floor(Math.random() * 5) + 1),  // Pages 1-5 only
    ...buildRuntimeFilter(time),
    ...buildDecadeFilter(decade),
  });

  const seedMovieId = seed ? await resolveSeedMovieId(seed) : null;
  
  let endpoint: string;
  let queryParams: URLSearchParams;

  if (seedMovieId) {
    // For recommendations, use simpler params (recommendations endpoint is more restrictive)
    queryParams = new URLSearchParams({
      api_key: apiKey,
      language: "en-US",
      page: String(Math.floor(Math.random() * 5) + 1),
    });
    endpoint = `${TMDB_BASE_URL}/movie/${seedMovieId}/recommendations?${queryParams.toString()}`;
  } else {
    // For discover, use full params
    queryParams = params;
    endpoint = `${TMDB_BASE_URL}/discover/movie?${queryParams.toString()}`;
  }

  const response = await fetch(endpoint, {
    cache: 'no-store',
  });

  if (!response.ok) {
    return Response.json(
      { error: "TMDB request failed" },
      { status: response.status }
    );
  }

  const data = await response.json();
  let movies = mapMovies(data);

  // If seed recommendations returned nothing, fall back to discover with mood
  if (seedMovieId && movies.length === 0) {
    const fallbackResponse = await fetch(
      `${TMDB_BASE_URL}/discover/movie?${params.toString()}`,
      { cache: 'no-store' }
    );
    if (fallbackResponse.ok) {
      const fallbackData = await fallbackResponse.json();
      movies = mapMovies(fallbackData);
    }
  }

  const enrichedMovies = await enrichMovies(movies, apiKey, omdbApiKey);

  // Filter out disliked movies
  const dislikedIds = preferences
    .filter(p => p.rating === 'disliked')
    .map(p => p.id);
  
  const filteredMovies = enrichedMovies.filter(
    movie => !dislikedIds.includes(movie.id)
  );

  return Response.json({ mood, vibe: moodConfig.vibe, movies: filteredMovies });
}
