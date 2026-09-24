export type WatchProvider = { name: string; logoPath: string; type: "stream" | "rent" | "buy" };

export type Movie = {
  tmdbId: number;
  imdbId?: string;
  title: string;
  year?: number;
  runtime?: number;
  overview?: string;
  genres: string[];
  keywords: string[];
  directors: string[];
  topCast: string[];
  posterPath?: string;
  backdropPath?: string;
  trailerKey?: string;
  rtScore?: string;
  /** Already filtered to the requested region. */
  providers: WatchProvider[];
};

export type MovieService = {
  getMovie(id: number, region: string): Promise<Movie | null>;
  getMovies(ids: number[], region: string): Promise<Movie[]>;
};
