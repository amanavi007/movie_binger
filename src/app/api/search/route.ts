import { NextRequest } from "next/server";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export async function GET(req: NextRequest) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Missing TMDB_API_KEY" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim();

  if (!query) {
    return Response.json({ results: [] });
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    language: "en-US",
    include_adult: "false",
    query,
    page: "1",
  });

  const response = await fetch(
    `${TMDB_BASE_URL}/search/movie?${params.toString()}`,
    { next: { revalidate: 300 } }
  );

  if (!response.ok) {
    return Response.json({ error: "TMDB search failed" }, { status: 500 });
  }

  const data = await response.json();
  const results = (data?.results ?? []).slice(0, 8).map((movie: any) => ({
    id: movie.id,
    title: movie.title,
    year: movie.release_date ? movie.release_date.split("-")[0] : "",
  }));

  return Response.json({ results });
}
