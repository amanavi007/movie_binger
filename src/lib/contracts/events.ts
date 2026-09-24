import type { OutboxAction, OutboxPayload, SyncProviderId, SyncSource } from "./sync";

export type LibraryEvent =
  | { type: "rating_set"; userId: string; tmdbId: number; rating: number; liked: boolean }
  | { type: "rating_removed"; userId: string; tmdbId: number }
  | { type: "watched"; userId: string; tmdbId: number; watchedAt: string }
  | { type: "watchlist_add" | "watchlist_remove"; userId: string; tmdbId: number };

export type EmitLibraryEvent = (e: LibraryEvent, source: SyncSource) => Promise<void>;

export type OutboxInsert = { user_id: string; provider: SyncProviderId; action: OutboxAction; payload: OutboxPayload };

function payloadOf(e: LibraryEvent): OutboxPayload {
  switch (e.type) {
    case "rating_set": return { tmdbId: e.tmdbId, rating: e.rating, liked: e.liked };
    case "watched": return { tmdbId: e.tmdbId, watchedAt: e.watchedAt };
    default: return { tmdbId: e.tmdbId };
  }
}

/** One outbox row per active provider, never echoing back to the event's source. */
export function outboxRowsFor(e: LibraryEvent, source: SyncSource, activeProviders: SyncProviderId[]): OutboxInsert[] {
  return activeProviders
    .filter((p) => p !== source)
    .map((provider) => ({ user_id: e.userId, provider, action: e.type, payload: payloadOf(e) }));
}
