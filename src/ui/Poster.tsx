import Image from "next/image";
import { cx } from "./cx";

export const tmdbImage = (path: string, size: "w92" | "w185" | "w342" | "w500" | "w780") =>
  `https://image.tmdb.org/t/p/${size}${path}`;

const SIZES = {
  sm: { w: 92, h: 138, tmdb: "w185" as const },
  md: { w: 160, h: 240, tmdb: "w342" as const },
  lg: { w: 280, h: 420, tmdb: "w500" as const },
};

type Props = { path?: string; title: string; size?: keyof typeof SIZES; rtScore?: string; priority?: boolean; className?: string };

export function Poster({ path, title, size = "md", rtScore, priority, className }: Props) {
  const s = SIZES[size];
  return (
    <div
      className={cx("relative shrink-0 overflow-hidden rounded-[var(--radius-card)] bg-ink-3 shadow-[0_18px_50px_rgba(255,200,120,.12)]", className)}
      style={{ width: s.w, aspectRatio: "2 / 3" }}
    >
      {path ? (
        <Image src={tmdbImage(path, s.tmdb)} alt={`${title} poster`} width={s.w} height={s.h} priority={priority} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-end bg-gradient-to-b from-ink-3 to-ink p-3">
          <span className="font-display text-sm leading-tight text-paper/80">{title}</span>
        </div>
      )}
      {rtScore && (
        <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-paper">🍅 {rtScore}</span>
      )}
    </div>
  );
}
