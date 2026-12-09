/** Shared intro band for marketing sub-pages (Features, Templates, Pricing, FAQ). */
export function PageIntro({ eyebrow, title, text, children }: { eyebrow: string; title: React.ReactNode; text: string; children?: React.ReactNode }) {
  return (
    <section className="relative -mt-[68px] overflow-hidden pt-[68px]">
      <div className="mk-grid pointer-events-none absolute inset-0 -z-10 opacity-50" aria-hidden />
      <div className="mk-drift pointer-events-none absolute -right-32 -top-10 -z-10 size-[30rem] rounded-full opacity-35 blur-3xl" style={{ background: "var(--brand-glow)" }} aria-hidden />
      <div className="mk-drift pointer-events-none absolute -left-40 top-24 -z-10 size-[22rem] rounded-full opacity-15 blur-3xl" style={{ background: "var(--accent)", animationDelay: "-8s" }} aria-hidden />
      <div className="mk-rise mx-auto max-w-3xl px-4 pb-10 pt-14 text-center sm:px-6 md:pt-20">
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-brand shadow-sm backdrop-blur">{eyebrow}</div>
        <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-ink-2">{text}</p>
        {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
