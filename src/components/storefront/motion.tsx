"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Fades and lifts its content in when scrolled into view (respects reduced motion via CSS). */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return setVisible(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("sf-reveal", className)} data-visible={visible}>
      {children}
    </div>
  );
}

/** Horizontal, swipeable product row with arrow controls (marketplace style). */
export function ProductRail({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [edges, setEdges] = React.useState({ start: true, end: false });
  const update = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);
  React.useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);
  const go = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  return (
    <div className="group/rail relative">
      <div ref={ref} className="sf-rail sf-stagger -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0" role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      {!edges.start && (
        <button type="button" onClick={() => go(-1)} aria-label="Scroll left" className="absolute -left-4 top-[38%] z-10 hidden size-11 place-items-center rounded-full border shadow-lg transition hover:scale-105 sf-border md:grid" style={{ background: "var(--s-bg)" }}>
          <ChevronLeft className="size-5" />
        </button>
      )}
      {!edges.end && (
        <button type="button" onClick={() => go(1)} aria-label="Scroll right" className="absolute -right-4 top-[38%] z-10 hidden size-11 place-items-center rounded-full border shadow-lg transition hover:scale-105 sf-border md:grid" style={{ background: "var(--s-bg)" }}>
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>
  );
}
