export type Weighted = { name: string; weight: number }; // weight in -1..1

export type TasteProfile = {
  userId: string;
  ratedCount: number;
  topGenres: Weighted[];
  topKeywords: Weighted[];
  topPeople: Weighted[];
  /** tmdbIds rated >= 4.5 or liked, most recent first, max 25 */
  loved: number[];
  /** tmdbIds rated <= 2, most recent first, max 25 */
  disliked: number[];
  /**
   * every film watched, from any source (rated films count as watched).
   * A Set, so not JSON-serializable: convert (e.g. `[...watched]`) before returning it from a route.
   */
  watched: Set<number>;
};

/**
 * `userId` MUST be derived server-side (the session user, or room members read under RLS), never taken from request input: implementations read with the service role.
 */
export type GetTasteProfile = (userId: string) => Promise<TasteProfile>;
