"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { StoreImage } from "./store-image";

export type Slide = { eyebrow: string; heading: string; subheading: string; ctaLabel: string; href: string; imageUrl: string };

/** Auto-rotating hero (pauses on hover/focus and for reduced-motion users). */
export function HeroSlider({ slides, autoplay }: { slides: Slide[]; autoplay: boolean }) {
  const [i, setI] = React.useState(0);
  const [paused, setPaused] = React.useState(false);
  const n = slides.length;
  const go = React.useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  React.useEffect(() => {
    if (!autoplay || paused || n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => go(1), 5500);
    return () => clearInterval(t);
  }, [autoplay, paused, n, go]);

  return (
    <div
      className="group relative isolate h-full min-h-[260px] overflow-hidden sf-radius sm:min-h-[360px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Featured offers"
    >
      {slides.map((s, k) => (
        <div
          key={k}
          className={cn("absolute inset-0 transition-opacity duration-700 ease-out", k === i ? "z-10 opacity-100" : "pointer-events-none opacity-0")}
          aria-hidden={k !== i}
          role="group"
          aria-roledescription="slide"
          aria-label={`${k + 1} of ${n}`}
        >
          <div className="sf-img-ph absolute inset-0 -z-10" style={s.imageUrl ? undefined : { background: "linear-gradient(135deg, var(--s-primary), var(--s-accent))", animation: "none" }}>
            {s.imageUrl && <StoreImage src={s.imageUrl} alt="" sizes="(min-width: 1024px) 66vw, 100vw" priority={k === 0} className={k === i ? "sf-kenburns" : ""} />}
          </div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
          <div className="flex h-full max-w-xl flex-col justify-center p-6 text-white sm:p-10">
            {s.eyebrow && <span className="mb-3 inline-flex w-fit rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] backdrop-blur">{s.eyebrow}</span>}
            <h2 className="sf-h text-3xl leading-tight sm:text-5xl" style={{ color: "#fff" }}>{s.heading}</h2>
            {s.subheading && <p className="mt-3 max-w-md text-sm opacity-90 sm:text-base">{s.subheading}</p>}
            {s.ctaLabel && (
              <Link href={s.href} tabIndex={k === i ? 0 : -1} className="sf-btn mt-6 w-fit">
                {s.ctaLabel}
              </Link>
            )}
          </div>
        </div>
      ))}
      {n > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} aria-label="Previous slide" className="absolute left-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Next slide" className="absolute right-3 top-1/2 z-20 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-black opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100">
            <ChevronRight className="size-5" />
          </button>
          <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center gap-1.5">
            {slides.map((_, k) => (
              <button key={k} type="button" onClick={() => setI(k)} aria-label={`Go to slide ${k + 1}`} aria-current={k === i} className={cn("h-1.5 rounded-full bg-white transition-all", k === i ? "w-6" : "w-1.5 opacity-60 hover:opacity-90")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Live countdown to the vendor's real deal end time. Renders nothing until mounted (no hydration drift). */
export function Countdown({ endsAt, className }: { endsAt: string; className?: string }) {
  const end = React.useMemo(() => Date.parse(endsAt), [endsAt]);
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now == null || Number.isNaN(end)) return null;
  if (end <= now) return <span className={cn("text-sm font-semibold", className)}>Deal ended</span>;
  const p = parts(end - now);
  const cells = [...(p.d > 0 ? [[p.d, "d"] as const] : []), [p.h, "h"] as const, [p.m, "m"] as const, [p.s, "s"] as const];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", className)} role="timer" aria-label={`Ends in ${p.d ? `${p.d} days ` : ""}${p.h} hours ${p.m} minutes`}>
      <span className="opacity-90">Ends in</span>
      {cells.map(([v, u]) => (
        <span key={u} className="tabular inline-flex min-w-[2.1rem] items-baseline justify-center rounded-md bg-black/25 px-1.5 py-0.5">
          {String(v).padStart(2, "0")}
          <span className="ml-0.5 text-[10px] font-medium opacity-80">{u}</span>
        </span>
      ))}
    </span>
  );
}
