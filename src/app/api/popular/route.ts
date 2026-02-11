import { NextRequest } from "next/server";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export async function GET(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing TMDB_API_KEY" },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(req.url);
  const page = searchParams.get('page') || '1';
  const count = parseInt(searchParams.get('count') || '6', 10);
  const excludeParam = searchParams.get('exclude');
  const excludedIds = excludeParam 
    ? new Set(excludeParam.split(',').map(id => parseInt(id, 10)))
    : new Set<number>();

  const params = new URLSearchParams({
    api_key: apiKey,
    language: "en-US",
    page,
  });

  const response = await fetch(
    `${TMDB_BASE_URL}/movie/popular?${params.toString()}`,
    { next: { revalidate: 86400 } } // Cache for 24 hours
  );

  if (!response.ok) {
    return Response.json(
      { error: "TMDB request failed" },
      { status: response.status }
    );
  }

  const data = await response.json();
  
  // Filter out excluded movies and return requested count
  const movies = (data?.results ?? [])
    .filter((movie: any) => !excludedIds.has(movie.id))
    .slice(0, count)
    .map((movie: any) => ({
      id: movie.id,
      title: movie.title,
      posterPath: movie.poster_path,
    }));

  return Response.json({ movies });
}
