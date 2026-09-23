import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export function Chip({ selected, className, type = "button", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(
        "min-h-11 rounded-full border px-4 text-sm transition-colors duration-[var(--dur-fast)]",
        selected ? "border-amber bg-amber/15 text-paper" : "border-paper/15 text-paper/70 hover:border-paper/40",
        className,
      )}
      {...rest}
    />
  );
}
