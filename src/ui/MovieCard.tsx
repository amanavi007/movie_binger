import type { ReactNode } from "react";
import type { Movie } from "@/lib/contracts/movies";
import { Poster } from "./Poster";

export const formatRuntime = (min?: number) => (min ? `${Math.floor(min / 60)}h ${min % 60}m` : undefined);

export function MovieCard({ movie, children, size = "md" }: { movie: Movie; children?: ReactNode; size?: "sm" | "md" }) {
  const meta = [movie.year, formatRuntime(movie.runtime)].filter(Boolean).join(" · ");
  return (
    <article className="flex w-fit flex-col gap-2">
      <Poster path={movie.posterPath} title={movie.title} size={size} rtScore={movie.rtScore} />
      <div className="max-w-[160px]">
        <h3 className="font-display text-base leading-tight">{movie.title}</h3>
        {meta && <p className="text-xs text-paper/50">{meta}</p>}
      </div>
      {children}
    </article>
  );
}
