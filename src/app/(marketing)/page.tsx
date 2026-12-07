import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  Boxes,
  Check,
  CreditCard,
  Globe,
  LayoutTemplate,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Users,
} from "lucide-react";
import { env } from "@/server/env";
import { listPlans } from "@/server/billing/plans";
import { effectivePrice } from "@/server/billing/subscriptions";
import { TEMPLATES } from "@/lib/themes/templates";
import { ENTITLEMENTS, formatLimit, resolveEntitlements } from "@/lib/entitlements";
import { INTERVAL_SHORT } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { Faq } from "./faq";

export const metadata = {
  title: { absolute: "SAPOK COMMERCE · Online stores for growing businesses" },
  description: "Your own branded online store with products, orders, payments into your own Paystack account, delivery and 15 industry templates. Set up for you by SAPOK TECH.",
};

const FEATURES = [
  { icon: LayoutTemplate, title: "15 industry templates", text: "Fashion, electronics, beauty, groceries, restaurants, furniture and more, each designed for how that industry sells." },
  { icon: Palette, title: "Make it yours", text: "Change colours, fonts, images and sections in a visual editor. Preview drafts and publish when you're ready." },
  { icon: CreditCard, title: "Get paid directly", text: "Customers pay through your own Paystack account. Money goes straight to you, never through SAPOK." },
  { icon: Boxes, title: "Inventory that can't oversell", text: "Stock is held the moment a customer checks out and released automatically if payment doesn't complete." },
  { icon: ShoppingBag, title: "Orders end to end", text: "Confirm, pack, dispatch and deliver with a clear timeline, customer notifications, invoices and refunds." },
  { icon: Truck, title: "Delivery your way", text: "Fees by state and city, free-delivery thresholds, store pickup and your own riders with tracking links." },
  { icon: BadgePercent, title: "Discounts & coupons", text: "Percentage, fixed and free-delivery codes with limits, dates and product or category targeting." },
  { icon: Users, title: "Your team, your rules", text: "Invite staff with roles like Order Manager or Inventory Manager. Everyone sees only what they need." },
  { icon: BarChart3, title: "Know your numbers", text: "Sales, best sellers, low stock and customer insights from your own store's data. Nothing estimated." },
];

const STEPS = [
  { n: "01", title: "Book a demo", text: "Tell us about your business. We'll show you SAPOK COMMERCE and recommend a plan." },
  { n: "02", title: "We set up your store", text: "SAPOK TECH creates your store at yourname.sapoktech.xyz with a template for your industry." },
  { n: "03", title: "Add products, start selling", text: "Upload your catalogue, connect Paystack and share your store link. You're live." },
];

function HeroPreview() {
  // A faithful, static illustration of the vendor dashboard (no live data).
  return (
    <div className="relative mx-auto w-full max-w-[560px]" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[28px] opacity-60 blur-2xl [background:radial-gradient(60%_60%_at_60%_40%,var(--brand-glow),transparent)]" />
      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
        <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-line-strong" />
          <span className="size-2.5 rounded-full bg-line-strong" />
          <span className="size-2.5 rounded-full bg-line-strong" />
          <span className="ml-3 rounded-md bg-surface px-2.5 py-0.5 font-mono text-[11px] text-muted">yourstore.sapoktech.xyz</span>
        </div>
        <div className="grid grid-cols-[120px_1fr]">
          <div className="border-r border-line p-3">
            {["Dashboard", "Orders", "Products", "Customers", "Delivery", "Store editor"].map((l, i) => (
              <div key={l} className={`mb-1 rounded-md px-2 py-1.5 text-[11px] font-medium ${i === 0 ? "bg-brand-soft text-brand" : "text-muted"}`}>
                {l}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 p-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                ["Sales", "₦1.24M"],
                ["Orders", "86"],
                ["Customers", "412"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line p-2.5">
                  <div className="text-[10px] text-muted">{k}</div>
                  <div className="font-display text-base font-semibold text-ink">{v}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-line p-3">
              <div className="mb-2 text-[11px] font-medium text-ink">Sales this month</div>
              <svg viewBox="0 0 300 80" className="h-20 w-full">
                <defs>
                  <linearGradient id="hp" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--viz-series)" stopOpacity="0.25" />
                    <stop offset="1" stopColor="var(--viz-series)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 62 L30 55 L60 58 L90 44 L120 47 L150 33 L180 38 L210 24 L240 28 L270 14 L300 18 L300 80 L0 80 Z" fill="url(#hp)" />
                <path d="M0 62 L30 55 L60 58 L90 44 L120 47 L150 33 L180 38 L210 24 L240 28 L270 14 L300 18" fill="none" stroke="var(--viz-series)" strokeWidth="2" />
              </svg>
            </div>
            <div className="rounded-lg border border-line">
              {[
                ["SC-1042", "Paid", "₦48,500"],
                ["SC-1041", "Dispatched", "₦22,000"],
              ].map(([n, s, a]) => (
                <div key={n} className="flex items-center justify-between border-b border-line px-3 py-2 text-[11px] last:border-0">
                  <span className="font-medium text-ink">{n}</span>
                  <span className={`rounded-full px-1.5 py-0.5 ${s === "Paid" ? "bg-success-soft text-success" : "bg-progress-soft text-progress"}`}>{s}</span>
                  <span className="text-ink">{a}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const demoEnabled = env().DEMO_ENABLED === "true";
  const plans = await listPlans({ activeOnly: true }).catch(() => []);
  const highlightKeys = ["products.max", "staff.max", "templates.premium", "storefront.advancedCustomization", "discounts", "analytics.advanced", "domains.custom", "support.priority"] as const;
  const featured = TEMPLATES.slice(0, 8);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60 [background:radial-gradient(50%_80%_at_20%_0%,var(--brand-soft),transparent)]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Badge tone="brand" className="mb-5">By SAPOK TECH · Built for Nigerian businesses</Badge>
            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[56px]">
              Your business,
              <br />
              <span className="text-brand">beautifully online.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
              SAPOK COMMERCE gives you a professional online store with your products, orders, delivery and payments into your own Paystack account. We set it up; you start selling.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/book-demo">
                  Book a demo <ArrowRight />
                </Link>
              </Button>
              {demoEnabled && (
                <Button asChild size="lg" variant="secondary">
                  <a href="/demo">Explore the live demo</a>
                </Button>
              )}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-2">
              {["Free trial on starter plans", "Your own store address", "No commission on your sales"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-brand" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* Industries */}
      <section aria-label="Industries" className="border-y border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-sm font-medium text-muted sm:px-6">
          {["Fashion", "Electronics", "Beauty", "Groceries", "Restaurants", "Furniture", "Jewellery", "Sportswear", "Pharmacy", "Books", "Baby & Kids", "Auto parts"].map((i) => (
            <span key={i}>{i}</span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <div className="eyebrow text-brand">Everything in one place</div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Run your whole online business from one dashboard</h2>
            <p className="mt-3 text-ink-2">From the first product photo to the delivered parcel, SAPOK COMMERCE handles the work behind selling online.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border border-line bg-surface p-6 shadow-sm">
                <div className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand">
                  <f.icon className="size-5" aria-hidden />
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-surface py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="eyebrow text-brand">How it works</div>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Live in days, not months</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="relative">
                <div className="font-mono text-sm font-medium text-brand">{s.n}</div>
                <h3 className="mt-2 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Templates */}
      <section id="templates" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="eyebrow text-brand">Templates</div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Designed for your industry</h2>
              <p className="mt-3 text-ink-2">{TEMPLATES.length} storefront templates, each with its own layout, typography and selling features. Switch any time without losing products or orders.</p>
            </div>
            {demoEnabled && (
              <Button asChild variant="secondary">
                <a href="/demo">See one live</a>
              </Button>
            )}
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((t) => (
              <figure key={t.key} className="group overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
                <div className="relative aspect-[4/3] overflow-hidden bg-surface-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.previewImage} alt={`${t.name} template preview`} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  {t.premium && <Badge tone="progress" className="absolute right-2 top-2">Premium</Badge>}
                </div>
                <figcaption className="p-4">
                  <div className="text-sm font-semibold text-ink">{t.name}</div>
                  <div className="text-xs text-muted">{t.industry}</div>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">
            Plus {TEMPLATES.length - featured.length} more: {TEMPLATES.slice(featured.length).map((t) => t.name).join(", ")}.
          </p>
        </div>
      </section>

      {/* Payments trust */}
      <section className="border-y border-line bg-surface py-16">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 md:grid-cols-3">
          {[
            { icon: CreditCard, title: "Your money, your account", text: "Customer payments go directly into your own Paystack account. SAPOK never holds your sales." },
            { icon: ShieldCheck, title: "Secure by design", text: "Every payment is verified server-side with Paystack. Card details never touch our servers." },
            { icon: Smartphone, title: "Fast on every phone", text: "Storefronts are built mobile-first, so customers can browse and pay quickly on any network." },
          ].map((b) => (
            <div key={b.title} className="flex gap-4">
              <b.icon className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
              <div>
                <h3 className="font-semibold text-ink">{b.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{b.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <div className="eyebrow text-brand">Pricing</div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Simple plans that grow with you</h2>
            <p className="mt-3 text-ink-2">A flat subscription. No commission on your sales; Paystack&apos;s standard fees apply to customer payments.</p>
          </div>
          {plans.length === 0 ? (
            <p className="mt-10 text-center text-sm text-muted">
              Plans are being updated. <Link href="/book-demo" className="font-medium text-brand hover:underline">Book a demo</Link> for current pricing.
            </p>
          ) : (
            <div className={`mt-12 grid gap-4 ${plans.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2"} mx-auto max-w-5xl`}>
              {plans.map((p, idx) => {
                const ent = resolveEntitlements(p.entitlements);
                const monthly = p.prices.find((x) => x.interval === "MONTHLY" && x.isActive);
                const annual = p.prices.find((x) => x.interval === "ANNUAL" && x.isActive);
                const shown = monthly ?? p.prices.find((x) => x.isActive);
                const popular = plans.length >= 3 && idx === 1;
                return (
                  <div key={p.id} className={`relative flex flex-col rounded-2xl border bg-surface p-6 shadow-sm ${popular ? "border-brand ring-1 ring-brand" : "border-line"}`}>
                    {popular && <Badge tone="brand" className="absolute -top-2.5 left-6">Most popular</Badge>}
                    <h3 className="font-display text-lg font-semibold text-ink">{p.name}</h3>
                    {p.description && <p className="mt-1 text-sm text-muted">{p.description}</p>}
                    <div className="mt-5">
                      {p.isCustom || !shown ? (
                        <div className="font-display text-3xl font-bold text-ink">Custom</div>
                      ) : (
                        <div className="flex items-baseline gap-1">
                          <span className="font-display text-3xl font-bold text-ink">{formatMoney(effectivePrice(shown), p.currency)}</span>
                          <span className="text-sm text-muted">{INTERVAL_SHORT[shown.interval]}</span>
                        </div>
                      )}
                      <div className="mt-1 h-5 text-xs text-muted">
                        {annual && !p.isCustom ? `or ${formatMoney(effectivePrice(annual), p.currency)} billed yearly` : p.setupFeeMinor > 0 ? `+ ${formatMoney(p.setupFeeMinor, p.currency)} one-time setup` : ""}
                      </div>
                    </div>
                    <ul className="mt-5 flex flex-1 flex-col gap-2.5 text-sm">
                      {p.trialDays > 0 && (
                        <li className="flex gap-2 text-ink">
                          <Check className="mt-0.5 size-4 shrink-0 text-brand" /> {p.trialDays}-day free trial
                        </li>
                      )}
                      {highlightKeys.map((k) => {
                        const def = ENTITLEMENTS.find((e) => e.key === k)!;
                        const v = ent[k];
                        if (!v.enabled) return null;
                        return (
                          <li key={k} className="flex gap-2 text-ink">
                            <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                            {def.kind === "limit" ? `${formatLimit(v, "unit" in def ? def.unit : "")}` : def.label}
                          </li>
                        );
                      })}
                    </ul>
                    <Button asChild variant={popular ? "primary" : "secondary"} className="mt-6 w-full">
                      <Link href={`/book-demo?plan=${encodeURIComponent(p.code)}`}>{p.isCustom ? "Talk to sales" : "Get started"}</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-line bg-surface py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <div className="eyebrow text-brand">FAQ</div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">Questions, answered</h2>
            <p className="mt-3 text-ink-2">
              Something else? <Link href="/book-demo" className="font-medium text-brand hover:underline">Book a demo</Link> and ask us directly.
            </p>
          </div>
          <Faq />
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl bg-ink px-6 py-14 text-center sm:px-12">
            <div aria-hidden className="absolute inset-0 opacity-40 [background:radial-gradient(60%_80%_at_50%_120%,var(--brand),transparent)]" />
            <div className="relative">
              <Globe className="mx-auto size-8 text-brand-glow" aria-hidden />
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-canvas sm:text-4xl">Ready to sell online?</h2>
              <p className="mx-auto mt-3 max-w-xl text-canvas/70">Book a 30-minute demo. We&apos;ll walk you through SAPOK COMMERCE and have your store ready soon after.</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button asChild size="lg">
                  <Link href="/book-demo">
                    Book a demo <ArrowRight />
                  </Link>
                </Button>
                {demoEnabled && (
                  <Button asChild size="lg" variant="inverse">
                    <a href="/demo">Try the live demo</a>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
