"use client";
import type { KeyboardEvent } from "react";
import { cx } from "./cx";

type Props = {
  value: number | null;
  onChange?: (v: number | null) => void;
  liked?: boolean;
  onLikedChange?: (liked: boolean) => void;
  readOnly?: boolean;
  label?: string;
};

const clampRating = (v: number) => Math.min(5, Math.max(0.5, v));

function Star({ fill }: { fill: 0 | 0.5 | 1 }) {
  return (
    <span className="relative inline-block h-11 w-11 text-4xl leading-[2.75rem]" aria-hidden="true">
      <span className="absolute inset-0 text-paper/20">★</span>
      <span className="absolute inset-0 overflow-hidden text-amber" style={{ width: `${fill * 100}%` }}>★</span>
    </span>
  );
}

export function StarRating({ value, onChange, liked, onLikedChange, readOnly, label = "Rating" }: Props) {
  const v = value ?? 0;
  const stars = [1, 2, 3, 4, 5].map((i) => (v >= i ? 1 : v >= i - 0.5 ? 0.5 : 0) as 0 | 0.5 | 1);

  if (readOnly) {
    return (
      <span role="img" aria-label={`${v} stars`} className="inline-flex">
        {stars.map((f, i) => <Star key={i} fill={f} />)}
      </span>
    );
  }

  const set = (next: number) => onChange?.(value === next ? null : next);
  const onKeyDown = (e: KeyboardEvent) => {
    const map: Record<string, () => number | null> = {
      ArrowRight: () => clampRating(v + 0.5),
      ArrowUp: () => clampRating(v + 0.5),
      ArrowLeft: () => clampRating(v - 0.5),
      ArrowDown: () => clampRating(v - 0.5),
      Home: () => null,
      End: () => 5,
    };
    if (!map[e.key]) return;
    e.preventDefault();
    onChange?.(map[e.key]());
  };

  return (
    <div className="inline-flex items-center gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={v}
        aria-valuetext={value === null ? "Not rated" : `${v} stars`}
        onKeyDown={onKeyDown}
        className="inline-flex rounded-md"
      >
        {stars.map((fill, i) => (
          <span key={i} className="relative">
            <Star fill={fill} />
            {/* Half-star buttons: 22×44px (exception to 44px rule, fits 390px width) */}
            <button type="button" tabIndex={-1} aria-label={`Rate ${i + 0.5} stars`} onClick={() => set(i + 0.5)} className="absolute inset-y-0 left-0 w-1/2" />
            <button type="button" tabIndex={-1} aria-label={`Rate ${i + 1} stars`} onClick={() => set(i + 1)} className="absolute inset-y-0 right-0 w-1/2" />
          </span>
        ))}
      </div>
      {onLikedChange && (
        <button
          type="button"
          aria-label="Like"
          aria-pressed={!!liked}
          onClick={() => onLikedChange(!liked)}
          className={cx("min-h-11 min-w-11 text-2xl transition-colors", liked ? "text-neon-red" : "text-paper/30 hover:text-paper/60")}
        >
          ♥
        </button>
      )}
    </div>
  );
}
