import { cn } from "@/lib/utils";

/**
 * Oja mark: a rounded "O" that is also a market basket (wide handle on its
 * shoulders), with a warm coin dropping in: the same coin that dots the j in
 * the wordmark. Inline SVG so it inherits sizing and needs no request.
 */
export function OjaMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("size-7", className)} aria-hidden>
      <defs>
        <linearGradient id="oja-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#00a37e" />
        </linearGradient>
        <linearGradient id="oja-coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <path d="M28.5 40C27 19 73 19 71.5 40" fill="none" stroke="url(#oja-g)" strokeWidth="8.5" strokeLinecap="round" />
      <circle cx="50" cy="62" r="28" fill="none" stroke="url(#oja-g)" strokeWidth="12.5" />
      <circle cx="83" cy="20" r="9" fill="url(#oja-coin)" />
    </svg>
  );
}

/**
 * Custom "oja" lettering (not a font): geometric bowls that echo the bag ring
 * in the mark, a single-storey "a", and the j's dot drawn as the orange coin.
 * Letters use currentColor so the wordmark adapts to light and dark surfaces.
 */
export function OjaWordmark({ className, title = "Oja" }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 92 60" className={cn("h-6 w-auto", className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id="oja-dot" x1="0" y1="0" x2="1" y2="1">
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
      <circle cx="44" cy="8.5" r="5.8" fill="url(#oja-dot)" />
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
