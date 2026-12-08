import Link from "next/link";
import { Award, Box, Clock, Headset, Leaf, RefreshCw, ShieldCheck, Sparkles, Truck, Wallet, type LucideIcon } from "lucide-react";
import type { ThemeSection } from "@/lib/themes/schema";
import type { StoreContext, StorefrontRepo } from "@/lib/storefront/types";
import { cn } from "@/lib/utils";
import { ProductCard } from "./product-card";
import { NewsletterForm } from "./newsletter";
import { sfHref } from "./theme-vars";
import { ProductRail, Reveal } from "./motion";
import { StoreImage } from "./store-image";
import { Countdown, HeroSlider } from "./marketplace";

const TONE: Record<"primary" | "accent" | "dark" | "light", [string, string]> = {
  primary: ["var(--s-primary)", "var(--s-primary-text)"],
  accent: ["var(--s-accent)", "var(--s-primary-text)"],
  dark: ["#111111", "#ffffff"],
  light: ["var(--s-surface)", "var(--s-text)"],
};

type Tile = { title: string; text: string; href: string; imageUrl: string; tone: keyof typeof TONE };

function PromoTile({ t, href, className, sizes }: { t: Tile; href: (p: string) => string; className?: string; sizes: string }) {
  const [bg, fg] = TONE[t.tone];
  const img = Boolean(t.imageUrl);
  return (
    <Link href={href(t.href || "/shop")} className={cn("group relative isolate flex min-h-[140px] flex-col justify-end overflow-hidden p-5 sf-radius transition-shadow hover:shadow-xl", className)} style={{ background: bg, color: img ? "#fff" : fg }}>
      {img && (
        <>
          <span className="sf-img-ph absolute inset-0 -z-10">
            <StoreImage src={t.imageUrl} alt="" sizes={sizes} className="transition-transform duration-700 group-hover:scale-105" />
          </span>
          <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </>
      )}
      <span className="sf-h text-lg leading-tight sm:text-xl" style={{ color: "inherit" }}>{t.title}</span>
      {t.text && <span className="mt-0.5 text-sm opacity-90">{t.text}</span>}
      <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider">
        Shop now <span className="transition-transform group-hover:translate-x-1" aria-hidden>→</span>
      </span>
    </Link>
  );
}

const ICONS: Record<string, LucideIcon> = { truck: Truck, shield: ShieldCheck, refresh: RefreshCw, sparkles: Sparkles, leaf: Leaf, clock: Clock, award: Award, headset: Headset, wallet: Wallet, box: Box };
const COLS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-2 md:grid-cols-3", 4: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4", 5: "grid-cols-2 md:grid-cols-3 lg:grid-cols-5" };

function Paras({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn("prose-store", className)}>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

function SectionHeading({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  if (!title) return null;
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="sf-h text-2xl sm:text-3xl">{title}</h2>
        {sub && <p className="sf-muted mt-1.5 text-sm">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export async function Sections({ ctx, repo, sections }: { ctx: StoreContext; repo: StorefrontRepo; sections: ThemeSection[] }) {
  const href = (p: string) => sfHref(ctx.basePath, p, ctx.isDraft);
  const visible = sections.filter((s) => s.visible);
  const rendered = await Promise.all(visible.map((s) => renderSection(s, ctx, repo, href)));
  return (
    <>
      {rendered.map((node, i) =>
        !node ? null : (visible[i].type === "hero" || visible[i].type === "hero-slider") && i === 0 ? (
          <div key={visible[i].id}>{node}</div>
        ) : (
          <Reveal key={visible[i].id}>{node}</Reveal>
        ),
      )}
    </>
  );
}

async function renderSection(s: ThemeSection, ctx: StoreContext, repo: StorefrontRepo, href: (p: string) => string): Promise<React.ReactNode> {
  const wrap = "mx-auto max-w-7xl px-4 sm:px-6";
  switch (s.type) {
    case "hero": {
      const ctas = (
        <div className={cn("mt-7 flex flex-wrap gap-3", s.align === "center" && "justify-center")}>
          {s.ctaLabel && <Link href={href(s.ctaHref || "/shop")} className="sf-btn">{s.ctaLabel}</Link>}
          {s.secondaryLabel && s.secondaryHref && <Link href={href(s.secondaryHref)} className="sf-btn sf-btn-outline" style={s.variant === "editorial" || s.variant === "banner" ? { color: "#fff", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.7)" } : undefined}>{s.secondaryLabel}</Link>}
        </div>
      );
      if ((s.variant === "editorial" || s.variant === "banner") && s.imageUrl) {
        return (
          <section className={cn("relative isolate overflow-hidden", s.variant === "editorial" ? "min-h-[78vh]" : "min-h-[52vh]")}>
            <StoreImage src={s.imageUrl} alt="" sizes="100vw" priority className="sf-kenburns -z-10" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/65 via-black/35 to-black/10" />
            <div className={cn(wrap, "mk-rise flex min-h-[inherit] flex-col justify-center py-20 text-white", s.align === "center" && "items-center text-center")}>
              {s.eyebrow && <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] opacity-90">{s.eyebrow}</div>}
              <h1 className="sf-h max-w-3xl text-4xl sm:text-5xl lg:text-6xl" style={{ color: "#fff" }}>{s.heading}</h1>
              {s.subheading && <p className="mt-4 max-w-xl text-base opacity-90 sm:text-lg">{s.subheading}</p>}
              {ctas}
            </div>
          </section>
        );
      }
      if (s.variant === "split" || s.variant === "technical" || s.variant === "menu") {
        return (
          <section className={cn(wrap, "grid items-center gap-10 py-12 md:grid-cols-2 md:py-20")}>
            <div className={cn("mk-rise", s.align === "center" && "text-center")}>
              {s.eyebrow && <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--s-accent)" }}>{s.eyebrow}</div>}
              <h1 className="sf-h text-4xl sm:text-5xl">{s.heading}</h1>
              {s.subheading && <p className="sf-muted mt-4 max-w-lg text-base sm:text-lg">{s.subheading}</p>}
              {ctas}
            </div>
            {s.imageUrl && (
              <div className={cn("mk-rise sf-img-ph relative overflow-hidden shadow-xl sf-radius", s.variant === "technical" ? "aspect-[4/3]" : "aspect-[4/5] md:aspect-square")} style={{ animationDelay: "120ms" }}>
                <StoreImage src={s.imageUrl} alt="" sizes="(min-width: 768px) 50vw, 100vw" priority className="sf-kenburns" />
              </div>
            )}
          </section>
        );
      }
      return (
        <section className={cn(wrap, "py-16 md:py-24", s.align === "center" && "text-center")}>
          {s.eyebrow && <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--s-accent)" }}>{s.eyebrow}</div>}
          <h1 className={cn("sf-h text-4xl sm:text-6xl", s.align === "center" && "mx-auto max-w-4xl")}>{s.heading}</h1>
          {s.subheading && <p className={cn("sf-muted mt-4 text-lg", s.align === "center" ? "mx-auto max-w-2xl" : "max-w-2xl")}>{s.subheading}</p>}
          {ctas}
        </section>
      );
    }

    case "hero-slider": {
      const slides = s.slides.map((x) => ({ eyebrow: x.eyebrow, heading: x.heading, subheading: x.subheading, ctaLabel: x.ctaLabel, href: href(x.ctaHref || "/shop"), imageUrl: x.imageUrl }));
      const tiles = s.sideTiles;
      return (
        <section className={cn(wrap, "pt-4 pb-6 sm:pt-6")}>
          <div className={cn("grid gap-3", tiles.length && "lg:grid-cols-[1fr_300px]")}>
            <div className="mk-rise">
              <HeroSlider slides={slides} autoplay={s.autoplay} />
            </div>
            {tiles.length > 0 && (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
                {tiles.map((t, k) => (
                  <PromoTile key={k} t={t} href={href} sizes="(min-width: 1024px) 300px, 50vw" className="mk-rise" />
                ))}
              </div>
            )}
          </div>
        </section>
      );
    }

    case "flash-deals": {
      const end = s.endsAt ? Date.parse(s.endsAt) : NaN;
      // A deal that has ended disappears rather than showing a stale countdown.
      if (!Number.isNaN(end) && end <= Date.now()) return null;
      const items = await repo.sectionProducts("on-sale", s.limit);
      if (!items.length) return null;
      const card = { ...ctx.theme.productCard, variant: "marketplace" as const, aspect: "square" as const };
      return (
        <section className={cn(wrap, "py-6")}>
          <div className="overflow-hidden border sf-border sf-radius sf-surface">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5" style={{ background: "var(--s-accent)", color: "var(--s-primary-text)" }}>
              <div className="flex items-center gap-2">
                <span className="text-xl" aria-hidden>⚡</span>
                <div>
                  <h2 className="sf-h text-lg leading-tight sm:text-xl" style={{ color: "inherit" }}>{s.heading}</h2>
                  {s.subheading && <p className="text-xs opacity-90">{s.subheading}</p>}
                </div>
              </div>
              <div className="flex items-center gap-4">
                {!Number.isNaN(end) && <Countdown endsAt={s.endsAt} />}
                <Link href={href("/shop?sale=1")} className="text-sm font-semibold underline-offset-4 hover:underline">
                  See all →
                </Link>
              </div>
            </div>
            <div className="p-3 sm:p-4">
              <ProductRail label={s.heading || "Flash deals"}>
                {items.map((p) => (
                  <div key={p.id} className="w-[44%] shrink-0 sm:w-[30%] md:w-[23%] lg:w-[16.2%]">
                    <ProductCard p={p} card={card} currency={ctx.store.currency} href={href} showStock={s.showStock} />
                  </div>
                ))}
              </ProductRail>
            </div>
          </div>
        </section>
      );
    }

    case "deal-tiles": {
      const n = s.tiles.length;
      return (
        <section className={cn(wrap, "py-6")}>
          <SectionHeading title={s.heading} />
          <div className={cn("sf-stagger grid gap-3", n === 1 ? "" : n === 2 ? "sm:grid-cols-2" : n === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-3")}>
            {s.tiles.map((t, k) => (
              <PromoTile key={k} t={t} href={href} sizes="(min-width: 1024px) 33vw, 50vw" className={cn("min-h-[160px] sm:min-h-[200px]", n % 2 === 1 && n > 1 && k === 0 && "col-span-2 lg:col-span-1")} />
            ))}
          </div>
        </section>
      );
    }

    case "stats-strip":
      if (!s.items.length) return null;
      return (
        <section className={cn(wrap, "py-8")}>
          <div className="relative isolate overflow-hidden px-6 py-8 sf-radius sm:px-10" style={{ background: "linear-gradient(135deg, var(--s-primary), color-mix(in oklab, var(--s-primary) 55%, var(--s-accent)))", color: "var(--s-primary-text)" }}>
            <div className="absolute -right-16 -top-16 -z-10 size-56 rounded-full opacity-20 blur-2xl" style={{ background: "var(--s-accent)" }} aria-hidden />
            {s.heading && <h2 className="sf-h mb-6 text-center text-2xl" style={{ color: "inherit" }}>{s.heading}</h2>}
            <dl className={cn("grid gap-6 text-center", s.items.length >= 4 ? "grid-cols-2 lg:grid-cols-4" : s.items.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2")}>
              {s.items.map((it, k) => (
                <div key={k}>
                  <dt className="sf-h tabular text-3xl sm:text-4xl" style={{ color: "inherit" }}>{it.value}</dt>
                  <dd className="mt-1 text-sm opacity-85">{it.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      );

    case "category-grid": {
      const cats = (await repo.categories()).filter((c) => !c.parentId).slice(0, s.limit);
      if (!cats.length) return null;
      return (
        <section className={cn(wrap, "py-10")}>
          <SectionHeading title={s.heading} />
          {s.style === "bubbles" ? (
            <div className="sf-rail sf-stagger -mx-1 flex gap-3 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-4 sm:overflow-visible md:grid-cols-6 lg:grid-cols-8">
              {cats.map((c, k) => (
                <Link key={c.id} href={href(`/shop?category=${c.slug}`)} className="group flex w-[76px] shrink-0 flex-col items-center gap-2 text-center sm:w-auto">
                  <span
                    className="relative grid size-[72px] place-items-center overflow-hidden rounded-full transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg sm:size-20"
                    style={{ background: `color-mix(in oklab, ${k % 2 ? "var(--s-accent)" : "var(--s-primary)"} 14%, var(--s-bg))` }}
                  >
                    {c.imageUrl ? (
                      <span className="sf-img-ph absolute inset-2 overflow-hidden rounded-full">
                        <StoreImage src={c.imageUrl} alt="" sizes="80px" className="transition-transform duration-500 group-hover:scale-110" />
                      </span>
                    ) : (
                      <span className="sf-h text-xl" style={{ color: "var(--s-primary)" }}>{c.name.slice(0, 1)}</span>
                    )}
                  </span>
                  <span className="line-clamp-2 text-xs font-medium leading-tight sm:text-[13px]">{c.name}</span>
                </Link>
              ))}
            </div>
          ) : s.style === "pills" ? (
            <div className="sf-rail sf-stagger flex gap-2 overflow-x-auto pb-1">
              {cats.map((c) => (
                <Link key={c.id} href={href(`/shop?category=${c.slug}`)} className="sf-chip shrink-0 transition hover:-translate-y-0.5 hover:shadow-sm">{c.name}</Link>
              ))}
            </div>
          ) : s.style === "circles" ? (
            <div className="sf-rail sf-stagger flex gap-6 overflow-x-auto pb-2">
              {cats.map((c) => (
                <Link key={c.id} href={href(`/shop?category=${c.slug}`)} className="group flex w-24 shrink-0 flex-col items-center gap-2 text-center">
                  <span className="sf-img-ph relative size-24 overflow-hidden rounded-full border shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-md sf-border">
                    {c.imageUrl && (
                      <StoreImage src={c.imageUrl} alt="" sizes="96px" />
                    )}
                  </span>
                  <span className="text-sm font-medium">{c.name}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className={cn("sf-stagger grid gap-3", s.style === "rooms" ? "md:grid-cols-2" : "grid-cols-2 md:grid-cols-4")}>
              {cats.map((c) => (
                <Link key={c.id} href={href(`/shop?category=${c.slug}`)} className={cn("group sf-img-ph relative isolate overflow-hidden sf-radius", s.style === "rooms" ? "aspect-[16/9]" : "aspect-square")}>
                  {c.imageUrl && (
                    <StoreImage src={c.imageUrl} alt="" sizes="(min-width: 768px) 25vw, 50vw" className="-z-10 transition-transform duration-500 group-hover:scale-105" />
                  )}
                  <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <div className="sf-h text-lg" style={{ color: "#fff" }}>{c.name}</div>
                    <div className="text-xs opacity-80">{c.productCount} products</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      );
    }

    case "product-grid": {
      const items = await repo.sectionProducts(s.source, s.limit, s.categorySlug || undefined);
      if (!items.length) return null;
      const more = s.source === "category" && s.categorySlug ? `/shop?category=${s.categorySlug}` : s.source === "on-sale" ? "/shop?sale=1" : s.source === "newest" ? "/shop?sort=newest" : "/shop";
      return (
        <section className={cn(wrap, "py-10")}>
          <SectionHeading title={s.heading} sub={s.subheading} action={<Link href={href(more)} className="group/va inline-flex shrink-0 items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline">View all <span className="transition-transform group-hover/va:translate-x-0.5" aria-hidden>→</span></Link>} />
          {s.layout === "carousel" && ctx.theme.productCard.variant !== "menu" ? (
            <ProductRail label={s.heading || "Products"}>
              {items.map((p) => (
                <div key={p.id} className="w-[46%] shrink-0 sm:w-[31%] lg:w-[23%]">
                  <ProductCard p={p} card={ctx.theme.productCard} currency={ctx.store.currency} href={href} />
                </div>
              ))}
            </ProductRail>
          ) : (
            <div className={cn("sf-stagger grid gap-x-4 gap-y-8", ctx.theme.productCard.variant === "menu" ? "md:grid-cols-2 gap-y-0" : COLS[s.columns])}>
              {items.map((p) => (
                <ProductCard key={p.id} p={p} card={ctx.theme.productCard} currency={ctx.store.currency} href={href} />
              ))}
            </div>
          )}
        </section>
      );
    }

    case "collection-feature":
      return (
        <section className={cn(wrap, "py-10")}>
          <div className="grid items-center gap-8 overflow-hidden sf-radius sf-surface md:grid-cols-2">
            {s.imageUrl && (
              <div className={cn("sf-img-ph relative aspect-[4/3] h-full md:aspect-auto md:min-h-[420px]", s.imageSide === "right" && "md:order-2")}>
                <StoreImage src={s.imageUrl} alt="" sizes="(min-width: 768px) 50vw, 100vw" />
              </div>
            )}
            <div className="p-8 md:p-12">
              {s.eyebrow && <div className="mb-3 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--s-accent)" }}>{s.eyebrow}</div>}
              <h2 className="sf-h text-3xl">{s.heading}</h2>
              {s.text && <p className="sf-muted mt-3">{s.text}</p>}
              {s.ctaLabel && <Link href={href(s.ctaHref || "/shop")} className="sf-btn mt-6">{s.ctaLabel}</Link>}
            </div>
          </div>
        </section>
      );

    case "promo-banner": {
      const tone = TONE[s.tone];
      return (
        <section className={cn(wrap, "py-8")}>
          <div className="relative isolate overflow-hidden px-6 py-12 text-center sf-radius sm:px-12" style={{ background: tone[0], color: tone[1] }}>
            {s.imageUrl && (
              <>
                <StoreImage src={s.imageUrl} alt="" sizes="100vw" className="-z-10 opacity-30" />
              </>
            )}
            <h2 className="sf-h text-3xl" style={{ color: tone[1] }}>{s.heading}</h2>
            {s.text && <p className="mx-auto mt-2 max-w-xl opacity-90">{s.text}</p>}
            {s.ctaLabel && (
              <Link href={href(s.ctaHref || "/shop")} className="sf-btn mt-6" style={{ background: tone[1], color: tone[0] }}>
                {s.ctaLabel}
              </Link>
            )}
          </div>
        </section>
      );
    }

    case "lookbook":
      if (!s.images.length) return null;
      return (
        <section className={cn(wrap, "py-10")}>
          <SectionHeading title={s.heading} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {s.images.map((im, i) => (
              <figure key={i} className={cn("sf-img-ph relative overflow-hidden sf-radius", i === 0 && s.images.length > 2 ? "row-span-2 aspect-[3/4] md:aspect-auto" : "aspect-[3/4]")}>
                <StoreImage src={im.url} alt={im.caption || ""} sizes="(min-width: 768px) 33vw, 50vw" />
                {im.caption && <figcaption className="absolute bottom-3 left-3 rounded bg-black/55 px-2 py-1 text-xs font-medium text-white">{im.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      );

    case "value-props":
      if (!s.items.length) return null;
      return (
        <section className="border-y py-10 sf-border sf-surface">
          <div className={cn(wrap, "grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-6", s.items.length >= 4 ? "lg:grid-cols-4" : s.items.length === 3 ? "lg:grid-cols-3" : "")}>
            {s.items.map((it, i) => {
              const Icon = ICONS[it.icon] ?? Sparkles;
              return (
                <div key={i} className="flex items-start gap-2.5 sm:gap-3">
                  <Icon className="mt-0.5 size-5 shrink-0 sm:size-6" style={{ color: "var(--s-accent)" }} aria-hidden />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold sm:text-base">{it.title}</div>
                    {it.text && <div className="sf-muted text-xs sm:text-sm">{it.text}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );

    case "testimonials":
      if (!s.items.length) return null;
      return (
        <section className={cn(wrap, "py-12")}>
          <SectionHeading title={s.heading} />
          <div className="grid gap-4 md:grid-cols-3">
            {s.items.map((t, i) => (
              <blockquote key={i} className="flex flex-col gap-3 border p-6 sf-border sf-radius sf-surface">
                <p className="text-[15px] leading-relaxed">“{t.quote}”</p>
                <footer className="sf-muted text-sm font-medium">— {t.author}</footer>
              </blockquote>
            ))}
          </div>
        </section>
      );

    case "newsletter":
      return (
        <section className={cn(wrap, "py-12")}>
          <div className="mx-auto max-w-2xl px-6 py-10 text-center sf-radius sf-surface">
            <h2 className="sf-h text-2xl">{s.heading}</h2>
            {s.text && <p className="sf-muted mt-2 text-sm">{s.text}</p>}
            <NewsletterForm />
          </div>
        </section>
      );

    case "rich-text":
      if (!s.heading && !s.body) return null;
      return (
        <section className={cn(wrap, "py-12", s.align === "center" && "text-center")}>
          <div className={cn("max-w-3xl", s.align === "center" && "mx-auto")}>
            {s.heading && <h2 className="sf-h mb-4 text-3xl">{s.heading}</h2>}
            {s.body && <Paras text={s.body} className="sf-muted text-base leading-relaxed" />}
          </div>
        </section>
      );

    case "brand-strip": {
      const brands = await repo.brands();
      if (!brands.length) return null;
      return (
        <section className={cn(wrap, "py-10")}>
          <SectionHeading title={s.heading} />
          <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
            {brands.map((b) => (
              <Link key={b.id} href={href(`/shop?brand=${b.slug}`)} className="opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0">
                {b.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.logoUrl} alt={b.name} className="h-10 w-auto object-contain" />
                ) : (
                  <span className="sf-h text-lg">{b.name}</span>
                )}
              </Link>
            ))}
          </div>
        </section>
      );
    }
  }
}

export { Paras };
