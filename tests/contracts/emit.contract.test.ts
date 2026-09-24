import { describe, expect, it } from "vitest";
import { registry } from "@/lib/contracts/registry";
import { admin, newUser } from "../db/helpers";

describe("contract: emitLibraryEvent", () => {
  it("queues for active Trakt/Simkl connections except the event's source", async () => {
    const u = await newUser();
    await admin().from("connections").insert([
      { user_id: u.id, provider: "trakt", status: "active" },
      { user_id: u.id, provider: "simkl", status: "needs_reauth" },
      { user_id: u.id, provider: "letterboxd", status: "active" },
    ]);
    await registry.emitLibraryEvent({ type: "watchlist_add", userId: u.id, tmdbId: 5 }, "app");
    await registry.emitLibraryEvent({ type: "watchlist_add", userId: u.id, tmdbId: 6 }, "trakt");
    const { data } = await admin().from("sync_outbox").select("provider,action,payload").eq("user_id", u.id);
    expect(data).toEqual([{ provider: "trakt", action: "watchlist_add", payload: { tmdbId: 5 } }]);
  });

  it("is a no-op without connections", async () => {
    const u = await newUser();
    await registry.emitLibraryEvent({ type: "rating_removed", userId: u.id, tmdbId: 1 }, "app");
    const { data } = await admin().from("sync_outbox").select("id").eq("user_id", u.id);
    expect(data).toEqual([]);
  });
});
