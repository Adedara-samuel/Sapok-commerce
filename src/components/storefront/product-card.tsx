import Link from "next/link";
import { ImageOff } from "lucide-react";
import type { ProductCardData } from "@/lib/storefront/types";
import type { ThemeConfig } from "@/lib/themes/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { QuickAdd } from "./quick-add";
import { StoreImage } from "./store-image";
import { RatingLine } from "./stars";

const CARD_SIZES = "(min-width: 1024px) 300px, (min-width: 768px) 33vw, 50vw";

const ASPECT: Record<ThemeConfig["productCard"]["aspect"], string> = { portrait: "aspect-[3/4]", square: "aspect-square", landscape: "aspect-[4/3]" };

export function Price({ p, currency, className }: { p: Pick<ProductCardData, "priceMinor" | "maxPriceMinor" | "compareAtMinor">; currency: string; className?: string }) {
  const onSale = p.compareAtMinor != null && p.compareAtMinor > p.priceMinor;
  return (
    <span className={cn("tabular inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <span className="font-semibold">
        {p.maxPriceMinor > p.priceMinor ? "From " : ""}
        {formatMoney(p.priceMinor, currency)}
      </span>
      {onSale && <s className="sf-muted text-[0.9em]">{formatMoney(p.compareAtMinor!, currency)}</s>}
    </span>
  );
}

/** Real stock left vs. real units sold; only rendered when stock is tracked. */
function StockBar({ p }: { p: ProductCardData }) {
  if (p.stockLeft == null || !p.inStock) return null;
  const total = p.stockLeft + p.sold;
  const pct = total > 0 ? Math.max(6, Math.round((p.stockLeft / total) * 100)) : 100;
  return (
    <div className="mt-1">
      <div className="sf-muted mb-1 text-[11px] font-medium">{p.stockLeft <= 10 ? `Only ${p.stockLeft} left` : `${p.stockLeft.toLocaleString()} items left`}</div>
      <div className="h-1.5 overflow-hidden rounded-full" style={{ background: "color-mix(in oklab, var(--s-text) 10%, transparent)" }}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "var(--s-accent)" }} />
      </div>
    </div>
  );
}

function MarketplaceCard({ p, card, currency, url, pct, onSale, showStock }: { p: ProductCardData; card: ThemeConfig["productCard"]; currency: string; url: string; pct: number; onSale: boolean; showStock?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden border p-2 sf-border sf-radius transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl" style={{ background: "var(--s-bg)" }}>
      <div className={cn("sf-img-ph relative overflow-hidden sf-radius", ASPECT[card.aspect])}>
        {p.image ? (
          <StoreImage src={p.image} alt={p.name} sizes={CARD_SIZES} className="transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
        ) : (
          <div className="sf-muted grid size-full place-items-center">
            <ImageOff className="size-6" />
          </div>
        )}
        {onSale && p.inStock && (
          <span className="absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold" style={{ background: "color-mix(in oklab, var(--s-accent) 16%, var(--s-bg))", color: "var(--s-accent)" }}>
            −{pct}%
          </span>
        )}
        {!p.inStock && <span className="absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-text)", color: "var(--s-bg)" }}>Sold out</span>}
        {card.showQuickAdd && p.inStock && (
          <div className="absolute bottom-1.5 right-1.5 z-20">
            <QuickAdd variantId={p.defaultVariantId} hasVariants={p.hasVariants} productUrl={url} round />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 px-1 pb-1 pt-2">
        {card.showBrand && p.brand && <span className="sf-muted text-[10px] font-semibold uppercase tracking-wider">{p.brand}</span>}
        <Link href={url} className="line-clamp-2 text-[13px] leading-snug after:absolute after:inset-0 hover:underline">
          {p.name}
        </Link>
        <div className="tabular mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1">
          <span className="text-base font-bold" style={{ color: onSale ? "var(--s-accent)" : "var(--s-text)" }}>
            {p.maxPriceMinor > p.priceMinor ? "From " : ""}
            {formatMoney(p.priceMinor, currency)}
          </span>
          {onSale && <s className="sf-muted text-xs">{formatMoney(p.compareAtMinor!, currency)}</s>}
        </div>
        {(p.rating || p.sold > 0) && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {p.rating && <RatingLine rating={p.rating} />}
            {p.sold > 0 && <span className="sf-muted text-[11px]">{p.sold.toLocaleString()} sold</span>}
          </div>
        )}
        {showStock && <StockBar p={p} />}
      </div>
    </article>
  );
}

export function ProductCard({ p, card, currency, href, showStock }: { p: ProductCardData; card: ThemeConfig["productCard"]; currency: string; href: (path: string) => string; showStock?: boolean }) {
  const url = href(`/products/${p.slug}`);
  const onSale = p.compareAtMinor != null && p.compareAtMinor > p.priceMinor;
  const pct = onSale ? Math.round((1 - p.priceMinor / p.compareAtMinor!) * 100) : 0;
  const v = card.variant;
  if (v === "marketplace") return <MarketplaceCard p={p} card={card} currency={currency} url={url} pct={pct} onSale={onSale} showStock={showStock} />;
  const badges = (
    <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
      {!p.inStock && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-text)", color: "var(--s-bg)" }}>Sold out</span>}
      {p.inStock && onSale && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-accent)", color: "var(--s-primary-text)" }}>−{pct}%</span>}
      {p.inStock && !onSale && p.isNew && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-primary)", color: "var(--s-primary-text)" }}>New</span>}
    </div>
  );
  const image = (
    <div className={cn("group/img sf-img-ph relative overflow-hidden", ASPECT[card.aspect], v !== "bordered" && "sf-radius")}>
      {p.image ? (
        <>
          <StoreImage src={p.image} alt={p.name} sizes={CARD_SIZES} className={cn("transition-all duration-700 ease-out group-hover:scale-[1.06]", p.hoverImage && "group-hover:opacity-0")} />
          {p.hoverImage && <StoreImage src={p.hoverImage} alt="" sizes={CARD_SIZES} className="opacity-0 transition-opacity duration-300 group-hover:opacity-100" />}
        </>
      ) : (
        <div className="sf-muted grid size-full place-items-center">
          <ImageOff className="size-6" />
        </div>
      )}
      {badges}
      {v === "overlay" && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-white">
          <div className="line-clamp-2 text-sm font-medium">{p.name}</div>
          <Price p={p} currency={currency} className="text-sm" />
        </div>
      )}
      {card.showQuickAdd && p.inStock && v !== "menu" && (
        // z-20: the card's stretched title link (after:absolute) must never sit above this button.
        <div className="absolute inset-x-2 bottom-2 z-20 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" style={v === "overlay" ? { bottom: "4.25rem" } : undefined}>
          <QuickAdd variantId={p.defaultVariantId} hasVariants={p.hasVariants} productUrl={url} />
        </div>
      )}
    </div>
  );

  if (v === "menu") {
    return (
      <article className="group flex gap-4 border-b py-4 sf-border">
        <div className="min-w-0 flex-1">
          <Link href={url} className="sf-h text-base hover:underline">{p.name}</Link>
          {p.shortDescription && <p className="sf-muted mt-1 line-clamp-2 text-sm">{p.shortDescription}</p>}
          <div className="mt-2 flex items-center gap-3">
            <Price p={p} currency={currency} />
            {p.inStock ? <QuickAdd variantId={p.defaultVariantId} hasVariants={p.hasVariants} productUrl={url} compact /> : <span className="sf-muted text-xs">Unavailable</span>}
          </div>
        </div>
        {p.image && (
          <Link href={url} className="size-24 shrink-0 overflow-hidden sf-radius">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt={p.name} loading="eager" decoding="async" className="size-full object-cover" />
          </Link>
        )}
      </article>
    );
  }

  return (
    <article
      className={cn(
        "group relative flex flex-col transition-all duration-300 ease-out hover:-translate-y-1",
        v === "bordered" && "overflow-hidden border sf-border sf-radius sf-surface hover:shadow-xl",
        v === "spec" && "border p-3 sf-border sf-radius sf-surface hover:shadow-xl",
        v === "overlay" && "overflow-hidden sf-radius hover:shadow-xl",
      )}
    >
      <Link href={url} className="block" tabIndex={-1} aria-hidden>
        {image}
      </Link>
      {v !== "overlay" && (
        <div className={cn("flex flex-1 flex-col gap-1", v === "bordered" ? "p-3" : v === "compact" ? "pt-2" : "pt-3")}>
          {card.showBrand && p.brand && <span className="sf-muted text-[11px] font-semibold uppercase tracking-wider">{p.brand}</span>}
          <Link href={url} className={cn("line-clamp-2 font-medium after:absolute after:inset-0 hover:underline", v === "compact" ? "text-[13px]" : "text-sm")}>
            {p.name}
          </Link>
          {v === "spec" && p.specsPreview.length > 0 && (
            <ul className="sf-muted mt-1 flex flex-col gap-0.5 text-xs">
              {p.specsPreview.slice(0, 3).map((s) => (
                <li key={s.label} className="truncate">
                  <span className="font-medium" style={{ color: "var(--s-text)" }}>{s.label}:</span> {s.value}
                </li>
              ))}
            </ul>
          )}
          <Price p={p} currency={currency} className={v === "compact" ? "text-[13px]" : "text-sm"} />
          {p.rating && <RatingLine rating={p.rating} />}
          {showStock && <StockBar p={p} />}
          {!showStock && p.inStock && p.lowStock && <span className="text-xs font-medium" style={{ color: "var(--s-accent)" }}>Almost gone</span>}
        </div>
      )}
      {v === "overlay" && (
        <Link href={url} className="absolute inset-0" aria-label={p.name} />
      )}
    </article>
  );
}
