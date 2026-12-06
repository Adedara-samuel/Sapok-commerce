import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { slugify } from "@/lib/slug";

const optionalUrl = z.string().trim().url().max(500).optional().or(z.literal(""));

export const categoryInput = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(80).optional().or(z.literal("")),
  parentId: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  imageUrl: optionalUrl,
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true),
});

export const brandInput = z.object({ name: z.string().trim().min(1).max(80), logoUrl: optionalUrl });

export const collectionInput = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  imageUrl: optionalUrl,
  isActive: z.boolean().default(true),
});

function dup(e: unknown, what: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw Errors.conflict(`A ${what} with this name already exists`);
  throw e;
}

async function assertNoCycle(tenantId: string, id: string, parentId: string | null | undefined) {
  let cursor = parentId ?? null;
  for (let depth = 0; cursor && depth < 20; depth++) {
    if (cursor === id) throw Errors.validation("A category cannot be placed inside itself");
    const p: { parentId: string | null } | null = await db.category.findFirst({ where: { id: cursor, tenantId }, select: { parentId: true } });
    if (!p) throw Errors.validation("Invalid parent category");
    cursor = p.parentId;
  }
}

export async function saveCategory(tenantId: string, id: string | null, raw: z.input<typeof categoryInput>, actor: Actor) {
  const c = categoryInput.parse(raw);
  if (c.parentId && !(await db.category.findFirst({ where: { id: c.parentId, tenantId } }))) throw Errors.validation("Invalid parent category");
  const data = {
    name: c.name,
    slug: slugify(c.slug || c.name),
    parentId: c.parentId ?? null,
    description: c.description || null,
    imageUrl: c.imageUrl || null,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
  };
  try {
    if (id) {
      const existing = await db.category.findFirst({ where: { id, tenantId } });
      if (!existing) throw Errors.notFound("Category");
      await assertNoCycle(tenantId, id, c.parentId);
      const r = await db.category.update({ where: { id }, data });
      await audit({ actor, tenantId, action: "category.updated", entityType: "Category", entityId: id, summary: c.name });
      return r;
    }
    const r = await db.category.create({ data: { ...data, tenantId } });
    await audit({ actor, tenantId, action: "category.created", entityType: "Category", entityId: r.id, summary: c.name });
    return r;
  } catch (e) {
    dup(e, "category");
  }
}

export async function deleteCategory(tenantId: string, id: string, actor: Actor) {
  const c = await db.category.findFirst({ where: { id, tenantId } });
  if (!c) throw Errors.notFound("Category");
  await db.$transaction([
    db.category.updateMany({ where: { tenantId, parentId: id }, data: { parentId: c.parentId } }),
    db.category.delete({ where: { id } }),
  ]);
  await audit({ actor, tenantId, action: "category.deleted", entityType: "Category", entityId: id, summary: c.name });
}

export async function listCategories(tenantId: string) {
  return db.category.findMany({
    where: { tenantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: { where: { deletedAt: null } } } } },
  });
}

export async function saveBrand(tenantId: string, id: string | null, raw: z.input<typeof brandInput>, actor: Actor) {
  const b = brandInput.parse(raw);
  const data = { name: b.name, slug: slugify(b.name), logoUrl: b.logoUrl || null };
  try {
    if (id) {
      if (!(await db.brand.findFirst({ where: { id, tenantId } }))) throw Errors.notFound("Brand");
      return await db.brand.update({ where: { id }, data });
    }
    const r = await db.brand.create({ data: { ...data, tenantId } });
    await audit({ actor, tenantId, action: "brand.created", entityType: "Brand", entityId: r.id, summary: b.name });
    return r;
  } catch (e) {
    dup(e, "brand");
  }
}

export async function deleteBrand(tenantId: string, id: string, actor: Actor) {
  const r = await db.brand.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw Errors.notFound("Brand");
  await audit({ actor, tenantId, action: "brand.deleted", entityType: "Brand", entityId: id });
}

export async function listBrands(tenantId: string) {
  return db.brand.findMany({ where: { tenantId }, orderBy: { name: "asc" }, include: { _count: { select: { products: { where: { deletedAt: null } } } } } });
}

export async function saveCollection(tenantId: string, id: string | null, raw: z.input<typeof collectionInput>, actor: Actor) {
  const c = collectionInput.parse(raw);
  const data = { name: c.name, slug: slugify(c.name), description: c.description || null, imageUrl: c.imageUrl || null, isActive: c.isActive };
  try {
    if (id) {
      if (!(await db.collection.findFirst({ where: { id, tenantId } }))) throw Errors.notFound("Collection");
      return await db.collection.update({ where: { id }, data });
    }
    const r = await db.collection.create({ data: { ...data, tenantId } });
    await audit({ actor, tenantId, action: "collection.created", entityType: "Collection", entityId: r.id, summary: c.name });
    return r;
  } catch (e) {
    dup(e, "collection");
  }
}

export async function deleteCollection(tenantId: string, id: string, actor: Actor) {
  const r = await db.collection.deleteMany({ where: { id, tenantId } });
  if (!r.count) throw Errors.notFound("Collection");
  await audit({ actor, tenantId, action: "collection.deleted", entityType: "Collection", entityId: id });
}

export async function listCollections(tenantId: string) {
  return db.collection.findMany({ where: { tenantId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } });
}
