import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchX } from "lucide-react";
import { loadStore } from "@/server/storefront/context";
import { createDbStorefrontRepo } from "@/server/storefront/repo";
import type { ProductQuery } from "@/lib/storefront/types";
import { ProductCard } from "@/components/storefront/product-card";
import { ShopFilters, ShopToolbar } from "@/components/storefront/shop-filters";
import { sfHref } from "@/components/storefront/theme-vars";

type SP = { q?: string; category?: string; brand?: string; min?: string; max?: string; stock?: string; sale?: string; sort?: string; page?: string };
const SORTS = ["featured", "newest", "price-asc", "price-desc", "name"] as const;

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  return { title: sp.q ? `Search: ${sp.q.slice(0, 60)}` : "Shop" };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<SP> }) {
  const { site } = await params;
  const sp = await searchParams;
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx, tenantId } = load;
  const repo = createDbStorefrontRepo(tenantId);
  const page = Math.max(1, Math.min(500, Number(sp.page) || 1));
  const money = (v?: string) => (v && /^\d{1,9}$/.test(v) ? Number(v) * 100 : undefined);
  const query: ProductQuery = {
    q: sp.q?.slice(0, 100) || undefined,
    category: sp.category?.slice(0, 80) || undefined,
    brand: sp.brand?.slice(0, 80) || undefined,
    minPrice: money(sp.min),
    maxPrice: money(sp.max),
    inStock: sp.stock === "1" || undefined,
    onSale: sp.sale === "1" || undefined,
    sort: SORTS.includes(sp.sort as (typeof SORTS)[number]) ? (sp.sort as ProductQuery["sort"]) : "featured",
    page,
    pageSize: 24,
  };
  const [result, categories, brands] = await Promise.all([repo.searchProducts(query), repo.categories(), repo.brands()]);
  const href = (p: string) => sfHref(ctx.basePath, p, ctx.isDraft);
  const activeCat = categories.find((c) => c.slug === sp.category);
  const pages = Math.ceil(result.total / result.pageSize);
  const pageHref = (n: number) => {
    const q = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);
    if (n > 1) q.set("page", String(n));
    const s = q.toString();
    return href(`/shop${s ? `?${s}` : ""}`);
  };
  const symbol = ctx.store.currency === "NGN" ? "₦" : ctx.store.currency;
  const isMenu = ctx.theme.productCard.variant === "menu";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <nav aria-label="Breadcrumb" className="sf-muted mb-2 text-xs">
          <Link href={href("/")} className="hover:underline">Home</Link> / <span>{activeCat ? activeCat.name : "Shop"}</span>
        </nav>
        <h1 className="sf-h text-3xl sm:text-4xl">{sp.q ? `Results for “${sp.q.slice(0, 60)}”` : activeCat ? activeCat.name : "Shop all"}</h1>
      </div>
      <div className="flex gap-10">
        <ShopFilters categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} brands={brands.map((b) => ({ slug: b.slug, name: b.name }))} currencySymbol={symbol} />
        <div className="min-w-0 flex-1">
          <ShopToolbar total={result.total} categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} brands={brands.map((b) => ({ slug: b.slug, name: b.name }))} currencySymbol={symbol} />
          {result.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <SearchX className="sf-muted size-10" />
              <p className="font-medium">No products found</p>
              <p className="sf-muted text-sm">Try a different search or remove some filters.</p>
              <Link href={href("/shop")} className="sf-btn sf-btn-outline mt-2">See all products</Link>
            </div>
          ) : (
            <div className={isMenu ? "grid gap-x-8 md:grid-cols-2" : "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3"}>
              {result.items.map((p) => (
                <ProductCard key={p.id} p={p} card={ctx.theme.productCard} currency={ctx.store.currency} href={href} />
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
              {page > 1 && <Link href={pageHref(page - 1)} className="sf-chip">Previous</Link>}
              <span className="sf-muted px-3 text-sm">
                Page {page} of {pages}
              </span>
              {page < pages && <Link href={pageHref(page + 1)} className="sf-chip">Next</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
