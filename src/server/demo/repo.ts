import "server-only";
import type { BrandData, CategoryData, ProductCardData, ProductDetailData, ProductPage, ProductQuery, ReviewData, ReviewPage, StorefrontRepo } from "@/lib/storefront/types";
import type { DemoProduct, DemoReview } from "./fixtures";
import { available, type DemoState } from "./state";

const DAY = 86_400_000;

export const demoReviewData = (r: DemoReview): ReviewData => ({
  id: r.id,
  rating: r.rating,
  title: r.title,
  body: r.body,
  authorName: r.authorName,
  createdAt: new Date(Date.now() - r.daysAgo * DAY).toISOString(),
  vendorReply: r.vendorReply,
  repliedAt: r.vendorReply ? new Date(Date.now() - Math.max(0, r.daysAgo - 1) * DAY).toISOString() : null,
});

export function demoReviewPage(s: DemoState, productId: string, page = 1, pageSize = 10): ReviewPage {
  const all = s.reviews.filter((r) => r.productId === productId && !r.hidden).sort((a, b) => a.daysAgo - b.daysAgo);
  const distribution = [5, 4, 3, 2, 1].map((star) => all.filter((r) => r.rating === star).length);
  const average = all.length ? Math.round((all.reduce((t, r) => t + r.rating, 0) / all.length) * 10) / 10 : 0;
  return { summary: { average, count: all.length, distribution }, items: all.slice((page - 1) * pageSize, page * pageSize).map(demoReviewData), total: all.length, page, pageSize };
}

/** StorefrontRepo backed by the visitor's in-memory demo state. */
export function createDemoRepo(s: DemoState): StorefrontRepo {
  const live = () => s.products.filter((p) => p.status === "ACTIVE");
  const catName = (id: string) => s.categories.find((c) => c.id === id)?.name ?? null;

  const card = (p: DemoProduct): ProductCardData => {
    const prices = p.variants.map((v) => v.priceMinor);
    const min = Math.min(...prices);
    const cheapest = p.variants.find((v) => v.priceMinor === min)!;
    const stock = p.variants.reduce((t, v) => t + available(v), 0);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: catName(p.categoryId),
      image: p.images[0] ?? null,
      hoverImage: p.images[1] ?? null,
      priceMinor: min,
      maxPriceMinor: Math.max(...prices),
      compareAtMinor: cheapest.compareAtMinor,
      inStock: stock > 0,
      lowStock: stock > 0 && stock <= 3,
      isNew: p.createdDaysAgo <= 7,
      defaultVariantId: p.variants[0]?.id ?? null,
      hasVariants: p.variants.length > 1,
      shortDescription: p.shortDescription,
      specsPreview: p.specifications.slice(0, 3),
      rating: (() => { const r = demoReviewPage(s, p.id, 1, 0).summary; return r.count ? { average: r.average, count: r.count } : null; })(),
      sold: p.sold,
      stockLeft: stock,
    };
  };

  return {
    async categories(): Promise<CategoryData[]> {
      return s.categories.filter((c) => c.isActive !== false).map((c) => ({ id: c.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl || null, parentId: null, productCount: live().filter((p) => p.categoryId === c.id).length }));
    },
    async brands(): Promise<BrandData[]> {
      return s.brands;
    },
    async sectionProducts(source, limit, categorySlug) {
      let list = live();
      if (source === "featured") list = list.filter((p) => p.isFeatured);
      if (source === "newest") list = [...list].sort((a, b) => a.createdDaysAgo - b.createdDaysAgo);
      if (source === "bestsellers") list = [...list].sort((a, b) => b.sold - a.sold);
      if (source === "on-sale") list = list.filter((p) => p.variants.some((v) => v.compareAtMinor && v.compareAtMinor > v.priceMinor));
      if (source === "category") {
        const cat = s.categories.find((c) => c.slug === categorySlug);
        list = cat ? list.filter((p) => p.categoryId === cat.id) : [];
      }
      return list.slice(0, limit).map(card);
    },
    async searchProducts(q: ProductQuery): Promise<ProductPage> {
      let list = live().map((p) => ({ p, c: card(p) }));
      if (q.q) {
        const t = q.q.toLowerCase();
        list = list.filter(({ p }) => p.name.toLowerCase().includes(t) || p.tags.some((x) => x.includes(t)) || (p.brand ?? "").toLowerCase().includes(t));
      }
      if (q.category) {
        const cat = s.categories.find((c) => c.slug === q.category);
        list = cat ? list.filter(({ p }) => p.categoryId === cat.id) : [];
      }
      if (q.brand) {
        const b = s.brands.find((x) => x.slug === q.brand);
        list = b ? list.filter(({ p }) => p.brand === b.name) : [];
      }
      if (q.minPrice != null) list = list.filter(({ c }) => c.priceMinor >= q.minPrice!);
      if (q.maxPrice != null) list = list.filter(({ c }) => c.priceMinor <= q.maxPrice!);
      if (q.inStock) list = list.filter(({ c }) => c.inStock);
      if (q.onSale) list = list.filter(({ c }) => c.compareAtMinor != null && c.compareAtMinor > c.priceMinor);
      const sorters: Record<string, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
        newest: (a, b) => a.p.createdDaysAgo - b.p.createdDaysAgo,
        "price-asc": (a, b) => a.c.priceMinor - b.c.priceMinor,
        "price-desc": (a, b) => b.c.priceMinor - a.c.priceMinor,
        name: (a, b) => a.p.name.localeCompare(b.p.name),
        featured: (a, b) => Number(b.p.isFeatured) - Number(a.p.isFeatured) || b.p.sold - a.p.sold,
      };
      list.sort(sorters[q.sort ?? "featured"] ?? sorters.featured);
      const page = q.page ?? 1;
      const size = q.pageSize ?? 24;
      return { items: list.slice((page - 1) * size, page * size).map((x) => x.c), total: list.length, page, pageSize: size };
    },
    async product(slug): Promise<ProductDetailData | null> {
      const p = live().find((x) => x.slug === slug);
      if (!p) return null;
      const cat = s.categories.find((c) => c.id === p.categoryId);
      return {
        ...card(p),
        description: p.description,
        images: p.images.map((url) => ({ url, alt: p.name })),
        specifications: p.specifications,
        options: p.options,
        variants: p.variants.map((v) => ({ id: v.id, title: v.title, optionValues: v.optionValues, priceMinor: v.priceMinor, compareAtMinor: v.compareAtMinor, available: available(v), allowBackorder: false, sku: v.sku })),
        tags: p.tags,
        categorySlug: cat?.slug ?? null,
        seoTitle: null,
        seoDescription: null,
        videoUrl: null,
        type: "PHYSICAL",
      };
    },
    async related(productId, limit) {
      const p = s.products.find((x) => x.id === productId);
      return live()
        .filter((x) => x.id !== productId && x.categoryId === p?.categoryId)
        .slice(0, limit)
        .map(card);
    },
    async reviews(productId, page = 1) {
      return demoReviewPage(s, productId, page);
    },
    async priceBounds() {
      const prices = live().flatMap((p) => p.variants.map((v) => v.priceMinor));
      return { min: Math.min(...prices), max: Math.max(...prices) };
    },
  };
}
