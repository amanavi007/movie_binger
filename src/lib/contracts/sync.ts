export type SyncSource = "app" | "trakt" | "simkl" | "letterboxd";
export type SyncProviderId = "trakt" | "simkl";
export type OutboxAction = "rating_set" | "rating_removed" | "watched" | "watchlist_add" | "watchlist_remove";

export type TokenSet = { accessToken: string; refreshToken: string; expiresAt: Date };
export type SyncContext = { userId: string; tokens: TokenSet; region: string };

export type OutboxPayload = { tmdbId: number; rating?: number; liked?: boolean; watchedAt?: string };
export type OutboxItem = {
  id: string;
  userId: string;
  provider: SyncProviderId;
  action: OutboxAction;
  payload: OutboxPayload;
  attempts: number;
};

export type UnmatchedItem = { title: string; year?: number; source: SyncSource; reason: string };
export type ImportResult = { ratings: number; watches: number; watchlist: number; unmatched: UnmatchedItem[] };

/** Push failed but may succeed later (network, 429, 5xx). */
export class RetryableError extends Error {
  constructor(message: string) { super(message); this.name = "RetryableError"; }
}
/** Push can never succeed (400, item unknown to provider). */
export class FatalError extends Error {
  constructor(message: string) { super(message); this.name = "FatalError"; }
}

export interface SyncProvider {
  id: SyncProviderId;
  authorizeUrl(state: string): string;
  exchangeCode(code: string): Promise<TokenSet>;
  refresh(tokens: TokenSet): Promise<TokenSet>;
  importAll(ctx: SyncContext, since?: Date): Promise<ImportResult>;
  /** throws RetryableError or FatalError */
  push(ctx: SyncContext, item: OutboxItem): Promise<void>;
}
