import { cx } from "./cx";

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")";

/** Fixed, decorative projection-room layers: beam, grain, vignette. */
export function Atmosphere({ intensity = "rest" }: { intensity?: "rest" | "reveal" }) {
  return (
    <div aria-hidden="true" data-intensity={intensity} className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className={cx("absolute inset-0 transition-opacity duration-[var(--dur-slow)] ease-projector", intensity === "reveal" ? "opacity-100" : "opacity-60")}
        style={{
          background:
            "radial-gradient(ellipse 60% 45% at 50% -8%, rgba(255,214,150,var(--beam-opacity)), transparent 70%)," +
            "conic-gradient(from 180deg at 50% -12%, transparent 164deg, rgba(255,220,170,.10) 180deg, transparent 196deg)",
        }}
      />
      <div className="absolute -inset-[10%] opacity-[0.07] mix-blend-overlay [animation:grain_1.2s_steps(4)_infinite]" style={{ backgroundImage: GRAIN }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.65) 100%)" }} />
    </div>
  );
}
