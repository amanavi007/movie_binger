import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { handleTmdbRequest } from "./tmdb-data";

export const TMDB_TEST_BASE = "http://tmdb.test/3";

export const tmdbServer = setupServer(
  http.get(`${TMDB_TEST_BASE}/*`, ({ request }) => {
    const { status, body } = handleTmdbRequest(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  }),
);
