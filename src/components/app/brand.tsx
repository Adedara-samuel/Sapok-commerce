import { cn } from "@/lib/utils";

/**
 * Oja mark: a rounded "O" that is also a market bag (handle on top), with a
 * warm coin at its centre. Inline SVG so it inherits sizing and needs no request.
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
      <path d="M35 38V30a15 15 0 0 1 30 0v8" fill="none" stroke="url(#oja-g)" strokeWidth="9" strokeLinecap="round" />
      <circle cx="50" cy="62" r="27" fill="none" stroke="url(#oja-g)" strokeWidth="13" />
      <circle cx="50" cy="62" r="8" fill="url(#oja-coin)" />
    </svg>
  );
}

export function OjaLogo({ className, suffix, byline = true }: { className?: string; suffix?: string; byline?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <OjaMark />
      <span className="flex items-baseline gap-1.5 whitespace-nowrap leading-none">
        <span className="font-display text-[21px] font-extrabold lowercase tracking-tight text-ink">oja</span>
        {byline && <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">by SAPOK</span>}
      </span>
      {suffix && (
        <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wider text-brand">
          {suffix}
        </span>
      )}
    </span>
  );
}
