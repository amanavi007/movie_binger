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

  it.each([
    ["cronSecret", "CRON_SECRET"],
    ["tokenEncryptionKey", "TOKEN_ENCRYPTION_KEY"],
    ["anthropicKey", "ANTHROPIC_API_KEY"],
    ["traktClientId", "TRAKT_CLIENT_ID"],
    ["traktClientSecret", "TRAKT_CLIENT_SECRET"],
    ["simklClientId", "SIMKL_CLIENT_ID"],
    ["simklClientSecret", "SIMKL_CLIENT_SECRET"],
  ] as const)("env.%s() reads %s and requires it", (accessor, name) => {
    process.env[name] = "value";
    expect(env[accessor]()).toBe("value");
    delete process.env[name];
    expect(() => env[accessor]()).toThrow(MissingEnvError);
    expect(() => env[accessor]()).toThrow(new RegExp(name));
  });
  it("defaults the recommender model", () => {
    delete process.env.RECOMMENDER_MODEL;
    expect(env.recommenderModel()).toBe("claude-opus-5");
    process.env.RECOMMENDER_MODEL = "claude-other";
    expect(env.recommenderModel()).toBe("claude-other");
  });
});
