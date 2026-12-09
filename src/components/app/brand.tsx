import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Oja mark: a market bag carrying the "o", with a warm coin above it: the same
 * coin that dots the j in the wordmark. Inline SVG so it inherits sizing and
 * needs no request.
 */
export function OjaMark({ className }: { className?: string }) {
  // Unique ids: the logo can appear several times per page, and a gradient defined
  // inside a hidden (display:none) copy would leave the visible copy unpainted.
  const uid = useId().replace(/:/g, "");
  const g = `oja-g-${uid}`;
  const coin = `oja-coin-${uid}`;
  return (
    <svg viewBox="0 0 100 100" className={cn("size-7", className)} aria-hidden>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#00a37e" />
        </linearGradient>
        <linearGradient id={coin} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <path d="M37 38v-7a13 13 0 0 1 26 0v7" fill="none" stroke={`url(#${g})`} strokeWidth="7.5" strokeLinecap="round" />
      <path d="M22 38h56a4 4 0 0 1 4 4l-3 40a10 10 0 0 1-10 9H31a10 10 0 0 1-10-9l-3-40a4 4 0 0 1 4-4z" fill={`url(#${g})`} />
      <circle cx="50" cy="64" r="12" fill="none" stroke="#ffffff" strokeWidth="7" />
      <circle cx="84" cy="17" r="8.5" fill={`url(#${coin})`} />
    </svg>
  );
}

/**
 * Custom "oja" lettering (not a font): geometric bowls that echo the bag ring
 * in the mark, a single-storey "a", and the j's dot drawn as the orange coin.
 * Letters use currentColor so the wordmark adapts to light and dark surfaces.
 */
export function OjaWordmark({ className, title = "Oja" }: { className?: string; title?: string }) {
  const dot = `oja-dot-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 92 60" className={cn("h-6 w-auto", className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id={dot} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
        <circle cx="18" cy="30.5" r="13" />
        <path d="M44 20v25.5a10.5 10.5 0 0 1-10.5 10.5" />
        <circle cx="70.5" cy="30.5" r="13" />
        <path d="M84 18.5v26" />
      </g>
      <circle cx="44" cy="8.5" r="5.8" fill={`url(#${dot})`} />
    </svg>
  );
}

export function OjaLogo({ className, suffix, byline = true }: { className?: string; suffix?: string; byline?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <OjaMark />
      <span className="flex items-end gap-1.5 whitespace-nowrap leading-none">
        <OjaWordmark className="h-[22px] text-ink" />
        {byline && <span className="mb-[3px] text-[9.5px] font-semibold uppercase tracking-[0.16em] text-muted">by SAPOK</span>}
      </span>
      {suffix && (
        <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-brand">
          {suffix}
        </span>
      )}
    </span>
  );
}
