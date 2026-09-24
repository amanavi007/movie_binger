import { afterAll, afterEach, beforeAll } from "vitest";
import { tmdbServer, TMDB_TEST_BASE } from "../fixtures/msw";

process.env.TMDB_API_KEY = "test";
process.env.TMDB_BASE_URL = TMDB_TEST_BASE;
delete process.env.OMDB_API_KEY;
delete process.env.ANTHROPIC_API_KEY; // recommender must fall back in contract tests

beforeAll(() => {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) throw new Error("db-global setup did not run");
  tmdbServer.listen({ onUnhandledRequest: "bypass" }); // Supabase traffic passes through
});
afterEach(() => tmdbServer.resetHandlers());
afterAll(() => tmdbServer.close());
