import Link from "next/link";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  Bell,
  Boxes,
  Check,
  CreditCard,
  LayoutTemplate,
  MapPin,
  MessageCircle,
  Package,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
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
import { MarketScene } from "@/components/app/market-scene";
import { Faq } from "./faq";
import { PromoCountdown, RotatingWord } from "./motion";

type PlanList = Awaited<ReturnType<typeof listPlans>>;

/**
 * The live launch promo, derived from real plan prices (promo price + end date
 * set in Admin → Plans), so the site never advertises a discount checkout won't honour.
 */
function launchPromo(plans: PlanList, now = new Date()) {
  const live = plans
    .filter((p) => !p.isCustom)
    .flatMap((p) => p.prices)
    .filter((x) => x.isActive && x.promoAmountMinor != null && x.promoAmountMinor < x.amountMinor && x.promoEndsAt && x.promoEndsAt > now);
  if (!live.length) return null;
  const percent = Math.max(...live.map((x) => Math.round((1 - x.promoAmountMinor! / x.amountMinor) * 100)));
  const endsAt = new Date(Math.min(...live.map((x) => x.promoEndsAt!.getTime())));
  const endsLabel = endsAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });
  return { percent, endsAt, endsLabel };
}



function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand">{children}</div>;
}

/** Illustration of the real vendor dashboard (static, decorative). */
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[600px] lg:mr-0" aria-hidden>
      <div className="mk-drift absolute -right-10 -top-10 -z-10 size-72 rounded-full opacity-50 blur-3xl" style={{ background: "var(--brand-glow)" }} />
      <div className="mk-drift absolute -bottom-12 -left-8 -z-10 size-64 rounded-full opacity-30 blur-3xl" style={{ background: "var(--accent)", animationDelay: "-6s" }} />

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
        <div className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 flex-1 truncate rounded-md bg-surface px-2.5 py-0.5 font-mono text-[11px] text-muted">oja · your dashboard</span>
        </div>
        <div className="grid grid-cols-[112px_1fr]">
          <div className="hidden border-r border-line p-3 sm:block">
            {["Your Oja", "Orders", "Products", "Inventory", "Customers", "Oja Dispatch", "Oja Studio"].map((l, i) => (
              <div key={l} className={`mb-1 rounded-md px-2 py-1.5 text-[11px] font-medium ${i === 0 ? "bg-brand-soft text-brand" : "text-muted"}`}>
                {l}
              </div>
            ))}
          </div>
          <div className="col-span-2 flex flex-col gap-3 p-4 sm:col-span-1">
            <div className="grid grid-cols-3 gap-2">
              {[
                ["Sales", "₦1.24M", "+18%"],
                ["Orders", "86", "+9%"],
                ["Customers", "412", "+24"],
              ].map(([k, v, d]) => (
                <div key={k} className="rounded-lg border border-line p-2.5">
                  <div className="text-[10px] text-muted">{k}</div>
                  <div className="font-display text-base font-semibold text-ink">{v}</div>
                  <div className="text-[10px] font-medium text-success">{d}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-line p-3">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-ink">Sales this month</span>
                <span className="text-muted">Last 30 days</span>
              </div>
              <svg viewBox="0 0 300 84" className="h-20 w-full">
                <defs>
                  <linearGradient id="hv" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--viz-series)" stopOpacity="0.3" />
                    <stop offset="1" stopColor="var(--viz-series)" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 66 C20 62 30 56 50 58 S80 46 100 48 S130 36 150 38 S180 26 200 30 S240 16 260 18 S290 10 300 8 L300 84 L0 84 Z" fill="url(#hv)" />
                <path d="M0 66 C20 62 30 56 50 58 S80 46 100 48 S130 36 150 38 S180 26 200 30 S240 16 260 18 S290 10 300 8" fill="none" stroke="var(--viz-series)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="rounded-lg border border-line">
              {[
                ["SAP-1042", "Paid", "₦48,500"],
                ["SAP-1041", "Dispatched", "₦22,000"],
                ["SAP-1040", "Delivered", "₦95,000"],
              ].map(([n, s, a]) => (
                <div key={n} className="flex items-center justify-between border-b border-line px-3 py-2 text-[11px] last:border-0">
                  <span className="font-medium text-ink">{n}</span>
                  <span className={`rounded-full px-1.5 py-0.5 ${s === "Paid" ? "bg-success-soft text-success" : s === "Dispatched" ? "bg-progress-soft text-progress" : "bg-surface-2 text-ink-2"}`}>{s}</span>
                  <span className="text-ink">{a}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating cards */}
      <div className="mk-float absolute -left-6 -top-7 hidden w-56 rounded-xl border border-line bg-surface p-3 shadow-lg sm:block">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-success-soft text-success">
            <Bell className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-ink">New paid order</div>
            <div className="truncate text-[11px] text-muted">SAP-1043 · ₦32,000 · Lekki</div>
          </div>
        </div>
      </div>
      <div className="mk-float-slow absolute -bottom-12 -right-6 hidden w-52 rounded-xl border border-line bg-surface p-3 shadow-lg sm:block">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand">
            <Truck className="size-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-ink">Out for delivery</div>
            <div className="truncate text-[11px] text-muted">Rider assigned · customer notified</div>
          </div>
        </div>
      </div>
    </div>
  );
}

const BENTO = [
  { icon: Palette, title: "Design it your way", text: "A visual store editor with drag-and-drop sections, your colours and fonts. Preview drafts, publish when ready, roll back any time.", big: true },
  { icon: CreditCard, title: "Paid straight to you", text: "Customers pay through your own Paystack account. Money settles to you, never through SAPOK, and we take no commission.", big: true },
  { icon: Boxes, title: "Stock you can trust", text: "Items are held the moment a shopper checks out, so you never sell what you don't have." },
  { icon: ShoppingBag, title: "Orders, end to end", text: "Confirm, pack, dispatch and deliver, with invoices, packing slips and refunds." },
  { icon: Truck, title: "Delivery that fits", text: "Fees by state and city, free-delivery thresholds, pickup and your own riders." },
  { icon: BadgePercent, title: "Promotions", text: "Coupon codes with dates, limits and product or category targeting." },
  { icon: Users, title: "Your team", text: "Invite staff with roles. Everyone sees only what they need.", wide: true },
  { icon: BarChart3, title: "Real numbers", text: "Sales, best sellers and profit from your own store's data.", wide: true },
];

const STEPS = [
  { icon: Sparkles, title: "Book a demo", text: "Tell us about your business. We'll show you around and recommend a plan." },
  { icon: LayoutTemplate, title: "We set up your store", text: "Your store goes live at yourname.sapoktech.xyz with a template made for your industry." },
  { icon: Package, title: "Add products, start selling", text: "Upload your catalogue, connect Paystack and share your link." },
];

export type SectionKey = "hero" | "trust" | "templates" | "features" | "featuresTeaser" | "nigeria" | "steps" | "pricing" | "pricingTeaser" | "faq" | "cta";

/** The marketing site's sections; each page picks the ones it shows. */
/** are hides a section's own heading where the page's intro already says the same thing. */
export async function MarketingSections({ show, bare = [] }: { show: SectionKey[]; bare?: SectionKey[] }) {
  const has = (k: SectionKey) => show.includes(k);
  const titled = (k: SectionKey) => !bare.includes(k);
  const demoEnabled = env().DEMO_ENABLED === "true";
  const plans = await listPlans({ activeOnly: true }).catch(() => []);
  const highlightKeys = ["products.max", "staff.max", "templates.premium", "storefront.advancedCustomization", "discounts", "analytics.advanced", "reviews", "auth.google", "support.priority"] as const;
  const marquee = [...TEMPLATES, ...TEMPLATES];
  const promo = launchPromo(plans);

  return (
    <>
      {(has("hero")) && (<>
      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative -mt-[68px] overflow-hidden pt-[68px]">
        <div className="mk-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden />
        <div className="mk-drift pointer-events-none absolute -right-40 top-10 -z-10 size-[36rem] rounded-full opacity-40 blur-3xl" style={{ background: "var(--brand-glow)" }} aria-hidden />
        <div className="mk-drift pointer-events-none absolute -left-40 bottom-0 -z-10 size-[28rem] rounded-full opacity-20 blur-3xl" style={{ background: "var(--accent)", animationDelay: "-7s" }} aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[1.02fr_1fr]">
          <div className="mk-rise">
            {promo ? (
              <a href="#pricing" className="group inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft py-1 pl-1 pr-3 text-xs font-medium text-ink-2 shadow-sm hover:border-accent/50">
                <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">Launch promo</span>
                {promo.percent}% off every plan until {promo.endsLabel}
                <ArrowRight className="size-3.5 text-accent transition-transform group-hover:translate-x-0.5" />
              </a>
            ) : (
              <a href={demoEnabled ? "/demo" : "/book-demo"} className="group inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-1 pr-3 text-xs font-medium text-ink-2 shadow-sm backdrop-blur hover:border-line-strong">
                <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-brand-ink">New</span>
                {demoEnabled ? "Explore a live sample store" : "Built by SAPOK TECH in Lagos"}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </a>
            )}
            <h1 className="mt-6 font-display text-[44px] font-bold leading-[1.02] tracking-tight text-ink sm:text-6xl lg:text-[68px]">
              Open your{" "}
              <RotatingWord words={["fashion", "grocery", "gadget", "beauty", "furniture", "food"]} className="bg-gradient-to-r from-brand to-accent bg-clip-text pb-1 text-transparent" />
              <br />
              market online.
            </h1>
            <p className="mt-5 flex items-center gap-2 text-sm text-muted">
              <span className="rounded-md bg-brand-soft px-1.5 py-0.5 font-display text-[13px] font-bold text-brand">Ọjà</span>
              means &ldquo;market&rdquo;. Every business deserves one online.
            </p>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
              Your own beautiful store with products, orders, delivery and reviews, and payments straight into your own Paystack account. We set it up; you start selling.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-[15px] shadow-md">
                <Link href="/book-demo">
                  Book a free demo <ArrowRight />
                </Link>
              </Button>
              {demoEnabled && (
                <Button asChild size="lg" variant="secondary" className="h-12 px-6 text-[15px]">
                  <a href="/demo">Try the live demo</a>
                </Button>
              )}
            </div>
            <ul className="mt-9 grid max-w-md grid-cols-1 gap-2.5 text-sm text-ink-2 sm:grid-cols-2">
              {["No commission on sales", "Your own store address", `${TEMPLATES.length} modern & classic templates`, "14-day free trial"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-brand-soft text-brand">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="mk-rise relative" style={{ animationDelay: "120ms" }}>
            <MarketScene className="mx-auto w-full max-w-[580px] drop-shadow-sm lg:mr-0" />
          </div>
        </div>
      </section>

      </>)}
      {(has("trust")) && (<>
      {/* ── Trust strip ────────────────────────────────────────── */}
      <section className="border-y border-line bg-surface">
        <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 px-4 py-6 text-sm sm:px-6 md:grid-cols-4">
          {[
            { icon: CreditCard, t: "Paid to your own Paystack", d: "No commission on sales" },
            { icon: Truck, t: "All 36 states + FCT", d: "Zones, fees and riders" },
            { icon: LayoutTemplate, t: `${TEMPLATES.length} templates`, d: "Classic to marketplace" },
            { icon: ShieldCheck, t: "Verified payments", d: "Checked before every order" },
          ].map((x) => (
            <li key={x.t} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <x.icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{x.t}</span>
                <span className="block text-xs text-muted">{x.d}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      </>)}
      {(has("templates")) && (<>
      {/* ── Template marquee ───────────────────────────────────── */}
      <section id="templates" className="scroll-mt-24 border-y border-line bg-surface py-16">
        <div className="mx-auto mb-10 flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-end sm:px-6">
          <div>
            <Eyebrow>Templates</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">A storefront made for your industry</h2>
            <p className="mt-3 max-w-2xl text-ink-2">{TEMPLATES.length} designs in modern and classic styles, each with its own layout and selling features. Switch any time; products and orders stay put.</p>
          </div>
          {demoEnabled && (
            <Button asChild variant="secondary">
              <a href="/demo">See one live <ArrowRight /></a>
            </Button>
          )}
        </div>
        <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
          <ul className="mk-marquee flex w-max gap-5 px-2.5">
            {marquee.map((t, i) => (
              <li key={`${t.key}-${i}`} aria-hidden={i >= TEMPLATES.length} className="w-[280px] shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas shadow-sm">
                <div className="relative aspect-[4/3] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.previewImage} alt={i < TEMPLATES.length ? `${t.name} template` : ""} loading="eager" decoding="async" className="size-full object-cover" />
                  <div className="absolute bottom-2 right-2 flex gap-1 rounded-full bg-white/90 p-1 shadow-sm">
                    {[t.config.colors.primary, t.config.colors.accent, t.config.colors.background].map((c, k) => (
                      <span key={k} className="size-3.5 rounded-full border border-black/10" style={{ background: c }} />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">{t.name}</div>
                    <div className="truncate text-xs text-muted">{t.industry}</div>
                  </div>
                  {t.premium && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">Premium</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      </>)}
      {(has("features") || has("featuresTeaser")) && (<>
      {/* ── Bento features ─────────────────────────────────────── */}
      <section id="features" className="scroll-mt-24 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <Eyebrow>Everything in one place</Eyebrow>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">Run your whole Oja from one dashboard</h2>
              <p className="mt-4 max-w-lg text-ink-2">Orders, stock, delivery, payments, reviews and your storefront design, built for how Nigerian businesses actually sell.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Oja Pay", "Oja Studio", "Oja Dispatch", "Oja Deals", "Oja Insights"].map((n) => (
                  <span key={n} className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink-2 shadow-sm">{n}</span>
                ))}
              </div>
            </div>
            <HeroVisual />
          </div>
          {has("featuresTeaser") && !has("features") && (
            <div className="mt-10 flex justify-center lg:justify-start">
              <Button asChild variant="secondary" size="lg">
                <Link href="/features">
                  Explore all features <ArrowRight />
                </Link>
              </Button>
            </div>
          )}
          {has("features") && (
          <div className="mt-14 grid auto-rows-[minmax(180px,auto)] gap-4 md:grid-cols-4">
            {BENTO.map((f) => (
              <div
                key={f.title}
                className={`group relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${f.big || ("wide" in f && f.wide) ? "md:col-span-2" : ""}`}
              >
                {f.big && <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full opacity-40 blur-3xl transition-opacity group-hover:opacity-70" style={{ background: "var(--brand-glow)" }} aria-hidden />}
                <div className="relative">
                  <div className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand">
                    <f.icon className="size-5" aria-hidden />
                  </div>
                  <h3 className={`mt-5 font-semibold text-ink ${f.big ? "font-display text-xl" : "text-base"}`}>{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      </section>

      </>)}
      {(has("nigeria")) && (<>
      {/* ── Built for Nigeria ──────────────────────────────────── */}
      <section className="relative overflow-hidden bg-[#07130f] py-24 text-white">
        <div className="mk-drift pointer-events-none absolute -left-24 top-0 size-96 rounded-full opacity-25 blur-3xl" style={{ background: "var(--brand)" }} aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#5eead4]">Made for how Nigeria sells</div>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Local by design, not as an afterthought</h2>
            <p className="mt-4 text-white/70">Naira pricing, Paystack payments, delivery fees by state and city, WhatsApp, and storefronts that load fast on mobile data.</p>
            <Button asChild size="lg" className="mt-8">
              <Link href="/book-demo">Talk to our team</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: CreditCard, t: "Paystack built in", d: "Cards, transfers and USSD through your own account. Every payment is verified before an order is confirmed." },
              { icon: MapPin, t: "All 36 states + FCT", d: "Set delivery zones and fees by state or city, with free-delivery thresholds and pickup." },
              { icon: MessageCircle, t: "WhatsApp-ready", d: "Add your WhatsApp number and customers can chat with you straight from your store." },
              { icon: Smartphone, t: "Mobile-first", d: "Fast, light storefronts designed for phones first." },
            ].map((x) => (
              <div key={x.t} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                <x.icon className="size-5 text-[#5eead4]" aria-hidden />
                <h3 className="mt-3 font-semibold">{x.t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/65">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      </>)}
      {(has("steps")) && (<>
      {/* ── How it works ───────────────────────────────────────── */}
      <section className="py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>How it works</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Live in days, not months</h2>
          </div>
          <ol className="relative mt-14 grid gap-10 md:grid-cols-3">
            <div className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-transparent via-line-strong to-transparent md:block" aria-hidden />
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative flex flex-col items-center text-center">
                <div className="relative grid size-14 place-items-center rounded-2xl border border-line bg-surface shadow-sm">
                  <s.icon className="size-6 text-brand" aria-hidden />
                  <span className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-brand text-[11px] font-bold text-brand-ink">{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      </>)}
      {(has("pricing") || has("pricingTeaser")) && (<>
      {/* ── Pricing ────────────────────────────────────────────── */}
      <section id="pricing" className="scroll-mt-24 border-t border-line bg-surface py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {titled("pricing") && (
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Simple plans that grow with you</h2>
            <p className="mt-3 text-ink-2">A flat subscription with no commission on your sales. Paystack&apos;s standard fees apply to customer payments.</p>
          </div>
          )}
          {promo && (
            <div className="relative mx-auto mt-10 max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-r from-[#7c2d12] via-[#c2410c] to-[#ea580c] p-6 text-white shadow-lg sm:p-7">
              <div className="mk-drift pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-[#fcd34d] opacity-30 blur-3xl" aria-hidden />
              <div className="relative flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] ring-1 ring-white/20">
                    <Sparkles className="size-3.5" /> Launch promo
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">{promo.percent}% off every plan</h3>
                  <p className="mt-1 text-sm text-white/80">For early sellers who join before {promo.endsLabel}. Launch prices apply to every payment made while the promo runs.</p>
                </div>
                <PromoCountdown endsAt={promo.endsAt.toISOString()} />
              </div>
            </div>
          )}
          {!has("pricing") ? (
            <div className="mt-10 flex justify-center">
              <Button asChild size="lg">
                <Link href="/pricing">
                  See plans &amp; pricing <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : plans.length === 0 ? (
            <p className="mt-10 text-center text-sm text-muted">
              Plans are being updated. <Link href="/book-demo" className="font-medium text-brand hover:underline">Book a demo</Link> for current pricing.
            </p>
          ) : (
            <div className={`mx-auto mt-14 grid max-w-5xl gap-5 ${plans.length >= 3 ? "lg:grid-cols-3" : "md:grid-cols-2"}`}>
              {plans.map((p, idx) => {
                const ent = resolveEntitlements(p.entitlements);
                const monthly = p.prices.find((x) => x.interval === "MONTHLY" && x.isActive);
                const annual = p.prices.find((x) => x.interval === "ANNUAL" && x.isActive);
                const shown = monthly ?? p.prices.find((x) => x.isActive);
                const popular = plans.length >= 3 && idx === 1;
                const onPromo = Boolean(shown && !p.isCustom && effectivePrice(shown) < shown.amountMinor);
                const savePct = shown && onPromo ? Math.round((1 - effectivePrice(shown) / shown.amountMinor) * 100) : 0;
                return (
                  <div key={p.id} className={`relative flex flex-col rounded-3xl border p-7 ${popular ? "border-transparent bg-gradient-to-b from-[#0b2a22] to-[#07130f] text-white shadow-xl ring-1 ring-[#2bc4a0]/40 lg:-my-3 lg:py-10" : "border-line bg-canvas"}`}>
                    {popular && <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-ink shadow">Most popular</span>}
                    {onPromo && <span className="absolute -top-3 right-7 rounded-full bg-accent px-3 py-1 text-xs font-bold text-white shadow">Save {savePct}%</span>}
                    <h3 className={`font-display text-xl font-semibold ${popular ? "" : "text-ink"}`}>{p.name}</h3>
                    {p.description && <p className={`mt-1 text-sm ${popular ? "text-white/70" : "text-muted"}`}>{p.description}</p>}
                    <div className="mt-6">
                      {p.isCustom || !shown ? (
                        <div className="font-display text-4xl font-bold">Custom</div>
                      ) : (
                        <>
                          {onPromo && (
                            <div className="mb-1 flex items-center gap-2 text-sm">
                              <s className={popular ? "text-white/50" : "text-faint"}>{formatMoney(shown.amountMinor, p.currency)}</s>
                              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${popular ? "bg-white/10 text-[#fdba74]" : "bg-accent-soft text-accent"}`}>Launch price</span>
                            </div>
                          )}
                          <div className="flex items-baseline gap-1">
                            <span className="font-display text-4xl font-bold">{formatMoney(effectivePrice(shown), p.currency)}</span>
                            <span className={`text-sm ${popular ? "text-white/60" : "text-muted"}`}>{INTERVAL_SHORT[shown.interval]}</span>
                          </div>
                        </>
                      )}
                      <div className={`mt-1 h-5 text-xs ${popular ? "text-white/60" : "text-muted"}`}>
                        {annual && !p.isCustom ? (
                          <>
                            or {formatMoney(effectivePrice(annual), p.currency)} billed yearly
                            {effectivePrice(annual) < annual.amountMinor && <s className="ml-1 opacity-70">{formatMoney(annual.amountMinor, p.currency)}</s>}
                          </>
                        ) : p.setupFeeMinor > 0 ? (
                          `+ ${formatMoney(p.setupFeeMinor, p.currency)} one-time setup`
                        ) : (
                          ""
                        )}
                      </div>
                    </div>
                    <ul className="mt-7 flex flex-1 flex-col gap-3 text-sm">
                      {p.trialDays > 0 && (
                        <li className="flex gap-2.5">
                          <Check className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={3} /> {p.trialDays}-day free trial
                        </li>
                      )}
                      {highlightKeys.map((k) => {
                        const def = ENTITLEMENTS.find((e) => e.key === k)!;
                        const v = ent[k];
                        if (!v.enabled) return null;
                        return (
                          <li key={k} className="flex gap-2.5">
                            <Check className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={3} />
                            {def.kind === "limit" ? formatLimit(v, "unit" in def ? def.unit : "") : def.label}
                          </li>
                        );
                      })}
                    </ul>
                    <Button asChild variant={popular ? "primary" : "secondary"} size="lg" className="mt-8 w-full">
                      <Link href={`/book-demo?plan=${encodeURIComponent(p.code)}`}>{p.isCustom ? "Talk to sales" : "Get started"}</Link>
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4 text-brand" /> Payments verified server-side</span>
            <span className="inline-flex items-center gap-1.5"><Check className="size-4 text-brand" /> Your data is never deleted if a plan lapses</span>
          </div>
        </div>
      </section>

      </>)}
      {(has("faq")) && (<>
      {/* ── FAQ ────────────────────────────────────────────────── */}
      <section id="faq" className="scroll-mt-24 py-24">
        <div className={titled("faq") ? "mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.6fr]" : "mx-auto max-w-3xl px-4 sm:px-6"}>
          {titled("faq") && (
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">Questions, answered</h2>
            <p className="mt-4 text-ink-2">
              Something else? <Link href="/book-demo" className="font-medium text-brand hover:underline">Book a demo</Link> and ask us directly.
            </p>
          </div>
          )}
          <Faq />
        </div>
      </section>

      </>)}
      {(has("cta")) && (<>
      {/* ── Final CTA ──────────────────────────────────────────── */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-gradient-to-br from-[#06352b] via-[#0a5c4a] to-[#0a8f74] px-6 py-16 text-center text-white sm:px-12 sm:py-20">
          <div className="mk-grid pointer-events-none absolute inset-0 opacity-20" aria-hidden />
          <div className="mk-drift pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-[#5eead4] opacity-30 blur-3xl" aria-hidden />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-5xl">Your store could be live this week.</h2>
            <p className="mx-auto mt-4 max-w-xl text-white/75">Book a free 30-minute demo. We&apos;ll walk you through Oja and get your store ready soon after.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="h-12 bg-white px-6 text-[15px] text-[#06352b] hover:bg-white/90">
                <Link href="/book-demo">
                  Book a free demo <ArrowRight />
                </Link>
              </Button>
              {demoEnabled && (
                <Button asChild size="lg" variant="inverse" className="h-12 px-6 text-[15px]">
                  <a href="/demo">Try the live demo</a>
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>
      </>)}
    </>
  );
}
