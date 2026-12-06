import "server-only";
import { z } from "zod";
import { Prisma, type ProductStatus } from "@prisma/client";
import { db, type Tx } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { requireCapacity } from "../entitlements/service";
import { recordMovement, defaultLocationId } from "../inventory/service";
import { slugify } from "@/lib/slug";
import { MAX_MINOR } from "@/lib/money";

const money = z.number().int().min(0).max(MAX_MINOR);
const uuid = z.string().uuid();

export const variantInput = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1).max(120).default("Default"),
  sku: z.string().trim().max(64).optional().or(z.literal("")),
  barcode: z.string().trim().max(64).optional().or(z.literal("")),
  optionValues: z.record(z.string(), z.string().max(60)).optional(),
  priceMinor: money,
  compareAtMinor: money.nullable().optional(),
  costMinor: money.nullable().optional(),
  trackInventory: z.boolean().default(true),
  allowBackorder: z.boolean().default(false),
  lowStockThreshold: z.number().int().min(0).max(100000).default(5),
  weightGrams: z.number().int().min(0).max(1_000_000).nullable().optional(),
  initialStock: z.number().int().min(0).max(1_000_000).optional(),
});

export const productInput = z
  .object({
    name: z.string().trim().min(2, "Enter a product name").max(160),
    slug: z.string().trim().max(160).optional().or(z.literal("")),
    type: z.enum(["PHYSICAL", "DIGITAL", "SERVICE"]).default("PHYSICAL"),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
    shortDescription: z.string().trim().max(300).optional().or(z.literal("")),
    description: z.string().trim().max(8000).optional().or(z.literal("")),
    specifications: z.array(z.object({ label: z.string().trim().min(1).max(60), value: z.string().trim().min(1).max(300) })).max(40).default([]),
    categoryId: uuid.nullable().optional(),
    brandId: uuid.nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
    isFeatured: z.boolean().default(false),
    options: z.array(z.object({ name: z.string().trim().min(1).max(30), values: z.array(z.string().trim().min(1).max(60)).min(1).max(50) })).max(3).default([]),
    variants: z.array(variantInput).min(1, "Add at least one price").max(100),
    images: z.array(z.object({ url: z.string().url().max(500), publicId: z.string().max(200).optional().nullable(), alt: z.string().max(160).optional().nullable() })).max(12).default([]),
    videoUrl: z.string().url().max(500).optional().or(z.literal("")),
    seoTitle: z.string().trim().max(70).optional().or(z.literal("")),
    seoDescription: z.string().trim().max(170).optional().or(z.literal("")),
    collectionIds: z.array(uuid).max(20).default([]),
    relatedProductIds: z.array(uuid).max(12).default([]),
  })
  .superRefine((p, ctx) => {
    p.variants.forEach((v, i) => {
      if (v.compareAtMinor != null && v.compareAtMinor > 0 && v.compareAtMinor <= v.priceMinor) {
        ctx.addIssue({ code: "custom", path: ["variants", i, "compareAtMinor"], message: "Compare-at price must be higher than the price" });
      }
    });
    const skus = p.variants.map((v) => v.sku).filter(Boolean);
    if (new Set(skus).size !== skus.length) ctx.addIssue({ code: "custom", path: ["variants"], message: "SKUs must be unique" });
  });

export type ProductInput = z.input<typeof productInput>;

/** Ensure every referenced record belongs to the tenant (prevents cross-tenant linking by id). */
async function assertOwnedRefs(tx: Tx, tenantId: string, p: z.infer<typeof productInput>, selfId?: string) {
  if (p.categoryId && !(await tx.category.findFirst({ where: { id: p.categoryId, tenantId }, select: { id: true } }))) throw Errors.validation("Invalid category");
  if (p.brandId && !(await tx.brand.findFirst({ where: { id: p.brandId, tenantId }, select: { id: true } }))) throw Errors.validation("Invalid brand");
  if (p.collectionIds.length) {
    const n = await tx.collection.count({ where: { id: { in: p.collectionIds }, tenantId } });
    if (n !== new Set(p.collectionIds).size) throw Errors.validation("Invalid collection");
  }
  const related = p.relatedProductIds.filter((id) => id !== selfId);
  if (related.length) {
    const n = await tx.product.count({ where: { id: { in: related }, tenantId, deletedAt: null } });
    if (n !== new Set(related).size) throw Errors.validation("Invalid related product");
  }
}

async function uniqueSlug(tx: Tx, tenantId: string, base: string, excludeId?: string) {
  const root = slugify(base) || "product";
  let slug = root;
  for (let i = 2; i < 200; i++) {
    const clash = await tx.product.findFirst({ where: { tenantId, slug, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: { id: true } });
    if (!clash) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now().toString(36)}`;
}

function mapUniqueError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    const target = String((e.meta?.target as string[] | undefined)?.join(",") ?? "");
    if (target.includes("sku")) throw Errors.validation("A variant with this SKU already exists in your store", { fields: { variants: "Duplicate SKU" } });
    throw Errors.conflict("A product with this URL already exists");
  }
  throw e;
}

export async function createProduct(tenantId: string, raw: ProductInput, actor: Actor) {
  const p = productInput.parse(raw);
  if (p.status !== "ARCHIVED") await requireCapacity(tenantId, "products.max");
  try {
    return await db.$transaction(async (tx) => {
      await assertOwnedRefs(tx, tenantId, p);
      const slug = await uniqueSlug(tx, tenantId, p.slug || p.name);
      const product = await tx.product.create({
        data: {
          tenantId,
          name: p.name,
          slug,
          type: p.type,
          status: p.status as ProductStatus,
          shortDescription: p.shortDescription || null,
          description: p.description || null,
          specifications: p.specifications,
          categoryId: p.categoryId ?? null,
          brandId: p.brandId ?? null,
          tags: p.tags,
          isFeatured: p.isFeatured,
          options: p.options,
          videoUrl: p.videoUrl || null,
          seoTitle: p.seoTitle || null,
          seoDescription: p.seoDescription || null,
          relatedProductIds: p.relatedProductIds,
          images: { create: p.images.map((img, i) => ({ tenantId, url: img.url, publicId: img.publicId ?? null, alt: img.alt ?? p.name, sortOrder: i })) },
          collections: { create: p.collectionIds.map((collectionId, i) => ({ collectionId, sortOrder: i })) },
        },
      });
      const locationId = await defaultLocationId(tx, tenantId);
      for (const [i, v] of p.variants.entries()) {
        const variant = await tx.productVariant.create({
          data: {
            tenantId,
            productId: product.id,
            title: v.title,
            sku: v.sku || null,
            barcode: v.barcode || null,
            optionValues: v.optionValues ?? undefined,
            priceMinor: v.priceMinor,
            compareAtMinor: v.compareAtMinor || null,
            costMinor: v.costMinor ?? null,
            trackInventory: p.type === "PHYSICAL" ? v.trackInventory : false,
            allowBackorder: v.allowBackorder,
            lowStockThreshold: v.lowStockThreshold,
            weightGrams: v.weightGrams ?? null,
            isDefault: i === 0,
            sortOrder: i,
          },
        });
        await tx.inventoryLevel.create({ data: { tenantId, variantId: variant.id, locationId, onHand: 0 } });
        if (v.initialStock && v.initialStock > 0) {
          await recordMovement(tx, { tenantId, variantId: variant.id, locationId, type: "INITIAL", quantity: v.initialStock, reason: "Initial stock", actorId: actor.id ?? null });
        }
      }
      await audit({ actor, tenantId, action: "product.created", entityType: "Product", entityId: product.id, summary: p.name }, tx);
      return product;
    });
  } catch (e) {
    mapUniqueError(e);
  }
}

export async function updateProduct(tenantId: string, productId: string, raw: ProductInput, actor: Actor) {
  const p = productInput.parse(raw);
  const existing = await db.product.findFirst({ where: { id: productId, tenantId, deletedAt: null }, include: { variants: true } });
  if (!existing) throw Errors.notFound("Product");
  if (existing.status === "ARCHIVED" && p.status !== "ARCHIVED") await requireCapacity(tenantId, "products.max");
  try {
    return await db.$transaction(async (tx) => {
      await assertOwnedRefs(tx, tenantId, p, productId);
      const slug = p.slug && p.slug !== existing.slug ? await uniqueSlug(tx, tenantId, p.slug, productId) : existing.slug;
      await tx.product.update({
        where: { id: productId },
        data: {
          name: p.name,
          slug,
          type: p.type,
          status: p.status as ProductStatus,
          shortDescription: p.shortDescription || null,
          description: p.description || null,
          specifications: p.specifications,
          categoryId: p.categoryId ?? null,
          brandId: p.brandId ?? null,
          tags: p.tags,
          isFeatured: p.isFeatured,
          options: p.options,
          videoUrl: p.videoUrl || null,
          seoTitle: p.seoTitle || null,
          seoDescription: p.seoDescription || null,
          relatedProductIds: p.relatedProductIds.filter((id) => id !== productId),
        },
      });
      // Images: replace in submitted order (supports reordering).
      await tx.productImage.deleteMany({ where: { productId } });
      if (p.images.length) {
        await tx.productImage.createMany({ data: p.images.map((img, i) => ({ tenantId, productId, url: img.url, publicId: img.publicId ?? null, alt: img.alt ?? p.name, sortOrder: i })) });
      }
      await tx.collectionProduct.deleteMany({ where: { productId } });
      if (p.collectionIds.length) await tx.collectionProduct.createMany({ data: p.collectionIds.map((collectionId, i) => ({ collectionId, productId, sortOrder: i })) });

      // Variants: update owned ones, create new, delete removed.
      const ownedIds = new Set(existing.variants.map((v) => v.id));
      const keep = new Set<string>();
      const locationId = await defaultLocationId(tx, tenantId);
      for (const [i, v] of p.variants.entries()) {
        const data = {
          title: v.title,
          sku: v.sku || null,
          barcode: v.barcode || null,
          optionValues: v.optionValues ?? Prisma.DbNull,
          priceMinor: v.priceMinor,
          compareAtMinor: v.compareAtMinor || null,
          costMinor: v.costMinor ?? null,
          trackInventory: p.type === "PHYSICAL" ? v.trackInventory : false,
          allowBackorder: v.allowBackorder,
          lowStockThreshold: v.lowStockThreshold,
          weightGrams: v.weightGrams ?? null,
          isDefault: i === 0,
          sortOrder: i,
        };
        if (v.id && ownedIds.has(v.id)) {
          await tx.productVariant.update({ where: { id: v.id }, data });
          keep.add(v.id);
        } else {
          const created = await tx.productVariant.create({ data: { ...data, tenantId, productId, optionValues: v.optionValues ?? undefined } });
          await tx.inventoryLevel.create({ data: { tenantId, variantId: created.id, locationId, onHand: 0 } });
          if (v.initialStock && v.initialStock > 0) {
            await recordMovement(tx, { tenantId, variantId: created.id, locationId, type: "INITIAL", quantity: v.initialStock, reason: "Initial stock", actorId: actor.id ?? null });
          }
          keep.add(created.id);
        }
      }
      const removed = [...ownedIds].filter((id) => !keep.has(id));
      if (removed.length) {
        const reserved = await tx.inventoryLevel.aggregate({ where: { variantId: { in: removed } }, _sum: { reserved: true } });
        if ((reserved._sum.reserved ?? 0) > 0) throw Errors.conflict("A variant you removed has stock held by unpaid orders. Try again once those orders complete.");
        await tx.productVariant.deleteMany({ where: { id: { in: removed }, tenantId } });
      }
      await audit({ actor, tenantId, action: "product.updated", entityType: "Product", entityId: productId, summary: p.name }, tx);
      return { id: productId };
    });
  } catch (e) {
    mapUniqueError(e);
  }
}

export async function setProductsStatus(tenantId: string, ids: string[], status: ProductStatus, actor: Actor) {
  if (status !== "ARCHIVED") {
    const archived = await db.product.count({ where: { tenantId, id: { in: ids }, status: "ARCHIVED", deletedAt: null } });
    if (archived) await requireCapacity(tenantId, "products.max", archived);
  }
  const res = await db.product.updateMany({ where: { tenantId, id: { in: ids }, deletedAt: null }, data: { status } });
  await audit({ actor, tenantId, action: "product.bulk_status", entityType: "Product", summary: `${res.count} products → ${status}`, metadata: { ids } });
  return res.count;
}

export async function setProductsFeatured(tenantId: string, ids: string[], isFeatured: boolean, actor: Actor) {
  const res = await db.product.updateMany({ where: { tenantId, id: { in: ids }, deletedAt: null }, data: { isFeatured } });
  await audit({ actor, tenantId, action: "product.bulk_featured", entityType: "Product", summary: `${res.count} products featured=${isFeatured}` });
  return res.count;
}

/** Bulk price adjustment by percentage (bps, may be negative). */
export async function adjustPrices(tenantId: string, ids: string[], bps: number, actor: Actor) {
  if (bps < -9000 || bps > 50000) throw Errors.validation("Adjustment out of range");
  const n = await db.$executeRaw`
    UPDATE "ProductVariant" SET "priceMinor" = GREATEST(0, ROUND("priceMinor" * (10000 + ${bps})::numeric / 10000)), "updatedAt" = now()
    WHERE "tenantId" = ${tenantId}::uuid AND "productId" = ANY(${ids}::uuid[])`;
  await audit({ actor, tenantId, action: "product.bulk_price", entityType: "Product", summary: `Adjusted ${n} variant prices by ${bps / 100}%` });
  return n;
}

/** Soft delete; order history keeps its snapshots. */
export async function deleteProducts(tenantId: string, ids: string[], actor: Actor) {
  const res = await db.product.updateMany({ where: { tenantId, id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
  await audit({ actor, tenantId, action: "product.deleted", entityType: "Product", summary: `${res.count} products deleted`, metadata: { ids } });
  return res.count;
}

export const importRow = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().max(64).optional().default(""),
  price: z.string().trim().min(1),
  compare_at_price: z.string().trim().optional().default(""),
  stock: z.string().trim().optional().default(""),
  category: z.string().trim().max(80).optional().default(""),
  status: z.string().trim().optional().default("draft"),
  description: z.string().trim().max(8000).optional().default(""),
  image_url: z.string().trim().optional().default(""),
});

const toMinorStrict = (s: string) => {
  const n = Number(s.replace(/[,\s₦]/g, ""));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
};

/**
 * CSV import (one row = one single-variant product). Each row goes through
 * createProduct, so validation, entitlements and auditing all apply. Unknown
 * categories are created. Returns per-row results; nothing is silently dropped.
 */
export async function importProducts(tenantId: string, rows: Record<string, string>[], actor: Actor) {
  if (rows.length === 0) throw Errors.validation("The file has no rows");
  if (rows.length > 500) throw Errors.validation("Import at most 500 rows at a time");
  const results: { row: number; ok: boolean; message: string }[] = [];
  const categoryIds = new Map<string, string>();
  for (const c of await db.category.findMany({ where: { tenantId }, select: { id: true, name: true } })) categoryIds.set(c.name.toLowerCase(), c.id);

  for (const [i, raw] of rows.entries()) {
    const rowNo = i + 2; // header is row 1
    const parsed = importRow.safeParse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.trim().toLowerCase().replace(/\s+/g, "_"), v ?? ""])));
    if (!parsed.success) {
      results.push({ row: rowNo, ok: false, message: parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ") });
      continue;
    }
    const r = parsed.data;
    const price = toMinorStrict(r.price);
    const compareAt = r.compare_at_price ? toMinorStrict(r.compare_at_price) : null;
    const stock = r.stock ? Number(r.stock) : 0;
    if (price == null) {
      results.push({ row: rowNo, ok: false, message: "price: not a number" });
      continue;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      results.push({ row: rowNo, ok: false, message: "stock: must be a whole number" });
      continue;
    }
    try {
      let categoryId: string | null = null;
      if (r.category) {
        categoryId = categoryIds.get(r.category.toLowerCase()) ?? null;
        if (!categoryId) {
          const created = await db.category.create({ data: { tenantId, name: r.category, slug: (await uniqueCategorySlug(tenantId, r.category)) } });
          categoryId = created.id;
          categoryIds.set(r.category.toLowerCase(), created.id);
        }
      }
      const status = r.status.toLowerCase() === "active" ? "ACTIVE" : r.status.toLowerCase() === "archived" ? "ARCHIVED" : "DRAFT";
      await createProduct(
        tenantId,
        {
          name: r.name,
          status,
          description: r.description,
          categoryId,
          images: /^https:\/\//.test(r.image_url) ? [{ url: r.image_url }] : [],
          variants: [{ title: "Default", sku: r.sku, priceMinor: price, compareAtMinor: compareAt, initialStock: stock }],
        },
        actor,
      );
      results.push({ row: rowNo, ok: true, message: r.name });
    } catch (e) {
      results.push({ row: rowNo, ok: false, message: e instanceof Error ? e.message : "Failed" });
      if ((e as { code?: string }).code === "ENTITLEMENT_REQUIRED") break; // plan limit reached: stop early
    }
  }
  await audit({ actor, tenantId, action: "product.imported", entityType: "Product", summary: `${results.filter((r) => r.ok).length}/${rows.length} rows imported` });
  return results;
}

async function uniqueCategorySlug(tenantId: string, name: string) {
  const root = slugify(name) || "category";
  let slug = root;
  for (let i = 2; await db.category.findFirst({ where: { tenantId, slug }, select: { id: true } }); i++) slug = `${root}-${i}`;
  return slug;
}

export async function productsCsv(tenantId: string) {
  const products = await db.product.findMany({
    where: { tenantId, deletedAt: null },
    orderBy: { name: "asc" },
    include: { category: { select: { name: true } }, images: { take: 1, orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" }, include: { inventory: true } } },
  });
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const header = ["name", "variant", "sku", "price", "compare_at_price", "stock", "category", "status", "description", "image_url"];
  const lines: string[] = [];
  for (const p of products)
    for (const v of p.variants)
      lines.push(
        [p.name, v.title, v.sku, v.priceMinor / 100, v.compareAtMinor ? v.compareAtMinor / 100 : "", v.trackInventory ? v.inventory.reduce((s, l) => s + l.onHand, 0) : "", p.category?.name, p.status.toLowerCase(), p.description, p.images[0]?.url]
          .map(esc)
          .join(","),
      );
  return [header.join(","), ...lines].join("\n");
}

export async function getProductForEdit(tenantId: string, productId: string) {
  return db.product.findFirst({
    where: { id: productId, tenantId, deletedAt: null },
    include: {
      variants: { orderBy: { sortOrder: "asc" }, include: { inventory: true } },
      images: { orderBy: { sortOrder: "asc" } },
      collections: true,
    },
  });
}

export async function listProducts(
  tenantId: string,
  q: { search?: string; status?: string; categoryId?: string; stock?: string; page?: number; pageSize?: number; sort?: string },
) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, q.pageSize ?? 20);
  const where: Prisma.ProductWhereInput = {
    tenantId,
    deletedAt: null,
    ...(q.status && q.status !== "all" ? { status: q.status as ProductStatus } : {}),
    ...(q.categoryId && q.categoryId !== "all" ? { categoryId: q.categoryId } : {}),
    ...(q.search
      ? { OR: [{ name: { contains: q.search, mode: "insensitive" } }, { variants: { some: { sku: { contains: q.search, mode: "insensitive" } } } }, { tags: { has: q.search.toLowerCase() } }] }
      : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    q.sort === "name" ? { name: "asc" } : q.sort === "oldest" ? { createdAt: "asc" } : { updatedAt: "desc" };
  const [rows, total] = await Promise.all([
    db.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { orderBy: { sortOrder: "asc" }, select: { id: true, priceMinor: true, compareAtMinor: true, sku: true, trackInventory: true, lowStockThreshold: true, inventory: { select: { onHand: true, reserved: true } } } },
      },
    }),
    db.product.count({ where }),
  ]);
  const mapped = rows.map((p) => {
    const stock = p.variants.reduce((s, v) => s + v.inventory.reduce((a, l) => a + l.onHand - l.reserved, 0), 0);
    const tracked = p.variants.some((v) => v.trackInventory);
    const low = tracked && p.variants.some((v) => v.trackInventory && v.inventory.reduce((a, l) => a + l.onHand - l.reserved, 0) <= v.lowStockThreshold);
    const prices = p.variants.map((v) => v.priceMinor);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      type: p.type,
      isFeatured: p.isFeatured,
      category: p.category?.name ?? null,
      image: p.images[0]?.url ?? null,
      variantCount: p.variants.length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      sku: p.variants[0]?.sku ?? null,
      stock,
      tracked,
      lowStock: low,
      updatedAt: p.updatedAt,
    };
  });
  const filtered = q.stock === "low" ? mapped.filter((m) => m.lowStock && m.stock > 0) : q.stock === "out" ? mapped.filter((m) => m.tracked && m.stock <= 0) : mapped;
  return { rows: filtered, total, page, pageSize };
}
