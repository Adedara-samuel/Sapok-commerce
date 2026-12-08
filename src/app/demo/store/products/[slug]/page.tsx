import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/storefront/product-view";
import { ProductCard } from "@/components/storefront/product-card";
import { Paras } from "@/components/storefront/sections";
import { demoStore } from "../../context";
import { ProductReviews } from "@/components/storefront/reviews";

export default async function DemoProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { ctx, repo, href, s } = await demoStore(`/products/${slug}`);
  const p = await repo.product(decodeURIComponent(slug));
  if (!p) notFound();
  const [related, reviews] = await Promise.all([repo.related(p.id, 4), repo.reviews(p.id)]);
  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-6 lg:pb-8">
      <nav aria-label="Breadcrumb" className="sf-muted mb-6 text-xs">
        <Link href={href("/")} className="hover:underline">Home</Link> / <Link href={href(p.categorySlug ? `/shop?category=${p.categorySlug}` : "/shop")} className="hover:underline">{p.category}</Link> / <span>{p.name}</span>
      </nav>
      <ProductView p={p} theme={ctx.theme} initiallySaved={s.wishlist.includes(p.id)} />
      {(p.description || p.specifications.length > 0) && (
        <div className="mt-16 grid gap-12 border-t pt-12 sf-border lg:grid-cols-[1.4fr_1fr]">
          {p.description && (
            <section>
              <h2 className="sf-h mb-4 text-2xl">Description</h2>
              <Paras text={p.description} className="leading-relaxed" />
            </section>
          )}
          {p.specifications.length > 0 && (
            <section>
              <h2 className="sf-h mb-4 text-2xl">{ctx.theme.productPage.specsLabel}</h2>
              <dl className="divide-y text-sm" style={{ borderColor: "var(--s-border)" }}>
                {p.specifications.map((x) => (
                  <div key={x.label} className="grid grid-cols-[40%_1fr] gap-4 py-2.5">
                    <dt className="sf-muted">{x.label}</dt>
                    <dd>{x.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}
      <ProductReviews productId={p.id} productSlug={p.slug} initial={reviews} />
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="sf-h mb-6 text-2xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} p={r} card={ctx.theme.productCard} currency="NGN" href={href} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
