"use client";

import * as React from "react";

/** Cycles through words with a soft blur-and-slide transition. Static (first word) for reduced-motion users. */
export function RotatingWord({ words, interval = 2600, className }: { words: string[]; interval?: number; className?: string }) {
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "");
  // The gradient (className) goes on the visible word only: background-clip:text on a
  // parent would also paint the hidden width-holder and screen-reader text.
  return (
    <>
      <span className="relative inline-grid" aria-hidden>
        {/* Reserves the width of the longest word so the line never jumps. */}
        <span className="invisible col-start-1 row-start-1">{longest}</span>
        <span key={i} className={`oja-word col-start-1 row-start-1 ${className ?? ""}`} style={{ animationDuration: `${interval}ms` }}>
          {words[i]}
        </span>
      </span>
      <span className="sr-only">{words[0]}</span>
    </>
  );
}

/** Live countdown to the promo's real end date (from the plan prices). */
export function PromoCountdown({ endsAt }: { endsAt: string }) {
  const end = React.useMemo(() => Date.parse(endsAt), [endsAt]);
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now == null || end <= now) return null;
  const s = Math.floor((end - now) / 1000);
  const cells: [number, string][] = [
    [Math.floor(s / 86400), "days"],
    [Math.floor((s % 86400) / 3600), "hrs"],
    [Math.floor((s % 3600) / 60), "min"],
    [s % 60, "sec"],
  ];
  return (
    <div className="flex items-center gap-2" role="timer" aria-label={`Promo ends in ${cells[0][0]} days`}>
      {cells.map(([v, u]) => (
        <div key={u} className="min-w-[3.4rem] rounded-xl bg-white/10 px-2.5 py-1.5 text-center ring-1 ring-white/15 backdrop-blur">
          <div className="tabular font-display text-xl font-bold leading-none">{String(v).padStart(2, "0")}</div>
          <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-white/60">{u}</div>
        </div>
      ))}
    </div>
  );
}
