import Link from "next/link";
import { SearchX } from "lucide-react";
import type { ProductQuery } from "@/lib/storefront/types";
import { ProductCard } from "@/components/storefront/product-card";
import { ShopFilters, ShopToolbar } from "@/components/storefront/shop-filters";
import { demoStore } from "../context";

type SP = { q?: string; category?: string; brand?: string; min?: string; max?: string; stock?: string; sale?: string; sort?: string; page?: string };
const SORTS = ["featured", "newest", "price-asc", "price-desc", "name"] as const;

export const metadata = { title: "Shop" };

export default async function DemoShopPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { ctx, repo, href } = await demoStore("/shop");
  const page = Math.max(1, Math.min(50, Number(sp.page) || 1));
  const money = (v?: string) => (v && /^\d{1,9}$/.test(v) ? Number(v) * 100 : undefined);
  const query: ProductQuery = {
    q: sp.q?.slice(0, 100) || undefined,
    category: sp.category || undefined,
    brand: sp.brand || undefined,
    minPrice: money(sp.min),
    maxPrice: money(sp.max),
    inStock: sp.stock === "1" || undefined,
    onSale: sp.sale === "1" || undefined,
    sort: SORTS.includes(sp.sort as (typeof SORTS)[number]) ? (sp.sort as ProductQuery["sort"]) : "featured",
    page,
    pageSize: 24,
  };
  const [result, categories, brands] = await Promise.all([repo.searchProducts(query), repo.categories(), repo.brands()]);
  const activeCat = categories.find((c) => c.slug === sp.category);
  const opts = { categories: categories.map((c) => ({ slug: c.slug, name: c.name })), brands: brands.map((b) => ({ slug: b.slug, name: b.name })), currencySymbol: "₦" };
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="sf-h mb-8 text-3xl sm:text-4xl">{sp.q ? `Results for “${sp.q.slice(0, 60)}”` : activeCat ? activeCat.name : "Shop all"}</h1>
      <div className="flex gap-10">
        <ShopFilters {...opts} />
        <div className="min-w-0 flex-1">
          <ShopToolbar total={result.total} {...opts} />
          {result.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <SearchX className="sf-muted size-10" />
              <p className="font-medium">No products found</p>
              <Link href={href("/shop")} className="sf-btn sf-btn-outline mt-2">See all products</Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
              {result.items.map((p) => (
                <ProductCard key={p.id} p={p} card={ctx.theme.productCard} currency="NGN" href={href} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
