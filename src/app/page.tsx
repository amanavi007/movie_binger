"use client";

import { useEffect, useMemo, useState } from "react";
import CozyCarousel from "@/components/CozyCarousel";

type Movie = {
  id: number;
  title: string;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
  runtime?: number;
  genres?: string[];
  trailerKey?: string;
  voteAverage?: number;
  imdbId?: string;
  rottenTomatoesScore?: string;
  watchProviders?: Array<{
    name: string;
    logoPath: string;
    type: 'stream' | 'buy' | 'rent';
  }>;
};

const moods = [
  { key: "chill", label: "Chill" },
  { key: "intense", label: "Intense" },
  { key: "funny", label: "Funny" },
  { key: "emotional", label: "Emotional" },
  { key: "surprise", label: "Surprise me" },
];

const timeOptions = [
  { key: "90", label: "~90 minutes" },
  { key: "120", label: "2+ hours" },
  { key: "any", label: "Doesn't matter" },
];

const decadeOptions = [
  { key: "any", label: "Any Decade" },
  { key: "2020s", label: "2020s" },
  { key: "2010s", label: "2010s" },
  { key: "2000s", label: "2000s" },
  { key: "1990s", label: "1990s" },
  { key: "1980s", label: "1980s" },
  { key: "1970s", label: "1970s" },
];

const getYear = (releaseDate?: string) => {
  if (!releaseDate) return "";
  return releaseDate.split("-")[0];
};

export default function Home() {
  const [stage, setStage] = useState<"question" | "carousel">("question");
  const [mood, setMood] = useState("chill");
  const [time, setTime] = useState("any");
  const [decade, setDecade] = useState("any");
  const [seed, setSeed] = useState("");
  const [seedSuggestions, setSeedSuggestions] = useState<
    { id: number; title: string; year: string }[]
  >([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [preferences, setPreferences] = useState<{ id: number; rating: 'loved' | 'disliked' }[]>([]);
  const [popularMovies, setPopularMovies] = useState<{ id: number; title: string; posterPath?: string }[]>([]);
  const [showQuiz, setShowQuiz] = useState(false);
  const [excludedMovieIds, setExcludedMovieIds] = useState<Set<number>>(new Set());
  const [popularPage, setPopularPage] = useState(1);

  const activeMovie = movies[activeIndex];

  const fetchMovies = async (
    nextMood: string,
    nextTime: string,
    nextSeed: string,
    nextDecade: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        mood: nextMood,
        time: nextTime === "any" ? "" : nextTime,
        seed: nextSeed,
        decade: nextDecade === "any" ? "" : nextDecade,
      });
      
      // Only add preferences if there are any
      if (preferences.length > 0) {
        params.set('preferences', JSON.stringify(preferences));
      }

      const response = await fetch(`/api/recommend?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error ?? "Unable to load movies");
      }

      setMovies(data.movies ?? []);
      setActiveIndex(0);
    } catch (err: any) {
      setError(err.message ?? "Unable to load movies");
      console.error('Error fetching movies:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeIndex >= movies.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, movies.length]);

  useEffect(() => {
    if (stage === "question") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [stage]);

  useEffect(() => {
    if (!activeMovie) {
      setShowDetails(false);
    }
  }, [activeMovie]);

  useEffect(() => {
    // Fetch popular movies for quiz
    const fetchPopularMovies = async () => {
      try {
        const response = await fetch('/api/popular');
        const data = await response.json();
        if (response.ok) {
          const movies = data.movies ?? [];
          setPopularMovies(movies);
          // Initialize excluded IDs with the initial movies
          setExcludedMovieIds(new Set(movies.map((m: any) => m.id)));
        }
      } catch (err) {
        console.error('Failed to fetch popular movies:', err);
      }
    };
    fetchPopularMovies();
  }, []);

  const handlePreferenceSelect = async (movieId: number, rating: 'loved' | 'disliked' | 'unseen') => {
    if (rating === 'unseen') {
      // Remove from preferences
      setPreferences(prev => prev.filter(p => p.id !== movieId));
      
      // Fetch a single replacement movie
      try {
        const response = await fetch(`/api/popular?page=${popularPage}&count=1&exclude=${Array.from(excludedMovieIds).join(',')}`);
        const data = await response.json();
        if (response.ok && data.movies && data.movies.length > 0) {
          // Replace the specific movie in the list (keep exactly 6 movies)
          const newMovie = data.movies[0];
          setPopularMovies(prev => {
            // Ensure we're replacing, not adding
            const updated = prev.map(m => m.id === movieId ? newMovie : m);
            // Verify we still have exactly 6 movies
            return updated.length === 6 ? updated : prev;
          });
          // Add new movie to excluded set
          setExcludedMovieIds(prev => new Set([...prev, newMovie.id]));
          // Move to next page for future replacements
          setPopularPage(prev => prev + 1);
        }
      } catch (err) {
        console.error('Failed to fetch replacement movie:', err);
      }
    } else {
      setPreferences(prev => {
        const existing = prev.find(p => p.id === movieId);
        if (existing) {
          return prev.map(p => p.id === movieId ? { id: movieId, rating } : p);
        }
        return [...prev, { id: movieId, rating }];
      });
    }
  };

  const carouselTitle = useMemo(() => {
    const selected = moods.find((item) => item.key === mood);
    return selected?.label ?? "Chill";
  }, [mood]);

  const handleMoodSelect = async (nextMood: string) => {
    setMood(nextMood);
    const cleanSeed = seed.replace(/\s*\(\d{4}\)\s*$/, "").trim();
    await fetchMovies(nextMood, time, cleanSeed, decade);
    setStage("carousel");
  };

  const handleTimeSelect = async (nextTime: string) => {
    setTime(nextTime);
    if (stage === "carousel") {
      const cleanSeed = seed.replace(/\s*\(\d{4}\)\s*$/, "").trim();
      await fetchMovies(mood, nextTime, cleanSeed, decade);
    }
  };

  const handleDecadeSelect = async (nextDecade: string) => {
    setDecade(nextDecade);
    if (stage === "carousel") {
      const cleanSeed = seed.replace(/\s*\(\d{4}\)\s*$/, "").trim();
      await fetchMovies(mood, time, cleanSeed, nextDecade);
    }
  };

  const handleSeedSubmit = async () => {
    const cleanSeed = seed.replace(/\s*\(\d{4}\)\s*$/, "").trim();
    await fetchMovies(mood, time, cleanSeed, decade);
    setStage("carousel");
  };

  useEffect(() => {
    if (seed.trim().length < 2) {
      setSeedSuggestions([]);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: seed.trim() });
        const response = await fetch(`/api/search?${params.toString()}`);
        const data = await response.json();
        if (!response.ok) {
          setSeedSuggestions([]);
          return;
        }
        setSeedSuggestions(data.results ?? []);
      } catch {
        setSeedSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [seed]);

  return (
    <div className="relative h-screen max-h-screen overflow-hidden text-foreground flex flex-col">
      {/* Background gradients */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-10 top-16 h-64 w-64 rounded-full bg-[rgba(90,120,220,0.18)] blur-[90px]" />
        <div className="absolute right-10 top-24 h-52 w-52 rounded-full bg-[rgba(220,160,90,0.16)] blur-[80px]" />
        <div className="absolute bottom-10 left-1/3 h-72 w-72 rounded-full bg-[rgba(70,140,120,0.12)] blur-[100px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-4 py-3 md:px-6 flex-shrink-0">
        <div className="text-sm uppercase tracking-[0.3em] text-white/50">
          Movie Binger
        </div>
        <button
          className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.2em] text-white/70 transition hover:bg-white/10"
          onClick={() => setStage("question")}
        >
          Reset
        </button>
      </header>

      {/* Landing Page */}
      {stage === "question" && (
        <main className="relative z-10 mx-auto max-w-6xl flex-1 overflow-hidden px-4 md:px-6 py-4">
          <div className="glass-panel rounded-[28px] p-4 md:p-6 max-h-full overflow-y-auto">
            <div className="flex flex-col gap-4">
              <div>
                <p className="font-serif text-2xl text-white md:text-3xl">
                  What are you in the mood for tonight?
                </p>
                <p className="mt-2 text-sm text-white/55">
                  Pick a vibe. We will hand you the doors.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {moods.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => handleMoodSelect(item.key)}
                    className="group rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left text-base text-white/90 transition hover:border-white/30 hover:bg-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium tracking-wide">
                        {item.label}
                      </span>
                      <span className="text-xs uppercase tracking-[0.2em] text-white/40 group-hover:text-white/70">
                        Choose
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-white/40">
                    Or name a movie you like
                  </p>
                  <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center">
                    <input
                      list="seed-options"
                      value={seed}
                      onChange={(event) => setSeed(event.target.value)}
                      placeholder="Something like..."
                      className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80 outline-none transition focus:border-white/40"
                    />
                    <datalist id="seed-options">
                      {seedSuggestions.map((movie) => (
                        <option
                          key={movie.id}
                          value={`${movie.title}${movie.year ? ` (${movie.year})` : ""}`}
                        />
                      ))}
                    </datalist>
                    <button
                      className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white/20"
                      onClick={handleSeedSubmit}
                    >
                      Match vibe
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-white/40">
                    Optional. We will blend the vibe with similar picks.
                  </p>
                </div>
                <div>
                <p className="text-sm uppercase tracking-[0.3em] text-white/40">
                  How much time do you have?
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {timeOptions.map((option) => (
                    <button
                      key={option.key}
                      onClick={() => handleTimeSelect(option.key)}
                      className={`rounded-full border px-5 py-2 text-sm transition ${
                        time === option.key
                          ? "border-white/40 bg-white/15 text-white"
                          : "border-white/10 bg-white/5 text-white/70 hover:border-white/30"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                </div>
              </div>

              {/* Decade Filter */}
              <div className="mt-4">
                <p className="text-sm uppercase tracking-[0.3em] text-white/40">
                  Prefer a specific era?
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {decadeOptions.map((option) => (
                    <button
                      key={option.key}
                      onClick={() => handleDecadeSelect(option.key)}
                      className={`rounded-full border px-5 py-2 text-sm transition ${
                        decade === option.key
                          ? "border-white/40 bg-white/15 text-white"
                          : "border-white/10 bg-white/5 text-white/70 hover:border-white/30"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Movie Quiz */}
              <div className="mt-6">
                <button
                  className="flex w-full items-center justify-between text-left"
                  onClick={() => setShowQuiz(!showQuiz)}
                >
                  <div>
                    <p className="text-sm uppercase tracking-[0.3em] text-white/40">
                      Help us match your taste
                    </p>
                    <p className="mt-1 text-xs text-white/30">
                      Rate these popular movies
                    </p>
                  </div>
                  <span className="text-white/50">{showQuiz ? "▼" : "▶"}</span>
                </button>
              </div>

              {showQuiz && (
                <div className="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-3">
                    {popularMovies.map((movie) => {
                      const pref = preferences.find(p => p.id === movie.id);
                      return (
                        <div key={movie.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-white/5">
                          {movie.posterPath && (
                            <img
                              src={`/api/poster?path=${movie.posterPath}`}
                              alt={movie.title}
                              className="h-40 w-full object-cover opacity-60"
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
                          <div className="absolute bottom-0 left-0 right-0 p-4">
                            <p className="mb-3 text-sm font-medium text-white">{movie.title}</p>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handlePreferenceSelect(movie.id, 'loved')}
                                className={`flex-1 rounded-lg px-3 py-1.5 text-xs transition ${
                                  pref?.rating === 'loved'
                                    ? 'bg-green-500/30 text-green-200 border border-green-400/50'
                                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                                }`}
                              >
                                ❤️
                              </button>
                              <button
                                onClick={() => handlePreferenceSelect(movie.id, 'unseen')}
                                className={`flex-1 rounded-lg px-3 py-1.5 text-xs transition ${
                                  !pref
                                    ? 'bg-white/20 text-white/80'
                                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                                }`}
                              >
                                ?
                              </button>
                              <button
                                onClick={() => handlePreferenceSelect(movie.id, 'disliked')}
                                className={`flex-1 rounded-lg px-3 py-1.5 text-xs transition ${
                                  pref?.rating === 'disliked'
                                    ? 'bg-red-500/30 text-red-200 border border-red-400/50'
                                    : 'bg-white/10 text-white/60 hover:bg-white/20'
                                }`}
                              >
                                👎
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
            </div>
          </div>
        </main>
      )}

      {/* Carousel Page */}
      {stage === "carousel" && (
        <main className="relative z-10 w-full flex-1 overflow-hidden flex flex-col px-2">
          <div className="flex-1 flex flex-col">
            {/* Header Section */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3 px-4 flex-shrink-0">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                  Tonight's feature
                </p>
                <h2 className="font-serif text-xl text-white md:text-2xl">
                  {carouselTitle}
                </h2>
              </div>
              <button
                className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white/20"
                onClick={() => {
                  const cleanSeed = seed.replace(/\s*\(\d{4}\)\s*$/, "").trim();
                  fetchMovies(mood, time, cleanSeed, decade);
                }}
              >
                Show me different movies
              </button>
            </div>

            {/* Carousel Section */}
            <div className="flex-1 overflow-hidden">
              {loading && (
                <div className="flex h-full items-center justify-center rounded-[28px] bg-gradient-to-b from-[#1a1410] to-[#0a0806] text-amber-200/60">
                  Warming up your cozy selection...
                </div>
              )}

              {!loading && movies.length === 0 && (
                <div className="flex h-full items-center justify-center rounded-[28px] bg-gradient-to-b from-[#1a1410] to-[#0a0806] text-amber-200/60">
                  Nothing yet. Try another mood.
                </div>
              )}

              {!loading && movies.length > 0 && (
                <CozyCarousel
                  movies={movies}
                  activeIndex={activeIndex}
                  onActiveChange={setActiveIndex}
                  onMovieSelect={(index) => {
                    setActiveIndex(index);
                    setShowDetails(true);
                  }}
                />
              )}
            </div>

            {/* Error message */}
            {error && (
              <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            )}
          </div>
        </main>
      )}

      {/* Details Modal */}
      {showDetails && activeMovie && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-3xl rounded-[28px] p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-6 mb-6">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                  Now showing
                </p>
                <h3 className="mt-2 font-serif text-3xl text-white">
                  {activeMovie.title}
                </h3>
              </div>
              <button
                className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white/20"
                onClick={() => setShowDetails(false)}
              >
                Close
              </button>
            </div>

            {/* Trailer */}
            {activeMovie.trailerKey && (
              <div className="mb-6 aspect-video w-full overflow-hidden rounded-2xl">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${activeMovie.trailerKey}`}
                  title="Movie Trailer"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}

            {/* Movie Info */}
            <p className="text-sm text-white/70 mb-4">
              {activeMovie.overview ?? "No overview available."}
            </p>

            <div className="flex flex-wrap gap-3 text-xs uppercase tracking-[0.2em] text-white/50 mb-6">
              {activeMovie.runtime ? <span>{activeMovie.runtime} min</span> : null}
              {getYear(activeMovie.releaseDate) ? (
                <span>{getYear(activeMovie.releaseDate)}</span>
              ) : null}
              {activeMovie.genres?.map((genre) => (
                <span key={genre}>{genre}</span>
              ))}
            </div>

            {/* Rating */}
            <div className="mb-6 flex items-center gap-4">
              {activeMovie.rottenTomatoesScore && (
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🍅</span>
                  <span className="text-lg font-semibold text-red-400">
                    {activeMovie.rottenTomatoesScore}
                  </span>
                </div>
              )}
              {activeMovie.voteAverage && (
                <div className="flex items-center gap-2">
                  <span className="text-2xl">⭐</span>
                  <span className="text-lg font-semibold text-white/90">
                    {activeMovie.voteAverage.toFixed(1)}
                  </span>
                  <span className="text-sm text-white/50">/10</span>
                </div>
              )}
            </div>

            {/* Watch Providers */}
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-white/50 mb-3">
                Watch on
              </p>
              <div className="flex flex-wrap gap-3">
                {/* Stremio - Always available */}
                {activeMovie.imdbId && (
                  <a
                    href={`https://web.strem.io/#/detail/movie/${activeMovie.imdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-xl border border-purple-500/30 bg-purple-500/10"
                    title="Stremio (stream)"
                  >
                    <div className="flex h-12 w-12 items-center justify-center p-2">
                      <svg viewBox="0 0 24 24" fill="none" className="w-full h-full transition group-hover:scale-110">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" fill="#a78bfa" className="group-hover:fill-purple-300"/>
                        <path d="M8 8.5c0-.83.67-1.5 1.5-1.5h5c.83 0 1.5.67 1.5 1.5v1.17l-3.88 3.88c-.39.39-1.02.39-1.41 0L8 11.84V8.5zm7.5-3.5h-7C7.12 5 6 6.12 6 7.5v7c0 1.38 1.12 2.5 2.5 2.5h7c1.38 0 2.5-1.12 2.5-2.5v-7C18 6.12 16.88 5 15.5 5z" fill="#c084fc" className="group-hover:fill-purple-200"/>
                      </svg>
                    </div>
                    <div className="absolute inset-0 rounded-xl bg-gradient-to-t from-purple-500/30 to-transparent opacity-0 transition group-hover:opacity-100" />
                  </a>
                )}
                
                {/* Traditional providers */}
                {activeMovie.watchProviders?.map((provider, index) => (
                  <div
                    key={index}
                    className="group relative overflow-hidden rounded-xl"
                    title={`${provider.name} (${provider.type})`}
                  >
                    <img
                      src={`https://image.tmdb.org/t/p/original${provider.logoPath}`}
                      alt={provider.name}
                      className="h-12 w-12 rounded-xl object-cover transition group-hover:scale-110"
                    />
                    <div className="absolute inset-0 rounded-xl bg-gradient-to-t from-black/60 to-transparent opacity-0 transition group-hover:opacity-100" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
