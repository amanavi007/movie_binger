import { NextRequest } from "next/server";

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/w500";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get("path");

  if (!path || !path.startsWith("/")) {
    return new Response("Missing or invalid path", { status: 400 });
  }

  const response = await fetch(`${TMDB_IMAGE_BASE}${path}`);
  if (!response.ok) {
    return new Response("Poster fetch failed", { status: response.status });
  }

  const contentType = response.headers.get("content-type") ?? "image/jpeg";
  const arrayBuffer = await response.arrayBuffer();

  return new Response(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
