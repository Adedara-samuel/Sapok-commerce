import "server-only";
import type { InventoryMovementType } from "@prisma/client";
import { db, type Tx } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";

/**
 * Inventory is changed ONLY through this module, so every change has a movement
 * record. Reservation uses a conditional UPDATE (available >= qty) inside the
 * checkout transaction, which makes overselling impossible under concurrency.
 */

export async function defaultLocationId(tx: Tx, tenantId: string) {
  const loc = await tx.inventoryLocation.findFirst({ where: { tenantId, isDefault: true }, select: { id: true } });
  if (loc) return loc.id;
  const created = await tx.inventoryLocation.create({ data: { tenantId, name: "Main location", isDefault: true } });
  return created.id;
}

/** Apply a signed on-hand delta and log it. */
export async function recordMovement(
  tx: Tx,
  m: { tenantId: string; variantId: string; locationId: string; type: InventoryMovementType; quantity: number; reason?: string | null; orderId?: string | null; actorId?: string | null },
) {
  const level = await tx.inventoryLevel.upsert({
    where: { variantId_locationId: { variantId: m.variantId, locationId: m.locationId } },
    create: { tenantId: m.tenantId, variantId: m.variantId, locationId: m.locationId, onHand: Math.max(0, m.quantity) },
    update: { onHand: { increment: m.quantity } },
  });
  if (level.onHand < 0) throw Errors.validation("Stock cannot go below zero");
  await tx.inventoryMovement.create({
    data: { tenantId: m.tenantId, variantId: m.variantId, locationId: m.locationId, type: m.type, quantity: m.quantity, onHandAfter: level.onHand, reason: m.reason ?? null, orderId: m.orderId ?? null, actorId: m.actorId ?? null },
  });
  return level;
}

export async function adjustStock(
  tenantId: string,
  input: { variantId: string; mode: "set" | "delta"; quantity: number; type?: "ADJUSTMENT" | "RESTOCK" | "DAMAGE"; reason: string },
  actor: Actor,
) {
  if (!input.reason.trim()) throw Errors.validation("Give a reason for the adjustment");
  if (!Number.isInteger(input.quantity) || Math.abs(input.quantity) > 1_000_000) throw Errors.validation("Enter a whole number");
  return db.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({ where: { id: input.variantId, tenantId }, include: { product: { select: { name: true } } } });
    if (!variant) throw Errors.notFound("Variant");
    const locationId = await defaultLocationId(tx, tenantId);
    const level = await tx.inventoryLevel.findUnique({ where: { variantId_locationId: { variantId: variant.id, locationId } } });
    const current = level?.onHand ?? 0;
    const delta = input.mode === "set" ? input.quantity - current : input.quantity;
    if (current + delta < 0) throw Errors.validation("Stock cannot go below zero");
    if (current + delta < (level?.reserved ?? 0)) throw Errors.validation(`${level?.reserved} units are reserved by unpaid orders; stock cannot go below that`);
    if (delta === 0) return level;
    const updated = await recordMovement(tx, {
      tenantId,
      variantId: variant.id,
      locationId,
      type: input.type ?? (delta > 0 ? "RESTOCK" : "ADJUSTMENT"),
      quantity: delta,
      reason: input.reason,
      actorId: actor.id ?? null,
    });
    await audit({ actor, tenantId, action: "inventory.adjusted", entityType: "ProductVariant", entityId: variant.id, summary: `${variant.product.name} ${variant.title}: ${current} → ${current + delta} (${input.reason})` }, tx);
    return updated;
  });
}

/** Reserve stock for an unpaid order. Throws if insufficient (unless the variant allows backorders). */
export async function reserveStock(tx: Tx, tenantId: string, lines: { variantId: string; quantity: number; name: string }[], orderId: string) {
  const locationId = await defaultLocationId(tx, tenantId);
  for (const line of lines) {
    const variant = await tx.productVariant.findFirst({ where: { id: line.variantId, tenantId }, select: { trackInventory: true, allowBackorder: true } });
    if (!variant) throw Errors.validation(`${line.name} is no longer available`);
    if (!variant.trackInventory) continue;
    const updated = variant.allowBackorder
      ? await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = "reserved" + ${line.quantity}, "updatedAt" = now()
           WHERE "variantId" = ${line.variantId}::uuid AND "locationId" = ${locationId}::uuid`
      : await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = "reserved" + ${line.quantity}, "updatedAt" = now()
           WHERE "variantId" = ${line.variantId}::uuid AND "locationId" = ${locationId}::uuid AND ("onHand" - "reserved") >= ${line.quantity}`;
    if (updated !== 1) throw Errors.conflict(`Sorry — ${line.name} doesn't have enough stock for that quantity`);
    const lvl = await tx.inventoryLevel.findUniqueOrThrow({ where: { variantId_locationId: { variantId: line.variantId, locationId } } });
    await tx.inventoryMovement.create({ data: { tenantId, variantId: line.variantId, locationId, type: "RESERVATION", quantity: line.quantity, onHandAfter: lvl.onHand, orderId, reason: "Held for checkout" } });
  }
}

/** Payment confirmed: convert reservations into a sale (onHand and reserved both decrease). */
export async function commitReservedStock(tx: Tx, tenantId: string, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId, tenantId } });
  const locationId = await defaultLocationId(tx, tenantId);
  for (const it of items) {
    const v = await tx.productVariant.findFirst({ where: { id: it.variantId, tenantId }, select: { trackInventory: true } });
    if (!v?.trackInventory) continue;
    await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = GREATEST(0, "reserved" - ${it.quantity}), "onHand" = "onHand" - ${it.quantity}, "updatedAt" = now()
      WHERE "variantId" = ${it.variantId}::uuid AND "locationId" = ${locationId}::uuid`;
    const lvl = await tx.inventoryLevel.findUnique({ where: { variantId_locationId: { variantId: it.variantId, locationId } } });
    await tx.inventoryMovement.create({ data: { tenantId, variantId: it.variantId, locationId, type: "SALE", quantity: -it.quantity, onHandAfter: lvl?.onHand ?? 0, orderId, reason: "Order paid" } });
  }
}

/** Unpaid order cancelled/expired: release held stock. */
export async function releaseReservedStock(tx: Tx, tenantId: string, orderId: string) {
  const items = await tx.orderItem.findMany({ where: { orderId, tenantId } });
  const locationId = await defaultLocationId(tx, tenantId);
  for (const it of items) {
    const v = await tx.productVariant.findFirst({ where: { id: it.variantId, tenantId }, select: { trackInventory: true } });
    if (!v?.trackInventory) continue;
    await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = GREATEST(0, "reserved" - ${it.quantity}), "updatedAt" = now()
      WHERE "variantId" = ${it.variantId}::uuid AND "locationId" = ${locationId}::uuid`;
    const lvl = await tx.inventoryLevel.findUnique({ where: { variantId_locationId: { variantId: it.variantId, locationId } } });
    await tx.inventoryMovement.create({ data: { tenantId, variantId: it.variantId, locationId, type: "RELEASE", quantity: it.quantity, onHandAfter: lvl?.onHand ?? 0, orderId, reason: "Order not completed" } });
  }
}

/** Paid order cancelled or returned: put sold units back on hand. */
export async function restockOrder(tx: Tx, tenantId: string, orderId: string, reason: string, actorId?: string | null) {
  const items = await tx.orderItem.findMany({ where: { orderId, tenantId } });
  const locationId = await defaultLocationId(tx, tenantId);
  for (const it of items) {
    const v = await tx.productVariant.findFirst({ where: { id: it.variantId, tenantId }, select: { trackInventory: true } });
    if (!v?.trackInventory) continue;
    await recordMovement(tx, { tenantId, variantId: it.variantId, locationId, type: "RETURN", quantity: it.quantity, reason, orderId, actorId });
  }
}

export async function inventoryOverview(tenantId: string, q: { search?: string; filter?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, q.pageSize ?? 25);
  const variants = await db.productVariant.findMany({
    where: {
      tenantId,
      trackInventory: true,
      product: { deletedAt: null, ...(q.search ? { name: { contains: q.search, mode: "insensitive" } } : {}) },
    },
    include: { product: { select: { id: true, name: true, status: true, images: { take: 1, orderBy: { sortOrder: "asc" } } } }, inventory: true },
    orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }],
  });
  const rows = variants.map((v) => {
    const onHand = v.inventory.reduce((s, l) => s + l.onHand, 0);
    const reserved = v.inventory.reduce((s, l) => s + l.reserved, 0);
    const available = onHand - reserved;
    return {
      variantId: v.id,
      productId: v.product.id,
      productName: v.product.name,
      productStatus: v.product.status,
      image: v.product.images[0]?.url ?? null,
      title: v.title,
      sku: v.sku,
      onHand,
      reserved,
      available,
      threshold: v.lowStockThreshold,
      state: available <= 0 ? ("out" as const) : available <= v.lowStockThreshold ? ("low" as const) : ("ok" as const),
    };
  });
  const filtered = q.filter === "low" ? rows.filter((r) => r.state === "low") : q.filter === "out" ? rows.filter((r) => r.state === "out") : rows;
  return {
    rows: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length,
    page,
    pageSize,
    counts: { all: rows.length, low: rows.filter((r) => r.state === "low").length, out: rows.filter((r) => r.state === "out").length },
  };
}

export async function stockMovements(tenantId: string, variantId?: string, take = 50) {
  return db.inventoryMovement.findMany({
    where: { tenantId, ...(variantId ? { variantId } : {}) },
    orderBy: { createdAt: "desc" },
    take,
    include: { variant: { select: { title: true, product: { select: { name: true } } } } },
  });
}
