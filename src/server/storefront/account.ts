import "server-only";
import type { z } from "zod";
import { db } from "../db";
import { Errors } from "../errors";
import { addressInput } from "./checkout";
import type { AddressData, OrderDetail, OrderSummary } from "@/lib/storefront/types";
import type { OrderStatusKey } from "@/lib/order-status";

/** Customer-facing account data. Every query is scoped by BOTH the customer and the store (tenant). */

export async function listAddresses(customerId: string): Promise<AddressData[]> {
  const rows = await db.customerAddress.findMany({ where: { customerId }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return rows.map((a) => ({ id: a.id, label: a.label, recipient: a.recipient, phone: a.phone, line1: a.line1, line2: a.line2, area: a.area, city: a.city, state: a.state, landmark: a.landmark, instructions: a.instructions, isDefault: a.isDefault }));
}

export async function saveAddress(customerId: string, id: string | null, raw: z.input<typeof addressInput>) {
  const a = addressInput.parse(raw);
  const count = await db.customerAddress.count({ where: { customerId } });
  if (!id && count >= 20) throw Errors.validation("You can save up to 20 addresses");
  const data = { label: a.label || null, recipient: a.recipient, phone: a.phone, line1: a.line1, line2: a.line2 || null, area: a.area || null, city: a.city, state: a.state, landmark: a.landmark || null, instructions: a.instructions || null, isDefault: a.isDefault || count === 0 };
  return db.$transaction(async (tx) => {
    if (data.isDefault) await tx.customerAddress.updateMany({ where: { customerId }, data: { isDefault: false } });
    if (id) {
      const r = await tx.customerAddress.updateMany({ where: { id, customerId }, data });
      if (!r.count) throw Errors.notFound("Address");
      return { id };
    }
    return tx.customerAddress.create({ data: { ...data, customerId } });
  });
}

export async function deleteAddress(customerId: string, id: string) {
  const r = await db.customerAddress.deleteMany({ where: { id, customerId } });
  if (!r.count) throw Errors.notFound("Address");
}

const summaryInclude = { items: { select: { quantity: true, imageUrl: true } } } as const;

export async function customerOrders(tenantId: string, customerId: string): Promise<OrderSummary[]> {
  const rows = await db.order.findMany({ where: { tenantId, customerId }, orderBy: { placedAt: "desc" }, take: 100, include: summaryInclude });
  return rows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status as OrderStatusKey,
    paymentStatus: o.paymentStatus,
    totalMinor: o.totalMinor,
    currency: o.currency,
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
    placedAt: o.placedAt.toISOString(),
    trackingToken: o.trackingToken,
    firstImage: o.items[0]?.imageUrl ?? null,
  }));
}

async function toDetail(orderId: string): Promise<OrderDetail | null> {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, customer: { select: { name: true } }, history: { orderBy: { createdAt: "asc" } }, shipment: { include: { rider: true } } },
  });
  if (!o) return null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status as OrderStatusKey,
    paymentStatus: o.paymentStatus,
    totalMinor: o.totalMinor,
    currency: o.currency,
    itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
    placedAt: o.placedAt.toISOString(),
    trackingToken: o.trackingToken,
    firstImage: o.items[0]?.imageUrl ?? null,
    items: o.items.map((i) => ({ name: i.productName, variantTitle: i.variantTitle, quantity: i.quantity, unitPriceMinor: i.unitPriceMinor, lineTotalMinor: i.lineTotalMinor, image: i.imageUrl })),
    subtotalMinor: o.subtotalMinor,
    discountMinor: o.discountMinor,
    shippingMinor: o.shippingMinor,
    taxMinor: o.taxMinor,
    fulfilment: o.fulfilment,
    shippingAddress: (o.shippingAddress as Partial<AddressData> | null) ?? null,
    // Customer-facing timeline: status changes only (internal staff names are not exposed).
    timeline: o.history.filter((h) => h.fromStatus !== h.toStatus).map((h) => ({ status: h.toStatus as OrderStatusKey, at: h.createdAt.toISOString(), note: h.actorType === "vendor_user" && ["CANCELLED", "REJECTED", "DISPATCHED", "DELIVERED"].includes(h.toStatus) ? h.note : null })),
    shipment: o.shipment
      ? {
          carrier: o.shipment.carrier,
          trackingRef: o.shipment.trackingRef,
          riderName: o.shipment.rider?.name ?? null,
          riderPhone: o.shipment.rider?.phone ?? null,
          notes: null,
          dispatchedAt: o.shipment.dispatchedAt?.toISOString() ?? null,
          deliveredAt: o.shipment.deliveredAt?.toISOString() ?? null,
        }
      : null,
    customerName: o.customer.name,
  };
}

export async function customerOrder(tenantId: string, customerId: string, orderNumber: string) {
  const o = await db.order.findFirst({ where: { tenantId, customerId, orderNumber }, select: { id: true } });
  return o ? toDetail(o.id) : null;
}

/** Public tracking by unguessable token (shared link). Scoped to the store being viewed. */
export async function orderByTrackingToken(tenantId: string, token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const o = await db.order.findFirst({ where: { tenantId, trackingToken: token }, select: { id: true } });
  if (!o) return null;
  const d = await toDetail(o.id);
  if (!d) return null;
  // Minimise personal data on the public link.
  return { ...d, shippingAddress: d.shippingAddress ? { city: d.shippingAddress.city, state: d.shippingAddress.state } : null, customerName: d.customerName.split(" ")[0] ?? "" };
}

export async function wishlistProductIds(tenantId: string, customerId: string) {
  const w = await db.wishlist.findUnique({ where: { tenantId_customerId: { tenantId, customerId } }, include: { items: true } });
  return w?.items.map((i) => i.productId) ?? [];
}

export async function toggleWishlist(tenantId: string, customerId: string, productId: string) {
  const product = await db.product.findFirst({ where: { id: productId, tenantId, status: "ACTIVE", deletedAt: null }, select: { id: true } });
  if (!product) throw Errors.notFound("Product");
  const w = await db.wishlist.upsert({ where: { tenantId_customerId: { tenantId, customerId } }, create: { tenantId, customerId }, update: {} });
  const existing = await db.wishlistItem.findUnique({ where: { wishlistId_productId: { wishlistId: w.id, productId } } });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return { saved: false };
  }
  await db.wishlistItem.create({ data: { wishlistId: w.id, productId } });
  return { saved: true };
}

export async function customerNotifications(customerId: string, tenantId: string) {
  return db.notification.findMany({ where: { audience: `customer:${customerId}`, tenantId, channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 30 });
}
