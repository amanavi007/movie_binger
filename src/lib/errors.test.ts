import { describe, expect, it, vi } from "vitest";
import { ApiError, readApiError, route } from "./errors";

describe("route()", () => {
  it("passes through successful responses", async () => {
    const h = route(async () => Response.json({ ok: true }));
    const res = await h(new Request("http://x"), {});
    expect(await res.json()).toEqual({ ok: true });
  });

  it("maps ApiError to its status and body", async () => {
    const h = route(async () => { throw new ApiError("room_not_found", "No room with that code", 404); });
    const res = await h(new Request("http://x"), {});
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: "room_not_found", message: "No room with that code" } });
  });

  it("hides unexpected errors behind a 500", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const h = route(async () => { throw new Error("db exploded"); });
    const res = await h(new Request("http://x"), {});
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: "internal", message: "Something went wrong. Try again." } });
    spy.mockRestore();
  });
});

describe("readApiError()", () => {
  it("reads our error shape", async () => {
    const res = Response.json({ error: { code: "x", message: "y" } }, { status: 400 });
    expect(await readApiError(res)).toEqual({ code: "x", message: "y" });
  });
  it("falls back for non-JSON bodies", async () => {
    const res = new Response("<html>", { status: 502 });
    expect(await readApiError(res)).toEqual({ code: "http_502", message: "Something went wrong. Try again." });
  });
});
