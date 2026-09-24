import { describe, expect, it, vi } from "vitest";
import { createTmdb, TmdbError } from "./client";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("createTmdb", () => {
  it("adds api_key and language, and appends details sub-resources", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => ok({ id: 1, title: "A", genres: [] }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await tmdb.details(1);
    const url = new URL(fetch.mock.calls[0][0] as string);
    expect(url.pathname).toBe("/3/movie/1");
    expect(url.searchParams.get("api_key")).toBe("K");
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(url.searchParams.get("append_to_response")).toBe("videos,watch/providers,external_ids,keywords,credits");
  });

  it("retries 429/5xx and network errors up to 3 times with backoff", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(ok({ page: 1, results: [], total_pages: 1 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep });
    await expect(tmdb.trending()).resolves.toMatchObject({ page: 1 });
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([250, 500, 1000]);
  });

  it("does not retry 404 and throws TmdbError", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 404 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await expect(tmdb.details(9)).rejects.toBeInstanceOf(TmdbError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives up after 3 retries", async () => {
    const fetch = vi.fn(async () => new Response("", { status: 500 }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep: async () => {} });
    await expect(tmdb.trending()).rejects.toMatchObject({ status: 500 });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("passes an 8s AbortSignal.timeout to each fetch, and retries a timeout like a network error", async () => {
    const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"))
      .mockResolvedValueOnce(ok({ id: 1, title: "A", genres: [] }));
    const tmdb = createTmdb({ apiKey: "K", baseUrl: "http://t/3", fetch, sleep });
    await expect(tmdb.details(1)).resolves.toMatchObject({ id: 1 });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    for (const call of fetch.mock.calls) {
      const init = call[1] as RequestInit;
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
  });
});
