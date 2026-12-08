import Link from "next/link";
import { ImageOff } from "lucide-react";
import type { ProductCardData } from "@/lib/storefront/types";
import type { ThemeConfig } from "@/lib/themes/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { QuickAdd } from "./quick-add";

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

export function ProductCard({ p, card, currency, href }: { p: ProductCardData; card: ThemeConfig["productCard"]; currency: string; href: (path: string) => string }) {
  const url = href(`/products/${p.slug}`);
  const onSale = p.compareAtMinor != null && p.compareAtMinor > p.priceMinor;
  const pct = onSale ? Math.round((1 - p.priceMinor / p.compareAtMinor!) * 100) : 0;
  const v = card.variant;
  const badges = (
    <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
      {!p.inStock && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-text)", color: "var(--s-bg)" }}>Sold out</span>}
      {p.inStock && onSale && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-accent)", color: "var(--s-primary-text)" }}>−{pct}%</span>}
      {p.inStock && !onSale && p.isNew && <span className="rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: "var(--s-primary)", color: "var(--s-primary-text)" }}>New</span>}
    </div>
  );
  const image = (
    <div className={cn("group/img relative overflow-hidden sf-surface", ASPECT[card.aspect], v !== "bordered" && "sf-radius")}>
      {p.image ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image} alt={p.name} loading="eager" decoding="async" className={cn("size-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.06]", p.hoverImage && "group-hover:opacity-0")} />
          {p.hoverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.hoverImage} alt="" aria-hidden loading="eager" decoding="async" className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          )}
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
        <div className="absolute inset-x-2 bottom-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100" style={v === "overlay" ? { bottom: "4.25rem" } : undefined}>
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
          {p.inStock && p.lowStock && <span className="text-xs font-medium" style={{ color: "var(--s-accent)" }}>Almost gone</span>}
        </div>
      )}
      {v === "overlay" && (
        <Link href={url} className="absolute inset-0" aria-label={p.name} />
      )}
    </article>
  );
}
