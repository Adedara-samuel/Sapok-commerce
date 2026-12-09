"use client";

import * as React from "react";
import { BRAND } from "@/lib/brand";

const SEEN_KEY = "oja-splash";
const MIN_SHOW_MS = 2100;
const LEAVE_MS = 950;

/**
 * Branded intro splash, once per browser session (marketing site and sign-in
 * pages). Animates in (bag drops, coin lands, "oja" writes on), holds at least
 * MIN_SHOW_MS and until the page has loaded, then animates out with a circular
 * reveal. An inline script hides it before first paint on later page views,
 * so it never flashes. Reduced-motion users get a short, calm fade.
 */
export function OjaSplash() {
  const [phase, setPhase] = React.useState<"show" | "leave" | "gone">("show");

  React.useEffect(() => {
    if (document.documentElement.classList.contains("oja-splash-seen")) {
      setPhase("gone");
      return;
    }
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode: show it, just not remembered */
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const min = reduce ? 400 : MIN_SHOW_MS;
    const started = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const ready = () => {
      timer = setTimeout(() => setPhase("leave"), Math.max(0, min - (performance.now() - started)));
    };
    if (document.readyState === "complete") ready();
    else window.addEventListener("load", ready, { once: true });
    // Never trap anyone behind the splash, even if "load" is slow (big images on 3G).
    const failsafe = setTimeout(() => setPhase((p) => (p === "show" ? "leave" : p)), 6000);
    return () => {
      clearTimeout(timer);
      clearTimeout(failsafe);
      window.removeEventListener("load", ready);
    };
  }, []);

  React.useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("gone"), LEAVE_MS);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <>
      <script
        // Runs during HTML parsing, before paint: skip the splash on later page views this session.
        dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem('${SEEN_KEY}'))document.documentElement.classList.add('oja-splash-seen')}catch(e){}` }}
      />
      <div className={`oja-splash ${phase === "leave" ? "is-leaving" : ""}`} role="status" aria-live="polite" aria-label={`Loading ${BRAND.full}`}>
        <div className="oja-splash-glow" aria-hidden />
        <div className="oja-splash-content">
          <svg viewBox="0 0 120 120" className="oja-splash-mark" aria-hidden>
            <defs>
              <linearGradient id="sp-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2dd4bf" />
                <stop offset="1" stopColor="#00a37e" />
              </linearGradient>
              <linearGradient id="sp-c" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fcd34d" />
                <stop offset="1" stopColor="#f97316" />
              </linearGradient>
            </defs>
            <ellipse className="oja-splash-shadow" cx="60" cy="112" rx="30" ry="4" fill="#06221c" opacity="0.18" />
            <g className="oja-splash-bag">
              <path d="M47 48v-7a13 13 0 0 1 26 0v7" fill="none" stroke="url(#sp-g)" strokeWidth="7.5" strokeLinecap="round" />
              <path d="M32 48h56a4 4 0 0 1 4 4l-3 40a10 10 0 0 1-10 9H41a10 10 0 0 1-10-9l-3-40a4 4 0 0 1 4-4z" fill="url(#sp-g)" />
              <circle className="oja-splash-o" cx="60" cy="74" r="12" fill="none" stroke="#ffffff" strokeWidth="7" pathLength={100} />
            </g>
            <circle className="oja-splash-coin" cx="98" cy="20" r="8.5" fill="url(#sp-c)" />
          </svg>

          <svg viewBox="0 0 92 60" className="oja-splash-word" role="img" aria-label="Oja">
            <g fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round">
              <circle className="oja-splash-letter" style={{ animationDelay: "0.95s" }} cx="18" cy="30.5" r="13" pathLength={100} />
              <path className="oja-splash-letter" style={{ animationDelay: "1.1s" }} d="M44 20v25.5a10.5 10.5 0 0 1-10.5 10.5" pathLength={100} />
              <circle className="oja-splash-letter" style={{ animationDelay: "1.25s" }} cx="70.5" cy="30.5" r="13" pathLength={100} />
              <path className="oja-splash-letter" style={{ animationDelay: "1.35s" }} d="M84 18.5v26" pathLength={100} />
            </g>
            <circle className="oja-splash-dot" cx="44" cy="8.5" r="5.8" fill="url(#sp-c)" />
          </svg>

          <p className="oja-splash-tagline">{BRAND.tagline}</p>
          <div className="oja-splash-bar" aria-hidden>
            <span />
          </div>
          <p className="oja-splash-by">by SAPOK TECH</p>
        </div>
      </div>
    </>
  );
}
