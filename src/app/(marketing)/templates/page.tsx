import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { TEMPLATES } from "@/lib/themes/templates";
import { env } from "@/server/env";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MarketingSections } from "../sections";
import { PageIntro } from "../page-intro";

export const metadata = {
  title: "Templates",
  description: `${TEMPLATES.length} storefront designs for every industry, from classic boutiques to Jumia-style multi-category marketplaces.`,
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "marketplace", label: "Marketplace" },
  { key: "modern", label: "Modern" },
  { key: "classic", label: "Classic" },
  { key: "premium", label: "Premium" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const isMarketplace = (t: (typeof TEMPLATES)[number]) => t.industry === "Multi-category marketplace";

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  const sp = await searchParams;
  const active: FilterKey = FILTERS.some((f) => f.key === sp.style) ? (sp.style as FilterKey) : "all";
  const match = (t: (typeof TEMPLATES)[number], k: FilterKey) =>
    k === "all" ? true : k === "marketplace" ? isMarketplace(t) : k === "premium" ? t.premium : t.style === k;
  const list = TEMPLATES.filter((t) => match(t, active));
  const demoEnabled = env().DEMO_ENABLED === "true";

  return (
    <>
      <PageIntro
        eyebrow="Templates"
        title={<>A storefront made for <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">your market</span></>}
        text={`${TEMPLATES.length} designs in modern and classic styles, including multi-category marketplaces with flash deals, ratings and department menus. Switch any time; your products and orders stay put.`}
      >
        {demoEnabled && (
          <Button asChild variant="secondary" size="lg">
            <a href="/demo">See one live <ArrowRight /></a>
          </Button>
        )}
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <nav aria-label="Filter templates" className="mb-8 flex flex-wrap justify-center gap-2">
          {FILTERS.map((f) => {
            const n = TEMPLATES.filter((t) => match(t, f.key)).length;
            return (
              <Link
                key={f.key}
                href={f.key === "all" ? "/templates" : `/templates?style=${f.key}`}
                scroll={false}
                aria-current={active === f.key ? "page" : undefined}
                className={cn(
                  "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                  active === f.key ? "border-transparent bg-ink text-canvas" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink",
                )}
              >
                {f.label} <span className="ml-1 opacity-60">{n}</span>
              </Link>
            );
          })}
        </nav>

        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t) => (
            <li key={t.key} className="group overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
              <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.previewImage} alt={`${t.name} template preview`} loading="eager" decoding="async" className="size-full object-cover transition-transform duration-700 group-hover:scale-105" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {isMarketplace(t) && <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-semibold text-canvas backdrop-blur">Marketplace</span>}
                  {t.premium && <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-white">Premium</span>}
                </div>
                <div className="absolute bottom-3 right-3 flex gap-1 rounded-full bg-white/90 p-1 shadow-sm">
                  {[t.config.colors.primary, t.config.colors.accent, t.config.colors.background].map((c, k) => (
                    <span key={k} className="size-4 rounded-full border border-black/10" style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-ink">{t.name}</h2>
                    <p className="text-xs font-medium text-muted">{t.industry} · {t.style === "classic" ? "Classic" : "Modern"}</p>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-ink-2">{t.description}</p>
                <ul className="mt-3 flex flex-col gap-1.5 text-xs text-ink-2">
                  {t.highlights.slice(0, 3).map((h) => (
                    <li key={h} className="flex items-center gap-1.5">
                      <Check className="size-3.5 shrink-0 text-brand" strokeWidth={3} /> {h}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-center text-sm text-muted">Premium templates are included from the Business plan. <Link href="/pricing" className="font-medium text-brand hover:underline">Compare plans</Link></p>
      </section>

      <MarketingSections show={["cta"]} />
    </>
  );
}
