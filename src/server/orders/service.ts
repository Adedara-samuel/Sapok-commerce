import "server-only";
import { z } from "zod";
import type { OrderStatus, Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { audit } from "../audit";
import type { VendorCtx } from "../auth/vendor";
import { releaseReservedStock, restockOrder } from "../inventory/service";
import { notify, notifyInApp } from "../notifications/service";
import { storeGateway } from "../payments/gateways";
import { canTransition, ORDER_STATUS_LABEL, REASON_REQUIRED, type OrderStatusKey } from "@/lib/order-status";
import { queueWhatsapp, sendOrderWhatsapp } from "../notifications/whatsapp";
import { formatMoney } from "@/lib/money";

export const transitionInput = z.object({
  orderId: z.string().uuid(),
  to: z.enum(["CONFIRMED", "PROCESSING", "PACKAGED", "READY_FOR_PICKUP", "DISPATCHED", "IN_TRANSIT", "DELIVERED", "CANCELLED", "REJECTED", "RETURNED"]),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  riderId: z.string().uuid().optional().nullable(),
  carrier: z.string().trim().max(80).optional().or(z.literal("")),
  trackingRef: z.string().trim().max(80).optional().or(z.literal("")),
  receivedBy: z.string().trim().max(120).optional().or(z.literal("")),
  proofOfDeliveryUrl: z.string().url().max(500).optional().or(z.literal("")),
  restock: z.boolean().default(true),
});

export async function listOrders(
  tenantId: string,
  q: { search?: string; status?: string; payment?: string; from?: string; to?: string; page?: number; pageSize?: number },
  opts: { maxPageSize?: number } = {},
) {
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(opts.maxPageSize ?? 100, q.pageSize ?? 20);
  const where: Prisma.OrderWhereInput = {
    tenantId,
    ...(q.status && q.status !== "all" ? (q.status === "open" ? { status: { in: ["CONFIRMED", "PROCESSING", "PACKAGED", "READY_FOR_PICKUP", "DISPATCHED", "IN_TRANSIT"] } } : { status: q.status as OrderStatus }) : {}),
    ...(q.payment && q.payment !== "all" ? { paymentStatus: q.payment as Prisma.EnumPaymentStatusFilter["equals"] } : {}),
    ...(q.from || q.to ? { placedAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59`) } : {}) } } : {}),
    ...(q.search
      ? { OR: [{ orderNumber: { contains: q.search, mode: "insensitive" } }, { customer: { name: { contains: q.search, mode: "insensitive" } } }, { customer: { email: { contains: q.search, mode: "insensitive" } } }] }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { customer: { select: { name: true, email: true } }, _count: { select: { items: true } } },
    }),
    db.order.count({ where }),
  ]);
  return { rows, total, page, pageSize };
}

export async function getOrderDetail(tenantId: string, orderId: string) {
  return db.order.findFirst({
    where: { id: orderId, tenantId },
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      history: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      shipment: { include: { rider: true, events: { orderBy: { createdAt: "asc" } } } },
      invoice: true,
    },
  });
}

export async function transitionOrder(ctx: VendorCtx, raw: z.input<typeof transitionInput>) {
  const input = transitionInput.parse(raw);
  const tenantId = ctx.tenant.id;
  const order = await db.order.findFirst({ where: { id: input.orderId, tenantId }, include: { customer: true, shipment: true } });
  if (!order) throw Errors.notFound("Order");
  const from = order.status as OrderStatusKey;
  const to = input.to as OrderStatusKey;
  if (!canTransition(from, to, order.fulfilment)) throw Errors.conflict(`An order that is ${ORDER_STATUS_LABEL[from].toLowerCase()} cannot be marked ${ORDER_STATUS_LABEL[to].toLowerCase()}`);
  if (REASON_REQUIRED.includes(to) && !input.note) throw Errors.validation("Please give a reason", { fields: { note: "Required" } });
  if (input.riderId && !(await db.deliveryRider.findFirst({ where: { id: input.riderId, tenantId } }))) throw Errors.validation("Invalid rider");

  await db.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: order.id, tenantId, status: order.status },
      data: {
        status: to,
        ...(to === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        ...(to === "REJECTED" ? { rejectionReason: input.note || null } : {}),
        ...(to === "CANCELLED" ? { cancelReason: input.note || null } : {}),
      },
    });
    if (claimed.count === 0) throw Errors.conflict("This order was updated by someone else. Refresh and try again.");

    await tx.orderStatusHistory.create({
      data: { tenantId, orderId: order.id, fromStatus: from, toStatus: to, note: input.note || null, actorType: "vendor_user", actorId: ctx.user.id, actorName: ctx.user.name },
    });

    // Stock effects
    if (from === "PENDING_PAYMENT" && to === "CANCELLED") await releaseReservedStock(tx, tenantId, order.id);
    if (order.paymentStatus === "PAID" && (to === "CANCELLED" || to === "REJECTED" || to === "RETURNED") && input.restock) {
      await restockOrder(tx, tenantId, order.id, `Order ${order.orderNumber} ${to.toLowerCase()}`, ctx.user.id);
    }

    // Shipment record
    if (["DISPATCHED", "IN_TRANSIT", "DELIVERED", "READY_FOR_PICKUP"].includes(to)) {
      const shipment = await tx.shipment.upsert({
        where: { orderId: order.id },
        create: {
          tenantId,
          orderId: order.id,
          riderId: input.riderId ?? null,
          carrier: input.carrier || (input.riderId ? "In-house rider" : null),
          trackingRef: input.trackingRef || null,
          notes: input.note || null,
          dispatchedAt: to === "DISPATCHED" ? new Date() : null,
          deliveredAt: to === "DELIVERED" ? new Date() : null,
          receivedBy: input.receivedBy || null,
          proofOfDeliveryUrl: input.proofOfDeliveryUrl || null,
        },
        update: {
          ...(input.riderId !== undefined && input.riderId !== null ? { riderId: input.riderId } : {}),
          ...(input.carrier ? { carrier: input.carrier } : {}),
          ...(input.trackingRef ? { trackingRef: input.trackingRef } : {}),
          ...(to === "DISPATCHED" ? { dispatchedAt: new Date() } : {}),
          ...(to === "DELIVERED" ? { deliveredAt: new Date(), receivedBy: input.receivedBy || null, proofOfDeliveryUrl: input.proofOfDeliveryUrl || null } : {}),
        },
      });
      await tx.shipmentEvent.create({ data: { shipmentId: shipment.id, status: to, note: input.note || null } });
    }

    await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: "order.status_changed", entityType: "Order", entityId: order.id, summary: `${order.orderNumber}: ${from} → ${to}` }, tx);
  });

  // Customer communication
  const store = await db.store.findUnique({ where: { tenantId } });
  const storeName = store?.name ?? ctx.tenant.businessName;
  if (to === "DISPATCHED") {
    const rider = input.riderId ? await db.deliveryRider.findUnique({ where: { id: input.riderId } }) : null;
    const riderInfo = rider ? `Your rider is ${rider.name} (${rider.phone}).` : input.trackingRef ? `Tracking reference: ${input.trackingRef}.` : "";
    await notify({ template: "order_dispatched", to: order.customer.email, tenantId, brand: storeName, vars: { name: order.customer.name, orderNumber: order.orderNumber, storeName, riderInfo } });
    await queueWhatsapp(() => sendOrderWhatsapp(order.id, "dispatched", { riderInfo }));
  } else if (to === "DELIVERED") {
    await notify({ template: "order_delivered", to: order.customer.email, tenantId, brand: storeName, vars: { name: order.customer.name, orderNumber: order.orderNumber, storeName } });
    await queueWhatsapp(() => sendOrderWhatsapp(order.id, "delivered"));
  } else if (["CANCELLED", "REJECTED", "READY_FOR_PICKUP", "PROCESSING"].includes(to)) {
    await notify({ template: "order_status", to: order.customer.email, tenantId, brand: storeName, vars: { name: order.customer.name, orderNumber: order.orderNumber, storeName, status: ORDER_STATUS_LABEL[to].toLowerCase(), note: input.note ?? "" } });
  }
  await notifyInApp({ audience: `customer:${order.customerId}`, tenantId, title: `Order ${order.orderNumber}: ${ORDER_STATUS_LABEL[to]}`, body: input.note || "", templateKey: "order_status" });
}

export const refundInput = z.object({
  orderId: z.string().uuid(),
  amountMinor: z.number().int().positive(),
  reason: z.string().trim().min(3, "Give a reason").max(300),
  restock: z.boolean().default(false),
  method: z.enum(["gateway", "manual"]).default("gateway"),
});

/** Refund through the vendor's gateway when possible, otherwise record a manual refund. */
export async function refundOrder(ctx: VendorCtx, raw: z.input<typeof refundInput>) {
  const input = refundInput.parse(raw);
  const tenantId = ctx.tenant.id;
  const order = await db.order.findFirst({ where: { id: input.orderId, tenantId }, include: { payments: { where: { status: "SUCCESS" }, orderBy: { createdAt: "desc" } }, refunds: true } });
  if (!order) throw Errors.notFound("Order");
  if (order.paymentStatus !== "PAID" && order.paymentStatus !== "PARTIALLY_REFUNDED") throw Errors.conflict("Only paid orders can be refunded");
  const refunded = order.refunds.filter((r) => r.status !== "FAILED").reduce((s, r) => s + r.amountMinor, 0);
  if (input.amountMinor > order.totalMinor - refunded) throw Errors.validation(`You can refund at most ${formatMoney(order.totalMinor - refunded, order.currency)}`);
  const payment = order.payments[0];

  let status: "PROCESSING" | "COMPLETED" | "MANUAL" | "FAILED" = "MANUAL";
  let providerRef: string | null = null;
  if (input.method === "gateway") {
    if (!payment) throw Errors.conflict("No online payment found for this order; record a manual refund instead");
    try {
      const gw = await storeGateway(tenantId);
      const r = await gw.refund({ reference: payment.reference, amountMinor: input.amountMinor });
      status = r.status === "processed" ? "COMPLETED" : r.status === "failed" ? "FAILED" : "PROCESSING";
      providerRef = r.providerRef;
    } catch (e) {
      throw Errors.payment(`Refund could not be started with the payment provider: ${(e as Error).message}`);
    }
  }

  await db.$transaction(async (tx) => {
    await tx.refund.create({ data: { tenantId, orderId: order.id, paymentId: payment?.id ?? null, amountMinor: input.amountMinor, reason: input.reason, status, providerRef, restock: input.restock, actorId: ctx.user.id } });
    if (status !== "FAILED") {
      const total = refunded + input.amountMinor;
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: total >= order.totalMinor ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
      if (input.restock) await restockOrder(tx, tenantId, order.id, `Refund on ${order.orderNumber}`, ctx.user.id);
      await tx.orderStatusHistory.create({
        data: { tenantId, orderId: order.id, fromStatus: order.status, toStatus: order.status, actorType: "vendor_user", actorId: ctx.user.id, actorName: ctx.user.name, note: `Refund ${formatMoney(input.amountMinor, order.currency)} (${status.toLowerCase()}): ${input.reason}` },
      });
    }
    await audit({ actor: { type: "vendor_user", id: ctx.user.id, tenantId }, action: "order.refund", entityType: "Order", entityId: order.id, summary: `${formatMoney(input.amountMinor, order.currency)} ${status}` }, tx);
  });
  if (status === "FAILED") throw Errors.payment("The payment provider declined the refund");
  return { status };
}

export async function ordersCsv(tenantId: string, q: Parameters<typeof listOrders>[1]) {
  const { rows: all } = await listOrders(tenantId, { ...q, page: 1, pageSize: 10_000 }, { maxPageSize: 10_000 });
  const header = ["Order", "Placed", "Customer", "Email", "Status", "Payment", "Items", "Subtotal", "Discount", "Shipping", "Tax", "Total", "Currency"];
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // CSV injection guard
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = all.map((o) =>
    [o.orderNumber, o.placedAt.toISOString(), o.customer.name, o.customer.email, o.status, o.paymentStatus, o._count.items, o.subtotalMinor / 100, o.discountMinor / 100, o.shippingMinor / 100, o.taxMinor / 100, o.totalMinor / 100, o.currency].map(esc).join(","),
  );
  return [header.join(","), ...lines].join("\n");
}
