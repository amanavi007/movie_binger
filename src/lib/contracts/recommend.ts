import type { Movie } from "./movies";

export type Mood = "chill" | "intense" | "funny" | "emotional" | "surprise";
export const MOODS: readonly Mood[] = ["chill", "intense", "funny", "emotional", "surprise"];

export type RecommendRequest = {
  /** 1 for solo, N for a room */
  userIds: string[];
  /** at least one of mood / vibeText is required */
  mood?: Mood;
  vibeText?: string;
  /** short = ≤105 min, long = ≥120 min */
  runtime?: "short" | "long";
  /** decade start year, e.g. 1990 */
  decade?: number;
  seedTmdbId?: number;
  streamableOnly?: boolean;
  region: string;
  excludeIds?: number[];
  count: number;
};

export type Recommendation = { movie: Movie; reason: string; source: "llm" | "fallback" };

export type Recommend = (req: RecommendRequest) => Promise<Recommendation[]>;
