import { cn } from "@/lib/utils";

/** SAPOK mark, inline so it inherits sizing and needs no request. */
export function SapokMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("size-7", className)} aria-hidden>
      <defs>
        <linearGradient id="sapok-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5eead4" />
          <stop offset="1" stopColor="#00a37e" />
        </linearGradient>
      </defs>
      <path
        fill="url(#sapok-g)"
        d="M84 10C64 11 38 14 27 25C15 37 20 51 36 57L56 64C63 67 63 73 56 77C46 83 30 86 14 89C30 92 54 93 69 87C85 81 89 66 79 56C72 49 62 46 52 42L45 39C38 36 38 31 45 28C55 22 68 16 84 10Z"
      />
    </svg>
  );
}

export function SapokLogo({ className, suffix }: { className?: string; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <SapokMark />
      <span className="font-display text-[15px] font-bold leading-none tracking-tight text-ink">
        SAPOK <span className="font-semibold text-brand">Commerce</span>
        {suffix && <span className="ml-1.5 align-middle text-[11px] font-medium uppercase tracking-wider text-muted">{suffix}</span>}
      </span>
    </span>
  );
}
