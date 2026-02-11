"use client";

import { useEffect, useMemo, useState } from "react";
import HallwayScene from "@/components/HallwayScene";

type Movie = {
  id: number;
  title: string;
  overview?: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
  runtime?: number;
  genres?: string[];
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

const getTagline = (overview?: string) => {
  if (!overview) return "A new story to slip into.";
  const sentence = overview.split(".")[0];
  if (sentence.length > 90) return `${sentence.slice(0, 90)}...`;
  return `${sentence}.`;
};

const getYear = (releaseDate?: string) => {
  if (!releaseDate) return "";
  return releaseDate.split("-")[0];
};

export default function Home() {
  const [stage, setStage] = useState<"question" | "hallway">("question");
  const [mood, setMood] = useState("chill");
  const [time, setTime] = useState("any");
  const [seed, setSeed] = useState("");
  const [seedSuggestions, setSeedSuggestions] = useState<
    { id: number; title: string; year: string }[]
  >([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hallwayFocused, setHallwayFocused] = useState(false);

  const activeMovie = movies[activeIndex];

  const fetchMovies = async (
    nextMood: string,
    nextTime: string,
    nextSeed: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        mood: nextMood,
        time: nextTime === "any" ? "" : nextTime,
        seed: nextSeed,
      });

      const response = await fetch(`/api/recommend?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error ?? "Unable to load movies");
      }

      setMovies(data.movies ?? []);
      setActiveIndex(0);
    } catch (err: any) {
      setError(err.message ?? "Unable to load movies");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeIndex >= movies.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, movies.length]);

  const hallwayTitle = useMemo(() => {
    const selected = moods.find((item) => item.key === mood);
    return selected?.label ?? "Chill";
  }, [mood]);

  const handleMoodSelect = async (nextMood: string) => {
    setMood(nextMood);
    await fetchMovies(nextMood, time, seed);
    setStage("hallway");
  };

  const handleTimeSelect = async (nextTime: string) => {
    setTime(nextTime);
    if (stage === "hallway") {
      await fetchMovies(mood, nextTime, seed);
    }
  };

  const handleSeedSubmit = async () => {
    if (stage !== "hallway") return;
    await fetchMovies(mood, time, seed);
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
    <div className="relative min-h-screen overflow-hidden px-6 py-6 text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-10 top-16 h-64 w-64 rounded-full bg-[rgba(90,120,220,0.18)] blur-[90px]" />
        <div className="absolute right-10 top-24 h-52 w-52 rounded-full bg-[rgba(220,160,90,0.16)] blur-[80px]" />
        <div className="absolute bottom-10 left-1/3 h-72 w-72 rounded-full bg-[rgba(70,140,120,0.12)] blur-[100px]" />
      </div>

      <header className="relative z-10 flex items-center justify-between">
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

      <main
        className={`relative z-10 mx-auto max-w-6xl ${
          stage === "hallway" ? "mt-2" : "mt-8"
        }`}
      >
        <section
          className={`transition-all duration-700 ${
            stage === "question" ? "opacity-100 translate-y-0" : "pointer-events-none opacity-0 -translate-y-6"
          }`}
        >
          <div className="glass-panel rounded-[28px] p-10 md:p-14">
            <div className="flex flex-col gap-8">
              <div>
                <p className="font-serif text-3xl text-white md:text-4xl">
                  What are you in the mood for tonight?
                </p>
                <p className="mt-3 text-sm text-white/55">
                  Pick a vibe. We will hand you the doors.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {moods.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => handleMoodSelect(item.key)}
                    className="group rounded-2xl border border-white/10 bg-white/5 px-6 py-5 text-left text-lg text-white/90 transition hover:border-white/30 hover:bg-white/10"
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

              <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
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
            </div>
          </div>
        </section>

        <section
          className={`transition-all duration-700 ${
            stage === "hallway" ? "opacity-100 translate-y-0" : "pointer-events-none opacity-0 translate-y-6"
          }`}
        >
            <div className="glass-panel relative mt-2 overflow-hidden rounded-[32px] px-6 py-8 md:px-10 md:py-10">
            <div className="hallway-atmosphere pointer-events-none">
              <div className="hallway-wall hallway-wall-left" />
              <div className="hallway-wall hallway-wall-right" />
              <div className="hallway-floor" />
              <div className="hallway-rail" />
              <div className="hallway-sconce hallway-sconce-left" />
              <div className="hallway-sconce hallway-sconce-right" />
            </div>

            <div className="relative z-10">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-white/50">
                    Tonight's hallway
                  </p>
                  <h2 className="font-serif text-3xl text-white md:text-4xl">
                    {hallwayTitle}
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className="rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs uppercase tracking-[0.2em] text-white/80 transition hover:bg-white/20"
                    onClick={() => fetchMovies(mood, time, seed)}
                  >
                    Show me different movies
                  </button>
                </div>
              </div>

              <div className="relative mt-6">
                <div className="pointer-events-none absolute inset-x-0 bottom-0 top-14 rounded-[28px] bg-gradient-to-b from-transparent via-black/10 to-black/60" />
                <div
                  className={`hallway-canvas ${
                    hallwayFocused ? "ring-2 ring-[color:var(--accent)]/50" : ""
                  }`}
                  tabIndex={0}
                  role="application"
                  onPointerDown={() => setHallwayFocused(true)}
                  onBlur={() => setHallwayFocused(false)}
                >
                  {loading && (
                    <div className="flex h-full items-center justify-center text-white/60">
                      Finding the doors...
                    </div>
                  )}

                  {!loading && movies.length === 0 && (
                    <div className="flex h-full items-center justify-center text-white/60">
                      Nothing yet. Try another mood.
                    </div>
                  )}

                  {!loading && movies.length > 0 && (
                    <HallwayScene
                      movies={movies}
                      activeIndex={activeIndex}
                      onActiveChange={setActiveIndex}
                      isActive={hallwayFocused}
                    />
                  )}
                </div>
              </div>

              {error && (
                <div className="mt-6 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                  {error}
                </div>
              )}

              {activeMovie && !loading && (
                <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  <div className="max-w-2xl">
                    <p className="text-xs uppercase tracking-[0.3em] text-white/40">Focused door</p>
                    <h3 className="mt-2 font-serif text-3xl text-white">
                      {activeMovie.title}
                    </h3>
                    <p className="mt-3 text-sm text-white/70">
                      {getTagline(activeMovie.overview)}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3 text-xs uppercase tracking-[0.2em] text-white/50">
                      {activeMovie.runtime ? <span>{activeMovie.runtime} min</span> : null}
                      {getYear(activeMovie.releaseDate) ? (
                        <span>{getYear(activeMovie.releaseDate)}</span>
                      ) : null}
                      {activeMovie.genres?.slice(0, 2).map((genre) => (
                        <span key={genre}>{genre}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button className="accent-glow rounded-full bg-[color:var(--accent)] px-7 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-black transition hover:scale-[1.02]">
                      I'll watch this
                    </button>
                    <div className="text-xs uppercase tracking-[0.2em] text-white/40">
                      Click the hallway to use arrow keys
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
