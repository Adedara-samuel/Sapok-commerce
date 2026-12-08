"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Minus, Plus, ShieldCheck, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import type { ProductDetailData } from "@/lib/storefront/types";
import type { ThemeConfig } from "@/lib/themes/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useStore } from "./provider";
import { StoreImage } from "./store-image";
import { Stars } from "./stars";

function Gallery({ images, name, layout }: { images: { url: string; alt: string | null }[]; name: string; layout: ThemeConfig["productPage"]["layout"] }) {
  const [i, setI] = React.useState(0);
  if (!images.length) return <div className="aspect-square sf-radius sf-surface" />;
  if (layout === "stacked")
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {images.map((im, k) => (
          <div key={im.url} className={cn("overflow-hidden sf-radius sf-surface", k === 0 && "sm:col-span-2")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={im.url} alt={im.alt ?? name} className="w-full object-cover" loading="eager" decoding="async" />
          </div>
        ))}
      </div>
    );
  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse">
      <div className="sf-img-ph relative aspect-square flex-1 overflow-hidden sf-radius">
        <StoreImage key={images[i].url} src={images[i].url} alt={images[i].alt ?? name} sizes="(min-width: 1024px) 50vw, 100vw" priority className="animate-fade-in" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto md:w-20 md:flex-col" role="tablist" aria-label="Product images">
          {images.map((im, k) => (
            <button key={im.url} role="tab" aria-selected={k === i} aria-label={`Image ${k + 1}`} onClick={() => setI(k)} className={cn("size-16 shrink-0 overflow-hidden border-2 sf-radius md:size-20", k === i ? "" : "border-transparent opacity-70 hover:opacity-100")} style={k === i ? { borderColor: "var(--s-text)" } : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductView({ p, theme, initiallySaved }: { p: ProductDetailData; theme: ThemeConfig; initiallySaved: boolean }) {
  const { addToCart, actions, site, currency, customer, href } = useStore();
  const router = useRouter();
  const firstAvailable = p.variants.find((v) => v.available == null || v.available > 0 || v.allowBackorder) ?? p.variants[0];
  const [sel, setSel] = React.useState<Record<string, string>>(firstAvailable?.optionValues ?? {});
  const [qty, setQty] = React.useState(1);
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(initiallySaved);

  const variant = p.options.length ? p.variants.find((v) => p.options.every((o) => v.optionValues[o.name] === sel[o.name])) ?? null : p.variants[0] ?? null;
  const stockLeft = variant?.available;
  const purchasable = !!variant && (stockLeft == null || stockLeft > 0 || variant.allowBackorder);
  const maxQty = variant && stockLeft != null && !variant.allowBackorder ? Math.max(1, Math.min(99, stockLeft)) : 99;
  const onSale = variant?.compareAtMinor != null && variant.compareAtMinor > variant.priceMinor;

  React.useEffect(() => setQty((q) => Math.min(q, maxQty)), [maxQty]);

  const optionAvailable = (name: string, value: string) =>
    p.variants.some((v) => v.optionValues[name] === value && p.options.every((o) => o.name === name || !sel[o.name] || v.optionValues[o.name] === sel[o.name]) && (v.available == null || v.available > 0 || v.allowBackorder));

  return (
    <div className={cn("grid gap-10", theme.productPage.layout === "split" ? "lg:grid-cols-2" : "lg:grid-cols-[1.2fr_1fr]")}>
      <Gallery images={p.images} name={p.name} layout={theme.productPage.layout} />
      <div className="lg:sticky lg:top-24 lg:self-start">
        {p.brand && <div className="sf-muted mb-1 text-xs font-semibold uppercase tracking-wider">{p.brand}</div>}
        <h1 className="sf-h text-3xl sm:text-4xl">{p.name}</h1>
        {(p.rating || p.sold > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {p.rating && (
              <a href="#reviews" className="inline-flex items-center gap-1.5 hover:underline">
                <Stars value={p.rating.average} />
                <span className="tabular font-medium">{p.rating.average.toFixed(1)}</span>
                <span className="sf-muted">({p.rating.count.toLocaleString()} {p.rating.count === 1 ? "review" : "reviews"})</span>
              </a>
            )}
            {p.sold > 0 && <span className="sf-muted tabular">{p.sold.toLocaleString()} sold</span>}
          </div>
        )}
        <div className="mt-3 flex items-baseline gap-3 text-xl">
          <span className="tabular font-semibold">{formatMoney(variant?.priceMinor ?? p.priceMinor, currency)}</span>
          {onSale && <s className="sf-muted tabular text-base">{formatMoney(variant!.compareAtMinor!, currency)}</s>}
          {onSale && (
            <span className="rounded px-2 py-0.5 text-xs font-semibold" style={{ background: "var(--s-accent)", color: "var(--s-primary-text)" }}>
              Save {Math.round((1 - variant!.priceMinor / variant!.compareAtMinor!) * 100)}%
            </span>
          )}
        </div>
        {p.shortDescription && <p className="sf-muted mt-4 leading-relaxed">{p.shortDescription}</p>}

        {p.options.map((o) => (
          <fieldset key={o.name} className="mt-6">
            <legend className="mb-2 text-sm font-semibold">
              {o.name}: <span className="sf-muted font-normal">{sel[o.name] ?? "Choose"}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {o.values.map((val) => (
                <button key={val} type="button" aria-pressed={sel[o.name] === val} disabled={!optionAvailable(o.name, val)} onClick={() => setSel((s) => ({ ...s, [o.name]: val }))} className="sf-chip min-w-11 justify-center">
                  {val}
                </button>
              ))}
            </div>
          </fieldset>
        ))}

        <div className="mt-6 text-sm">
          {!variant ? (
            <span className="sf-muted">This combination isn&apos;t available.</span>
          ) : !purchasable ? (
            <span className="font-medium">Sold out</span>
          ) : stockLeft != null && stockLeft <= 5 && !variant.allowBackorder ? (
            <span className="font-medium" style={{ color: "var(--s-accent)" }}>Only {stockLeft} left</span>
          ) : stockLeft != null && stockLeft <= 0 ? (
            <span className="sf-muted">Available to order</span>
          ) : (
            <span className="sf-muted">In stock</span>
          )}
        </div>

        <div className="mt-4 flex gap-3">
          <div className="flex h-11 items-center rounded-full border sf-border" aria-label="Quantity">
            <button type="button" className="grid size-11 place-items-center disabled:opacity-40" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} aria-label="Decrease quantity">
              <Minus className="size-4" />
            </button>
            <span className="tabular w-8 text-center font-medium" aria-live="polite">{qty}</span>
            <button type="button" className="grid size-11 place-items-center disabled:opacity-40" disabled={qty >= maxQty} onClick={() => setQty((q) => q + 1)} aria-label="Increase quantity">
              <Plus className="size-4" />
            </button>
          </div>
          <button
            type="button"
            className="sf-btn flex-1"
            disabled={!purchasable || busy}
            onClick={async () => {
              if (!variant) return;
              setBusy(true);
              await addToCart(variant.id, qty);
              setBusy(false);
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />}
            {purchasable ? "Add to cart" : "Sold out"}
          </button>
          <button
            type="button"
            className="sf-btn sf-btn-outline w-11 px-0"
            aria-pressed={saved}
            aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
            onClick={async () => {
              if (!customer) {
                router.push(href(`/account/login?next=${encodeURIComponent(`/products/${p.slug}`)}`));
                return;
              }
              const r = await actions.wishlist(site, p.id);
              if (r.ok) {
                setSaved(r.data.saved);
                toast.success(r.data.saved ? "Saved to your wishlist" : "Removed from wishlist");
              } else toast.error(r.error);
            }}
          >
            <Heart className={cn("size-4", saved && "fill-current")} />
          </button>
        </div>

        {theme.productPage.trustNote && (
          <p className="sf-muted mt-4 flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 shrink-0" /> {theme.productPage.trustNote}
          </p>
        )}
        {variant?.sku && <p className="sf-muted mt-2 text-xs">SKU: {variant.sku}</p>}

        {/* Mobile sticky buy bar */}
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] sf-border lg:hidden" style={{ background: "color-mix(in oklab, var(--s-bg) 94%, transparent)", backdropFilter: "blur(10px)" }}>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs sf-muted">{p.name}</div>
            <div className="tabular font-semibold">{formatMoney(variant?.priceMinor ?? p.priceMinor, currency)}</div>
          </div>
          <button
            type="button"
            className="sf-btn shrink-0"
            disabled={!purchasable || busy}
            onClick={async () => {
              if (!variant) return;
              setBusy(true);
              await addToCart(variant.id, qty);
              setBusy(false);
            }}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />}
            {purchasable ? "Add to cart" : "Sold out"}
          </button>
        </div>
      </div>
    </div>
  );
}
