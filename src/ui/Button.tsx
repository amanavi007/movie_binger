import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger";
  size?: "md" | "lg";
};

const VARIANTS = {
  primary: "bg-amber text-ink hover:bg-amber-bright",
  ghost: "border border-amber/40 text-paper hover:border-amber hover:bg-amber/10",
  danger: "border border-danger/60 text-danger hover:bg-danger/10",
};

export function Button({ variant = "ghost", size = "md", className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={cx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium transition-colors duration-[var(--dur-fast)] disabled:opacity-40",
        size === "lg" ? "px-7 text-base" : "px-5 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    />
  );
}
