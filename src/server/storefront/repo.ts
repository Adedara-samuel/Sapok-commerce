import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import type { BrandData, CategoryData, ProductCardData, ProductDetailData, ProductPage, ProductQuery, StorefrontRepo } from "@/lib/storefront/types";
import { getTenantEntitlements } from "../entitlements/service";
import { listReviews, ratingsFor } from "./reviews";

const cardInclude = {
  brand: { select: { name: true } },
  category: { select: { name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 2, select: { url: true } },
  variants: {
    orderBy: { sortOrder: "asc" },
    select: { id: true, priceMinor: true, compareAtMinor: true, trackInventory: true, allowBackorder: true, lowStockThreshold: true, inventory: { select: { onHand: true, reserved: true } } },
  },
} satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

const NEW_DAYS = 30;

function toCard(p: CardRow): ProductCardData {
  const v = p.variants;
  const avail = (x: CardRow["variants"][number]) => x.inventory.reduce((s, l) => s + l.onHand - l.reserved, 0);
  const inStock = v.some((x) => !x.trackInventory || x.allowBackorder || avail(x) > 0);
  const lowStock = inStock && v.every((x) => !x.trackInventory || avail(x) <= x.lowStockThreshold);
  const prices = v.map((x) => x.priceMinor);
  const min = prices.length ? Math.min(...prices) : 0;
  const cheapest = v.find((x) => x.priceMinor === min);
  const specs = Array.isArray(p.specifications) ? (p.specifications as { label: string; value: string }[]) : [];
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand?.name ?? null,
    category: p.category?.name ?? null,
    image: p.images[0]?.url ?? null,
    hoverImage: p.images[1]?.url ?? null,
    priceMinor: min,
    maxPriceMinor: prices.length ? Math.max(...prices) : 0,
    compareAtMinor: cheapest?.compareAtMinor && cheapest.compareAtMinor > min ? cheapest.compareAtMinor : null,
    inStock,
    lowStock,
    isNew: Date.now() - p.createdAt.getTime() < NEW_DAYS * 86_400_000,
    defaultVariantId: v[0]?.id ?? null,
    hasVariants: v.length > 1,
    shortDescription: p.shortDescription,
    specsPreview: specs.slice(0, 3),
    rating: null,
    sold: 0,
    // Only when every variant is tracked without backorders is the number of units left meaningful.
    stockLeft: v.length && v.every((x) => x.trackInventory && !x.allowBackorder) ? Math.max(0, v.reduce((s, x) => s + avail(x), 0)) : null,
  };
}

export function createDbStorefrontRepo(tenantId: string): StorefrontRepo {
  const live: Prisma.ProductWhereInput = { tenantId, status: "ACTIVE", deletedAt: null };
  let reviewsOn: Promise<boolean> | null = null;
  const reviewsEnabled = () => (reviewsOn ??= getTenantEntitlements(tenantId).then((e) => e.reviews.enabled));

  /** Adds real ratings (when the plan includes reviews) and units sold in paid orders. */
  async function enrich<T extends ProductCardData>(cards: T[]): Promise<T[]> {
    if (!cards.length) return cards;
    const ids = cards.map((c) => c.id);
    const [ratings, sold] = await Promise.all([
      reviewsEnabled().then((on) => (on ? ratingsFor(tenantId, ids) : new Map<string, { average: number; count: number }>())),
      db.orderItem.groupBy({ by: ["productId"], where: { tenantId, productId: { in: ids }, order: { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } } }, _sum: { quantity: true } }),
    ]);
    const soldBy = new Map(sold.map((s) => [s.productId, s._sum.quantity ?? 0]));
    return cards.map((c) => ({ ...c, rating: ratings.get(c.id) ?? null, sold: soldBy.get(c.id) ?? 0 }));
  }

  return {
    async categories(): Promise<CategoryData[]> {
      const rows = await db.category.findMany({
        where: { tenantId, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { _count: { select: { products: { where: { status: "ACTIVE", deletedAt: null } } } } },
      });
      return rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl, parentId: c.parentId, productCount: c._count.products }));
    },

    async brands(): Promise<BrandData[]> {
      const rows = await db.brand.findMany({ where: { tenantId, products: { some: live } }, orderBy: { name: "asc" } });
      return rows.map((b) => ({ id: b.id, name: b.name, slug: b.slug, logoUrl: b.logoUrl }));
    },

    async sectionProducts(source, limit, categorySlug) {
      if (source === "bestsellers") {
        const top = await db.orderItem.groupBy({
          by: ["productId"],
          where: { tenantId, order: { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } } },
          _sum: { quantity: true },
          orderBy: { _sum: { quantity: "desc" } },
          take: limit,
        });
        const ids = top.map((t) => t.productId);
        const rows = await db.product.findMany({ where: { ...live, id: { in: ids } }, include: cardInclude });
        const ordered = ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as CardRow[];
        if (ordered.length < limit) {
          const fill = await db.product.findMany({ where: { ...live, id: { notIn: ordered.map((o) => o.id) } }, orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }], take: limit - ordered.length, include: cardInclude });
          ordered.push(...fill);
        }
        return enrich(ordered.map(toCard));
      }
      const where: Prisma.ProductWhereInput =
        source === "featured"
          ? { ...live, isFeatured: true }
          : source === "on-sale"
            ? { ...live, variants: { some: { compareAtMinor: { not: null } } } }
            : source === "category" && categorySlug
              ? { ...live, category: { slug: categorySlug } }
              : live;
      let rows = await db.product.findMany({ where, orderBy: { createdAt: "desc" }, take: limit, include: cardInclude });
      if (source === "featured" && rows.length === 0) rows = await db.product.findMany({ where: live, orderBy: { createdAt: "desc" }, take: limit, include: cardInclude });
      return enrich(rows.map(toCard).filter((c) => source !== "on-sale" || c.compareAtMinor != null));
    },

    async searchProducts(q: ProductQuery): Promise<ProductPage> {
      const page = Math.max(1, q.page ?? 1);
      const pageSize = Math.min(48, q.pageSize ?? 24);
      const where: Prisma.ProductWhereInput = {
        ...live,
        ...(q.category ? { category: { OR: [{ slug: q.category }, { parent: { slug: q.category } }] } } : {}),
        ...(q.brand ? { brand: { slug: q.brand } } : {}),
        ...(q.q
          ? {
              OR: [
                { name: { contains: q.q, mode: "insensitive" } },
                { shortDescription: { contains: q.q, mode: "insensitive" } },
                { tags: { has: q.q.toLowerCase() } },
                { brand: { name: { contains: q.q, mode: "insensitive" } } },
                { category: { name: { contains: q.q, mode: "insensitive" } } },
              ],
            }
          : {}),
        ...(q.minPrice != null || q.maxPrice != null
          ? { variants: { some: { priceMinor: { ...(q.minPrice != null ? { gte: q.minPrice } : {}), ...(q.maxPrice != null ? { lte: q.maxPrice } : {}) } } } }
          : {}),
      };
      const needsMemorySort = q.sort === "price-asc" || q.sort === "price-desc" || q.inStock || q.onSale;
      if (!needsMemorySort) {
        const orderBy: Prisma.ProductOrderByWithRelationInput[] =
          q.sort === "name" ? [{ name: "asc" }] : q.sort === "newest" ? [{ createdAt: "desc" }] : [{ isFeatured: "desc" }, { createdAt: "desc" }];
        const [rows, total] = await Promise.all([
          db.product.findMany({ where, orderBy, skip: (page - 1) * pageSize, take: pageSize, include: cardInclude }),
          db.product.count({ where }),
        ]);
        return { items: await enrich(rows.map(toCard)), total, page, pageSize };
      }
      // Price sorts / stock filters over a bounded candidate set (single-store catalogues).
      const rows = await db.product.findMany({ where, take: 2000, include: cardInclude, orderBy: { createdAt: "desc" } });
      let cards = rows.map(toCard);
      if (q.inStock) cards = cards.filter((c) => c.inStock);
      if (q.onSale) cards = cards.filter((c) => c.compareAtMinor != null);
      if (q.sort === "price-asc") cards.sort((a, b) => a.priceMinor - b.priceMinor);
      if (q.sort === "price-desc") cards.sort((a, b) => b.priceMinor - a.priceMinor);
      return { items: await enrich(cards.slice((page - 1) * pageSize, page * pageSize)), total: cards.length, page, pageSize };
    },

    async product(slug: string): Promise<ProductDetailData | null> {
      const p = await db.product.findFirst({
        where: { ...live, slug },
        include: {
          ...cardInclude,
          images: { orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
          variants: {
            orderBy: { sortOrder: "asc" },
            select: { id: true, title: true, sku: true, optionValues: true, priceMinor: true, compareAtMinor: true, trackInventory: true, allowBackorder: true, lowStockThreshold: true, inventory: { select: { onHand: true, reserved: true } } },
          },
        },
      });
      if (!p) return null;
      const [card] = await enrich([toCard(p as unknown as CardRow)]);
      return {
        ...card,
        description: p.description,
        images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
        specifications: Array.isArray(p.specifications) ? (p.specifications as { label: string; value: string }[]) : [],
        options: Array.isArray(p.options) ? (p.options as { name: string; values: string[] }[]) : [],
        variants: p.variants.map((v) => ({
          id: v.id,
          title: v.title,
          sku: v.sku,
          optionValues: (v.optionValues as Record<string, string> | null) ?? {},
          priceMinor: v.priceMinor,
          compareAtMinor: v.compareAtMinor && v.compareAtMinor > v.priceMinor ? v.compareAtMinor : null,
          available: v.trackInventory ? Math.max(0, v.inventory.reduce((s, l) => s + l.onHand - l.reserved, 0)) : null,
          allowBackorder: v.allowBackorder,
        })),
        tags: p.tags,
        categorySlug: p.category?.slug ?? null,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        videoUrl: p.videoUrl,
        type: p.type,
      };
    },

    async related(productId: string, limit: number) {
      const p = await db.product.findFirst({ where: { id: productId, tenantId }, select: { relatedProductIds: true, categoryId: true } });
      if (!p) return [];
      const explicit = p.relatedProductIds.length
        ? await db.product.findMany({ where: { ...live, id: { in: p.relatedProductIds } }, include: cardInclude, take: limit })
        : [];
      const fill =
        explicit.length < limit
          ? await db.product.findMany({
              where: { ...live, id: { notIn: [productId, ...explicit.map((e) => e.id)] }, ...(p.categoryId ? { categoryId: p.categoryId } : {}) },
              include: cardInclude,
              take: limit - explicit.length,
              orderBy: { createdAt: "desc" },
            })
          : [];
      return enrich([...explicit, ...fill].map(toCard));
    },

    async reviews(productId: string, page = 1) {
      if (!(await reviewsEnabled())) return { summary: { average: 0, count: 0, distribution: [0, 0, 0, 0, 0] }, items: [], total: 0, page: 1, pageSize: 10 };
      return listReviews(tenantId, productId, page);
    },

    async priceBounds() {
      const agg = await db.productVariant.aggregate({ where: { tenantId, product: live }, _min: { priceMinor: true }, _max: { priceMinor: true } });
      return { min: agg._min.priceMinor ?? 0, max: agg._max.priceMinor ?? 0 };
    },
  };
}
