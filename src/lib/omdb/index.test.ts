import { describe, expect, it, vi } from "vitest";
import { createOmdb } from "./index";

describe("createOmdb", () => {
  it("returns the Rotten Tomatoes value", async () => {
    const fetch = vi.fn(async () => Response.json({ Response: "True", Ratings: [{ Source: "Rotten Tomatoes", Value: "94%" }] }));
    expect(await createOmdb({ apiKey: "k", fetch }).rtScore("tt1")).toBe("94%");
  });
  it("is a no-op without a key", async () => {
    const fetch = vi.fn();
    expect(await createOmdb({ fetch }).rtScore("tt1")).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("never throws", async () => {
    const fetch = vi.fn(async () => { throw new Error("down"); });
    expect(await createOmdb({ apiKey: "k", fetch }).rtScore("tt1")).toBeUndefined();
  });
});
