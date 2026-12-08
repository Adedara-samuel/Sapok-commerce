import Link from "next/link";
import { notFound } from "next/navigation";
import { loadStore } from "@/server/storefront/context";
import { createDbStorefrontRepo } from "@/server/storefront/repo";
import { wishlistProductIds } from "@/server/storefront/account";
import { ProductView } from "@/components/storefront/product-view";
import { ProductCard } from "@/components/storefront/product-card";
import { Paras } from "@/components/storefront/sections";
import { JsonLd } from "@/components/storefront/json-ld";
import { sfHref } from "@/components/storefront/theme-vars";
import { ProductReviews } from "@/components/storefront/reviews";

type P = { params: Promise<{ site: string; slug: string }> };

export async function generateMetadata({ params }: P) {
  const { site, slug } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok") return {};
  const p = await createDbStorefrontRepo(load.tenantId).product(slug);
  if (!p) return { title: "Product not found" };
  return {
    title: p.seoTitle || p.name,
    description: p.seoDescription || p.shortDescription || p.description?.slice(0, 160) || undefined,
    alternates: load.ctx.canonicalOrigin ? { canonical: `${load.ctx.canonicalOrigin}/products/${p.slug}` } : undefined,
    openGraph: { title: p.name, images: p.images.slice(0, 1).map((i) => i.url), type: "website" },
  };
}

export default async function ProductPage({ params }: P) {
  const { site, slug } = await params;
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx, tenantId } = load;
  const repo = createDbStorefrontRepo(tenantId);
  const p = await repo.product(decodeURIComponent(slug).slice(0, 160));
  if (!p) notFound();
  const [related, saved, reviews] = await Promise.all([
    repo.related(p.id, 4),
    ctx.customer ? wishlistProductIds(tenantId, ctx.customer.id) : Promise.resolve([] as string[]),
    ctx.features.reviews ? repo.reviews(p.id) : Promise.resolve(null),
  ]);
  const href = (x: string) => sfHref(ctx.basePath, x, ctx.isDraft);
  const inStock = p.variants.some((v) => v.available == null || v.available > 0 || v.allowBackorder);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-6 lg:pb-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.name,
          image: p.images.map((i) => i.url),
          description: p.shortDescription || p.description?.slice(0, 500) || undefined,
          sku: p.variants[0]?.sku ?? undefined,
          brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
          aggregateRating: reviews && reviews.summary.count > 0 ? { "@type": "AggregateRating", ratingValue: reviews.summary.average, reviewCount: reviews.summary.count } : undefined,
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: ctx.store.currency,
            lowPrice: (p.priceMinor / 100).toFixed(2),
            highPrice: (p.maxPriceMinor / 100).toFixed(2),
            offerCount: p.variants.length,
            availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            url: ctx.canonicalOrigin ? `${ctx.canonicalOrigin}/products/${p.slug}` : undefined,
          },
        }}
      />
      <nav aria-label="Breadcrumb" className="sf-muted mb-6 text-xs">
        <Link href={href("/")} className="hover:underline">Home</Link> / <Link href={href(p.categorySlug ? `/shop?category=${p.categorySlug}` : "/shop")} className="hover:underline">{p.category ?? "Shop"}</Link> / <span>{p.name}</span>
      </nav>
      <ProductView p={p} theme={ctx.theme} initiallySaved={saved.includes(p.id)} />

      {(p.description || (ctx.theme.productPage.showSpecs && p.specifications.length > 0)) && (
        <div className="mt-16 grid gap-12 border-t pt-12 sf-border lg:grid-cols-[1.4fr_1fr]">
          {p.description && (
            <section>
              <h2 className="sf-h mb-4 text-2xl">Description</h2>
              <Paras text={p.description} className="leading-relaxed" />
            </section>
          )}
          {ctx.theme.productPage.showSpecs && p.specifications.length > 0 && (
            <section>
              <h2 className="sf-h mb-4 text-2xl">{ctx.theme.productPage.specsLabel}</h2>
              <dl className="divide-y sf-border text-sm" style={{ borderColor: "var(--s-border)" }}>
                {p.specifications.map((s) => (
                  <div key={s.label} className="grid grid-cols-[40%_1fr] gap-4 py-2.5">
                    <dt className="sf-muted">{s.label}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}

      {reviews && <ProductReviews productId={p.id} productSlug={p.slug} initial={reviews} />}

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="sf-h mb-6 text-2xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} p={r} card={ctx.theme.productCard} currency={ctx.store.currency} href={href} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
