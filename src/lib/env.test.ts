import { afterEach, describe, expect, it } from "vitest";
import { env, MissingEnvError } from "./env";

const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("env", () => {
  it("returns set values", () => {
    process.env.TMDB_API_KEY = "abc";
    expect(env.tmdbKey()).toBe("abc");
  });
  it("throws a named error when missing", () => {
    delete process.env.TMDB_API_KEY;
    expect(() => env.tmdbKey()).toThrow(MissingEnvError);
    expect(() => env.tmdbKey()).toThrow(/TMDB_API_KEY/);
  });
  it("defaults the TMDB base url and treats OMDB as optional", () => {
    delete process.env.TMDB_BASE_URL;
    delete process.env.OMDB_API_KEY;
    expect(env.tmdbBaseUrl()).toBe("https://api.themoviedb.org/3");
    expect(env.omdbKey()).toBeUndefined();
  });
});
