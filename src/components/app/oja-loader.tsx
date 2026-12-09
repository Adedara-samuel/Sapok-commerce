import { cn } from "@/lib/utils";
import { OjaWordmark } from "./brand";

/** Animated Oja bag: the coin drops in, the bag bounces as it lands. */
export function OjaLoaderMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("size-16", className)} aria-hidden>
      <defs>
        <linearGradient id="ol-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#00a37e" />
        </linearGradient>
        <linearGradient id="ol-c" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <circle className="oja-load-coin" cx="50" cy="16" r="8.5" fill="url(#ol-c)" />
      <g className="oja-load-bag">
        <path d="M37 38v-7a13 13 0 0 1 26 0v7" fill="none" stroke="url(#ol-g)" strokeWidth="7.5" strokeLinecap="round" />
        <path d="M22 38h56a4 4 0 0 1 4 4l-3 40a10 10 0 0 1-10 9H31a10 10 0 0 1-10-9l-3-40a4 4 0 0 1 4-4z" fill="url(#ol-g)" />
        <circle cx="50" cy="64" r="12" fill="none" stroke="#ffffff" strokeWidth="7" />
      </g>
    </svg>
  );
}

/** Thin indeterminate progress bar pinned to the top of the viewport. */
export function TopProgress({ className, color = "var(--brand)", tail = "#f97316" }: { className?: string; color?: string; tail?: string }) {
  return (
    <div className={cn("pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] overflow-hidden", className)} aria-hidden>
      <div className="oja-progress h-full w-1/3 rounded-full" style={{ background: `linear-gradient(90deg, transparent, ${color}, ${tail})` }} />
    </div>
  );
}

/** Full-screen branded loader for app pages (marketing, sign-in, demo). */
export function OjaPageLoader({ label = "Opening your market…" }: { label?: string }) {
  return (
    <div className="oja-loader-in fixed inset-0 z-50 grid place-items-center bg-canvas/95 backdrop-blur-sm" role="status" aria-live="polite">
      <TopProgress />
      <div className="oja-rise flex flex-col items-center">
        <div className="relative">
          <div className="absolute inset-0 -z-10 scale-150 rounded-full opacity-50 blur-2xl" style={{ background: "var(--brand-glow)" }} aria-hidden />
          <OjaLoaderMark className="size-20" />
        </div>
        <OjaWordmark className="mt-4 h-7 text-ink" />
        <p className="mt-3 text-sm font-medium text-muted">{label}</p>
        <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-surface-3">
          <div className="oja-progress h-full w-1/2 rounded-full bg-gradient-to-r from-brand to-accent" />
        </div>
      </div>
    </div>
  );
}

/** Dashboard/admin content loader: top bar + page skeleton + small branded spinner. */
export function OjaPanelLoader({ label = "Loading…" }: { label?: string }) {
  const block = "animate-pulse rounded-xl bg-surface-3/70";
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <TopProgress />
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <div className={`h-8 w-56 ${block}`} />
          <div className={`h-4 w-80 max-w-full ${block}`} />
        </div>
        <div className={`hidden h-10 w-32 sm:block ${block}`} />
      </div>
      <div className="relative">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`h-[104px] ${block}`} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <div className={`mt-6 h-72 ${block}`} />
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center rounded-2xl border border-line bg-surface/90 px-6 py-5 shadow-lg backdrop-blur">
            <OjaLoaderMark className="size-12" />
            <p className="mt-2 text-sm font-medium text-ink-2">{label}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
