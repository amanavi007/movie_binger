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
  chill: { genres: [35, 18, 10749], vibe: "soft, comforting", sortBy: "vote_average.desc" },
  intense: { genres: [28, 53, 80, 9648], vibe: "high tension", sortBy: "popularity.desc" },
  funny: { genres: [35], vibe: "lighthearted", sortBy: "popularity.desc" },
  emotional: { genres: [18, 10749], vibe: "tender, dramatic", sortBy: "vote_average.desc" },
  surprise: { genres: [12, 14, 878, 9648], vibe: "unexpected" },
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

const pickKey = (key: string | null) => {
  if (!key) return "chill";
  const normalized = key.toLowerCase();
  if (MOOD_MAP[normalized]) return normalized;
  return "chill";
};

const mapMovies = (data: any) =>
  (data?.results ?? []).slice(0, 5).map((movie: any) => ({
    id: movie.id,
    title: movie.title,
    overview: movie.overview,
    posterPath: movie.poster_path,
    backdropPath: movie.backdrop_path,
    releaseDate: movie.release_date,
    voteAverage: movie.vote_average,
    popularity: movie.popularity,
  }));

const enrichMovies = async (movies: any[], apiKey: string) => {
  const detailPromises = movies.map(async (movie) => {
    if (!movie?.id) return movie;

    const detailParams = new URLSearchParams({
      api_key: apiKey,
      language: "en-US",
    });

    const detailResponse = await fetch(
      `${TMDB_BASE_URL}/movie/${movie.id}?${detailParams.toString()}`,
      { next: { revalidate: 600 } }
    );

    if (!detailResponse.ok) return movie;

    const detail = await detailResponse.json();

    return {
      ...movie,
      runtime: detail.runtime,
      genres: (detail.genres ?? []).map((genre: any) => genre.name),
    };
  });

  return Promise.all(detailPromises);
};

export async function GET(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing TMDB_API_KEY" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const mood = pickKey(searchParams.get("mood"));
  const time = searchParams.get("time");
  const seed = searchParams.get("seed")?.trim();
  const moodConfig = MOOD_MAP[mood];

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
    "vote_count.gte": "150",
    sort_by: moodConfig.sortBy ?? "popularity.desc",
    with_genres: moodConfig.genres.join(","),
    page: String(Math.floor(Math.random() * 4) + 1),
    ...buildRuntimeFilter(time),
  });

  const seedMovieId = seed ? await resolveSeedMovieId(seed) : null;
  const endpoint = seedMovieId
    ? `${TMDB_BASE_URL}/movie/${seedMovieId}/recommendations?${params.toString()}`
    : `${TMDB_BASE_URL}/discover/movie?${params.toString()}`;

  const response = await fetch(endpoint, {
    next: { revalidate: 600 },
  });

  if (!response.ok) {
    return Response.json(
      { error: "TMDB request failed" },
      { status: response.status }
    );
  }

  const data = await response.json();
  const movies = await enrichMovies(mapMovies(data), apiKey);

  return Response.json({ mood, vibe: moodConfig.vibe, movies });
}
