import type { CSSProperties, ReactNode } from "react";

type Props = { label: string; title: string; subtitle?: string; animateIn?: boolean; celebrate?: boolean; children?: ReactNode };

const CONFETTI = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return { "--dx": `${Math.round(Math.cos(angle) * 180)}px`, "--dy": `${Math.round(Math.sin(angle) * 140)}px`, animationDelay: `${(i % 4) * 60}ms` } as CSSProperties;
});

/** The ONLY place the neon-marquee style is allowed. Reserve for big moments (spec §3). */
export function Marquee({ label, title, subtitle, animateIn = true, celebrate = false, children }: Props) {
  return (
    <section role="status" aria-live="polite" data-animate={animateIn} data-celebrate={celebrate} className="relative mx-auto w-full max-w-md px-3 py-4">
      <div className="marquee-frame">
        <p className="marquee-label text-sm">{label}</p>
        <h2 className="marquee-title mt-1 text-5xl sm:text-6xl">{title}</h2>
        {subtitle && <p className="mt-2 font-display text-sm italic text-paper/80">{subtitle}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
      {celebrate && (
        <div className="marquee-confetti" aria-hidden="true">
          {CONFETTI.map((style, i) => <span key={i} style={style} />)}
        </div>
      )}
    </section>
  );
}
