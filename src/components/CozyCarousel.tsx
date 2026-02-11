"use client";

import { useEffect, useState } from "react";

type Movie = {
  id: number;
  title: string;
  overview?: string;
  posterPath?: string;
  releaseDate?: string;
  runtime?: number;
  genres?: string[];
  voteAverage?: number;
  rottenTomatoesScore?: string;
};

type CozyCarouselProps = {
  movies: Movie[];
  activeIndex: number;
  onActiveChange: (index: number) => void;
  onMovieSelect: (index: number) => void;
};

export default function CozyCarousel({
  movies,
  activeIndex,
  onActiveChange,
  onMovieSelect,
}: CozyCarouselProps) {
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onActiveChange(Math.max(0, activeIndex - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onActiveChange(Math.min(movies.length - 1, activeIndex + 1));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onMovieSelect(activeIndex);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, movies.length, onActiveChange, onMovieSelect]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStart - touchEnd > 75) {
      // Swipe left
      onActiveChange(Math.min(movies.length - 1, activeIndex + 1));
    }
    if (touchStart - touchEnd < -75) {
      // Swipe right
      onActiveChange(Math.max(0, activeIndex - 1));
    }
  };

  const getYear = (releaseDate?: string) => {
    if (!releaseDate) return "";
    return releaseDate.split("-")[0];
  };

  const getVisibleMovies = () => {
    const visible = [];
    for (let i = -2; i <= 2; i++) {
      const index = activeIndex + i;
      if (index >= 0 && index < movies.length) {
        visible.push({ movie: movies[index], offset: i, index });
      }
    }
    return visible;
  };

  const visibleMovies = getVisibleMovies();
  const activeMovie = movies[activeIndex];

  return (
    <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-b from-[#1a1410] via-[#0f0b08] to-[#0a0806] pb-6 pt-8" style={{ minHeight: "calc(100vh - 200px)" }}>
      {/* Ambient glow */}
      <div className="pointer-events-none absolute inset-0">
        <div
          className="absolute left-1/2 top-[45%] h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[120px]"
          style={{
            background: "radial-gradient(circle, rgba(255,160,80,0.5) 0%, rgba(255,100,50,0.3) 40%, transparent 70%)",
          }}
        />
      </div>

      {/* Fireplace glow at bottom */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[200px]">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background: "linear-gradient(to top, rgba(255,120,50,0.4) 0%, rgba(255,80,30,0.2) 40%, transparent 100%)",
          }}
        />
        {/* Flickering effect */}
        <div
          className="absolute inset-0 animate-pulse opacity-40"
          style={{
            background: "linear-gradient(to top, rgba(255,140,60,0.3) 0%, transparent 50%)",
            animationDuration: "3s",
          }}
        />
      </div>

      {/* Carousel */}
      <div
        className="relative mx-auto h-[650px] w-full px-4"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative h-full">
          {visibleMovies.map(({ movie, offset, index }) => {
            const isActive = offset === 0;
            const posterUrl = movie.posterPath
              ? `/api/poster?path=${encodeURIComponent(movie.posterPath)}`
              : null;

            // Calculate position and scale
            const translateX = offset * 400;
            const scale = isActive ? 1 : 0.7;
            const opacity = isActive ? 1 : Math.max(0.3, 1 - Math.abs(offset) * 0.35);
            const zIndex = isActive ? 20 : 10 - Math.abs(offset);
            const blur = isActive ? 0 : Math.abs(offset) * 2;

            return (
              <div
                key={movie.id}
                className="absolute left-1/2 top-[95%] -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out"
                style={{
                  transform: `translate(calc(-50% + ${translateX}px), -50%) scale(${scale})`,
                  opacity,
                  zIndex,
                  filter: `blur(${blur}px)`,
                }}
              >
                <div
                  className="group relative cursor-pointer select-none"
                  onClick={() => {
                    if (isActive) {
                      onMovieSelect(index);
                    } else {
                      onActiveChange(index);
                    }
                  }}
                >
                  {/* Poster */}
                  <div className="relative h-[550px] w-[367px] overflow-hidden rounded-2xl shadow-2xl">
                    {/* Glow effect for active poster */}
                    {isActive && (
                      <div
                        className="absolute -inset-4 rounded-3xl opacity-60 blur-2xl"
                        style={{
                          background:
                            "radial-gradient(circle, rgba(255,180,100,0.6) 0%, rgba(255,120,60,0.3) 50%, transparent 70%)",
                        }}
                      />
                    )}

                    {/* Poster image */}
                    <div className="relative h-full w-full overflow-hidden rounded-2xl border-2 border-white/10 bg-gradient-to-br from-[#1a1410] to-[#0f0b08]">
                      {posterUrl ? (
                        <img
                          src={posterUrl}
                          alt={movie.title}
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-white/20">
                          No Poster
                        </div>
                      )}

                      {/* Rating badge */}
                      {movie.rottenTomatoesScore && (
                        <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-lg bg-black/80 backdrop-blur-sm px-2.5 py-1.5 shadow-lg">
                          <span className="text-base">🍅</span>
                          <span className="text-sm font-semibold text-red-400">
                            {movie.rottenTomatoesScore}
                          </span>
                        </div>
                      )}

                      {/* Overlay gradient */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    </div>

                    {/* Hover info */}
                    {isActive && (
                      <div className="absolute bottom-0 left-0 right-0 translate-y-0 p-4 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                        <div className="text-sm text-white/80">
                          Click to see details
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Movie info */}
      {activeMovie && (
        <div className="relative z-30 mx-auto mt-4 max-w-3xl px-6 text-center">
          <h3 className="font-serif text-3xl text-white drop-shadow-lg md:text-4xl">
            {activeMovie.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs uppercase tracking-[0.2em] text-amber-200/70">
            {getYear(activeMovie.releaseDate) && (
              <span>{getYear(activeMovie.releaseDate)}</span>
            )}
            {activeMovie.runtime && <span>{activeMovie.runtime} min</span>}
            {activeMovie.genres?.slice(0, 2).map((genre) => (
              <span key={genre}>{genre}</span>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/70">
            {activeMovie.overview
              ? activeMovie.overview.length > 220
                ? `${activeMovie.overview.slice(0, 220)}...`
                : activeMovie.overview
              : "No description available."}
          </p>

          {/* Navigation hints */}
          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              onClick={() => onActiveChange(Math.max(0, activeIndex - 1))}
              disabled={activeIndex === 0}
              className="rounded-full border border-amber-200/20 bg-black/30 p-2 text-amber-200/70 backdrop-blur-sm transition hover:border-amber-200/40 hover:bg-black/50 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            <button
              onClick={() => onMovieSelect(activeIndex)}
              className="rounded-full border border-amber-300/40 bg-gradient-to-br from-amber-500 to-orange-600 px-8 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white shadow-lg transition hover:scale-105 hover:shadow-xl"
              style={{
                boxShadow: "0 0 30px rgba(255,160,80,0.4)",
              }}
            >
              Watch This
            </button>

            <button
              onClick={() =>
                onActiveChange(Math.min(movies.length - 1, activeIndex + 1))
              }
              disabled={activeIndex === movies.length - 1}
              className="rounded-full border border-amber-200/20 bg-black/30 p-2 text-amber-200/70 backdrop-blur-sm transition hover:border-amber-200/40 hover:bg-black/50 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>

          <div className="mt-4 text-xs uppercase tracking-[0.2em] text-amber-200/40">
            {activeIndex + 1} of {movies.length} • Swipe or use ← → arrows
          </div>
        </div>
      )}
    </div>
  );
}
