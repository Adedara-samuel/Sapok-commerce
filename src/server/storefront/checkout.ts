import "server-only";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { randomToken } from "../crypto";
import { nextSequence } from "../sequence";
import { storeGateway } from "../payments/gateways";
import type { PaymentGateway, VerifiedTransaction } from "../payments/types";
import { reserveStock, commitReservedStock, releaseReservedStock } from "../inventory/service";
import { notify, notifyInApp } from "../notifications/service";
import { getCart, loadCartLines, toPricingCoupon } from "./cart";
import { matchDeliveryZone, priceCart } from "@/lib/pricing";
import { queueWhatsapp, sendOrderWhatsapp, whatsappOptInAvailable } from "../notifications/whatsapp";
import { toWhatsappNumber } from "@/lib/phone";
import { formatMoney } from "@/lib/money";
import type { DeliveryOption } from "@/lib/storefront/types";

export const RESERVATION_MINUTES = 30;

export const addressInput = z.object({
  label: z.string().trim().max(40).optional().or(z.literal("")),
  recipient: z.string().trim().min(2, "Enter the recipient's name").max(120),
  phone: z.string().trim().min(7, "Enter a valid phone number").max(20).regex(/^[+\d\s()-]+$/, "Enter a valid phone number"),
  line1: z.string().trim().min(3, "Enter the street address").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  area: z.string().trim().max(80).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Enter the city").max(80),
  state: z.string().trim().min(2, "Choose a state").max(40),
  landmark: z.string().trim().max(120).optional().or(z.literal("")),
  instructions: z.string().trim().max(300).optional().or(z.literal("")),
  isDefault: z.boolean().default(false),
});

export const checkoutInput = z.object({
  addressId: z.string().uuid().nullable().optional(),
  deliveryMethodId: z.string().uuid(),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  /** Shopper ticked "Send me order updates on WhatsApp" (sent to the delivery phone). */
  whatsappOptIn: z.boolean().optional(),
});

export async function deliveryOptions(tenantId: string, dest: { state: string; city?: string | null } | null, afterDiscountMinor: number): Promise<DeliveryOption[]> {
  const [methods, zones] = await Promise.all([
    db.deliveryMethod.findMany({ where: { tenantId, isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.deliveryZone.findMany({ where: { tenantId, isActive: true } }),
  ]);
  const zone = dest ? matchDeliveryZone(zones, dest) : null;
  return methods.map((m) => {
    if (m.type === "PICKUP") {
      return { id: m.id, name: m.name, type: "PICKUP", description: m.description, feeMinor: m.surchargeMinor, etaLabel: "Ready when confirmed", pickupAddress: m.pickupAddress, available: true };
    }
    if (!dest) return { id: m.id, name: m.name, type: "DELIVERY", description: m.description, feeMinor: null, etaLabel: null, pickupAddress: null, available: false, reason: "Add an address to see delivery fees" };
    if (!zone) return { id: m.id, name: m.name, type: "DELIVERY", description: m.description, feeMinor: null, etaLabel: null, pickupAddress: null, available: false, reason: `We don't deliver to ${dest.city ? `${dest.city}, ` : ""}${dest.state} yet` };
    const free = zone.freeOverMinor != null && afterDiscountMinor >= zone.freeOverMinor;
    return {
      id: m.id,
      name: m.name,
      type: "DELIVERY",
      description: m.description,
      feeMinor: (free ? 0 : zone.feeMinor) + m.surchargeMinor,
      etaLabel: zone.etaMinDays === zone.etaMaxDays ? `${zone.etaMinDays} day${zone.etaMinDays === 1 ? "" : "s"}` : `${zone.etaMinDays}–${zone.etaMaxDays} days`,
      pickupAddress: null,
      available: true,
    };
  });
}

/** Full server-side quote. Every number comes from the database. */
export async function buildQuote(tenantId: string, customerId: string, input: { addressId?: string | null; deliveryMethodId?: string | null }) {
  const [store, cart] = await Promise.all([db.store.findUnique({ where: { tenantId } }), getCart(tenantId)]);
  if (!store) throw Errors.notFound("Store");
  if (!cart || cart.items.length === 0) throw Errors.validation("Your cart is empty");
  const lines = await loadCartLines(tenantId, cart.items);
  const issues = lines.filter((l) => l.issue);
  const address = input.addressId ? await db.customerAddress.findFirst({ where: { id: input.addressId, customerId } }) : null;
  if (input.addressId && !address) throw Errors.validation("Choose a valid address");
  const coupon = cart.couponCode ? await db.coupon.findUnique({ where: { tenantId_code: { tenantId, code: cart.couponCode } } }) : null;
  const uses = coupon ? await db.couponRedemption.count({ where: { couponId: coupon.id, customerId } }) : 0;

  const base = priceCart({
    lines: lines.map((l) => ({ variantId: l.variantId, productId: l.productId, categoryId: l.categoryId, unitPriceMinor: l.unitPriceMinor, quantity: l.quantity })),
    coupon: coupon ? toPricingCoupon(coupon) : null,
    couponCustomerUses: uses,
    customerId,
    taxRateBps: store.taxRateBps,
    taxInclusive: store.taxInclusive,
  });
  const options = await deliveryOptions(tenantId, address ? { state: address.state, city: address.city } : null, base.subtotalMinor - base.discountMinor);
  const method = input.deliveryMethodId ? await db.deliveryMethod.findFirst({ where: { id: input.deliveryMethodId, tenantId, isActive: true } }) : null;
  if (input.deliveryMethodId && !method) throw Errors.validation("Choose a delivery option");

  let delivery: Parameters<typeof priceCart>[0]["delivery"] = null;
  let zoneId: string | null = null;
  if (method?.type === "PICKUP") delivery = { type: "PICKUP", surchargeMinor: method.surchargeMinor };
  if (method?.type === "DELIVERY") {
    if (!address) throw Errors.validation("Add a delivery address");
    const zones = await db.deliveryZone.findMany({ where: { tenantId, isActive: true } });
    const zone = matchDeliveryZone(zones, { state: address.state, city: address.city });
    if (!zone) throw Errors.validation(`Delivery isn't available to ${address.city}, ${address.state}. Choose pickup or another address.`);
    zoneId = zone.id;
    delivery = { type: "DELIVERY", feeMinor: zone.feeMinor, freeOverMinor: zone.freeOverMinor, surchargeMinor: method.surchargeMinor };
  }

  const pricing = priceCart({
    lines: lines.map((l) => ({ variantId: l.variantId, productId: l.productId, categoryId: l.categoryId, unitPriceMinor: l.unitPriceMinor, quantity: l.quantity })),
    coupon: coupon ? toPricingCoupon(coupon) : null,
    couponCustomerUses: uses,
    customerId,
    delivery,
    taxRateBps: store.taxRateBps,
    taxInclusive: store.taxInclusive,
  });

  return { store, cart, lines, issues, address, coupon, method, zoneId, options, pricing };
}

/**
 * Place an order: re-validate everything, reserve stock, create the order and
 * a pending payment, then hand off to the vendor's payment gateway.
 */
export async function placeOrder(
  tenantId: string,
  customer: { id: string; name: string; email: string },
  raw: z.input<typeof checkoutInput>,
  opts: { callbackUrl: (reference: string) => string; gateway?: PaymentGateway },
) {
  const input = checkoutInput.parse(raw);
  const gateway = opts.gateway ?? (await storeGateway(tenantId));
  // Release this store's lapsed holds first, so stock held by abandoned checkouts
  // is available even when the scheduled job runs rarely (e.g. daily on Vercel Hobby).
  try {
    await expireUnpaidOrders(new Date(), { tenantId, take: 10 });
  } catch {
    /* best effort: never block a checkout on housekeeping */
  }
  const q = await buildQuote(tenantId, customer.id, { addressId: input.addressId, deliveryMethodId: input.deliveryMethodId });
  if (q.issues.length) throw Errors.conflict(`Some items need attention: ${q.issues.map((i) => `${i.productName} (${i.issue})`).join(", ")}`);
  if (!q.method) throw Errors.validation("Choose a delivery option");
  if (q.coupon && q.pricing.couponError) throw Errors.validation(q.pricing.couponError);
  if (q.pricing.totalMinor <= 0) throw Errors.validation("Order total must be greater than zero");

  // WhatsApp updates: only with the shopper's explicit consent and a valid delivery phone.
  const whatsappPhone = input.whatsappOptIn && (await whatsappOptInAvailable(tenantId)) ? toWhatsappNumber(q.address?.phone) : null;

  const reference = `ORD-${Date.now().toString(36).toUpperCase()}-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
  const tenant = await db.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });

  const order = await db.$transaction(
    async (tx) => {
      const seq = await nextSequence(tx, `order:${tenantId}`);
      const prefix = tenant.slug.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() || "ORD";
      const orderNumber = `${prefix}-${1000 + seq}`;
      const created = await tx.order.create({
        data: {
          tenantId,
          orderNumber,
          customerId: customer.id,
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING",
          currency: q.store.currency,
          subtotalMinor: q.pricing.subtotalMinor,
          discountMinor: q.pricing.discountMinor,
          shippingMinor: q.pricing.shippingMinor,
          taxMinor: q.pricing.taxMinor,
          totalMinor: q.pricing.totalMinor,
          couponCode: q.pricing.couponApplied,
          fulfilment: q.method!.type,
          deliveryMethodId: q.method!.id,
          deliveryZoneId: q.zoneId,
          shippingAddress: q.address
            ? ({ recipient: q.address.recipient, phone: q.address.phone, line1: q.address.line1, line2: q.address.line2, area: q.address.area, city: q.address.city, state: q.address.state, landmark: q.address.landmark, instructions: q.address.instructions } as Prisma.InputJsonValue)
            : undefined,
          customerNote: input.note || null,
          whatsappOptIn: Boolean(whatsappPhone),
          whatsappPhone,
          trackingToken: randomToken(18),
          reservationExpiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000),
          items: {
            create: q.lines.map((l) => ({
              tenantId,
              productId: l.productId,
              variantId: l.variantId,
              productName: l.productName,
              variantTitle: l.variantTitle,
              sku: l.sku,
              imageUrl: l.image,
              unitPriceMinor: l.unitPriceMinor,
              quantity: l.quantity,
              discountMinor: q.pricing.lineDiscounts[l.variantId] ?? 0,
              lineTotalMinor: l.unitPriceMinor * l.quantity - (q.pricing.lineDiscounts[l.variantId] ?? 0),
            })),
          },
          history: { create: { tenantId, toStatus: "PENDING_PAYMENT", actorType: "customer", actorId: customer.id, actorName: customer.name, note: "Order placed" } },
        },
      });
      await reserveStock(tx, tenantId, q.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, name: l.productName })), created.id);
      await tx.payment.create({ data: { tenantId, orderId: created.id, provider: gateway.provider, reference, amountMinor: created.totalMinor, currency: created.currency, status: "PENDING" } });
      // Clear the cart: the order now holds the items (payment can be retried from the order page).
      await tx.cartItem.deleteMany({ where: { cartId: q.cart.id } });
      await tx.cart.update({ where: { id: q.cart.id }, data: { couponCode: null } });
      return created;
    },
    { isolationLevel: "ReadCommitted", timeout: 15_000 },
  );

  try {
    const init = await gateway.initialize({
      email: customer.email,
      amountMinor: order.totalMinor,
      currency: order.currency,
      reference,
      callbackUrl: opts.callbackUrl(reference),
      metadata: { scope: "store_order", tenantId, orderId: order.id, orderNumber: order.orderNumber },
    });
    return { orderNumber: order.orderNumber, reference, authorizationUrl: init.authorizationUrl };
  } catch (e) {
    await db.payment.update({ where: { reference }, data: { status: "FAILED", failureReason: (e as Error).message.slice(0, 300) } });
    throw e;
  }
}

/** Retry payment for an unpaid order whose stock reservation is still valid. */
export async function retryOrderPayment(tenantId: string, customer: { id: string; email: string }, orderNumber: string, opts: { callbackUrl: (reference: string) => string; gateway?: PaymentGateway }) {
  const order = await db.order.findFirst({ where: { tenantId, orderNumber, customerId: customer.id } });
  if (!order) throw Errors.notFound("Order");
  if (order.status !== "PENDING_PAYMENT") throw Errors.conflict("This order no longer needs payment");
  if (order.reservationExpiresAt && order.reservationExpiresAt < new Date()) throw Errors.conflict("This order expired. Please add the items to your cart again.");
  const gateway = opts.gateway ?? (await storeGateway(tenantId));
  // WhatsApp updates: only with the shopper's explicit consent and a valid delivery phone.
  const whatsappPhone = input.whatsappOptIn && (await whatsappOptInAvailable(tenantId)) ? toWhatsappNumber(q.address?.phone) : null;

  const reference = `ORD-${Date.now().toString(36).toUpperCase()}-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
  await db.payment.create({ data: { tenantId, orderId: order.id, provider: gateway.provider, reference, amountMinor: order.totalMinor, currency: order.currency, status: "PENDING" } });
  const init = await gateway.initialize({ email: customer.email, amountMinor: order.totalMinor, currency: order.currency, reference, callbackUrl: opts.callbackUrl(reference), metadata: { scope: "store_order", tenantId, orderId: order.id } });
  return { authorizationUrl: init.authorizationUrl, reference };
}

/** Idempotent order-payment confirmation (callback, webhook and reconciliation all call this). */
export async function confirmOrderPayment(tenantId: string, reference: string, gateway?: PaymentGateway) {
  const payment = await db.payment.findUnique({ where: { reference } });
  if (!payment || payment.tenantId !== tenantId) throw Errors.notFound("Payment");
  if (payment.status !== "PENDING") return { status: payment.status, orderId: payment.orderId, alreadyProcessed: true };
  const gw = gateway ?? (await storeGateway(tenantId));
  const verified = await gw.verify(reference);
  return applyVerifiedOrderPayment(tenantId, payment.id, verified);
}

export async function applyVerifiedOrderPayment(tenantId: string, paymentId: string, verified: VerifiedTransaction) {
  if (verified.status === "pending") return { status: "PENDING" as const, orderId: null, alreadyProcessed: false };
  const result = await db.$transaction(async (tx) => {
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (payment.tenantId !== tenantId) throw Errors.forbidden();
    if (payment.status !== "PENDING") return { status: payment.status, orderId: payment.orderId, alreadyProcessed: true, notify: false };
    const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } });
    const ok = verified.status === "success" && verified.amountMinor === payment.amountMinor && verified.currency === payment.currency;

    if (!ok) {
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: verified.status === "abandoned" ? "ABANDONED" : "FAILED", failureReason: verified.status === "success" ? "Amount/currency mismatch" : verified.gatewayResponse, providerPayload: verified.raw as Prisma.InputJsonValue },
      });
      if (claimed.count === 0) return { status: "PROCESSED", orderId: order.id, alreadyProcessed: true, notify: false };
      if (order.status === "PENDING_PAYMENT") await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "FAILED" } });
      return { status: "FAILED", orderId: order.id, alreadyProcessed: false, notify: false };
    }

    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "SUCCESS", paidAt: verified.paidAt ?? new Date(), channel: verified.channel, providerPayload: verified.raw as Prisma.InputJsonValue },
    });
    if (claimed.count === 0) return { status: "PROCESSED", orderId: order.id, alreadyProcessed: true, notify: false };

    if (order.status !== "PENDING_PAYMENT") {
      // Paid after the order was cancelled/expired: record it and flag for refund — never silently drop money.
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PAID", paidAt: new Date() } });
      await tx.orderStatusHistory.create({ data: { tenantId, orderId: order.id, fromStatus: order.status, toStatus: order.status, actorType: "payment", note: `Payment ${payment.reference} received after the order was ${order.status.toLowerCase()}. Refund required.` } });
      return { status: "SUCCESS", orderId: order.id, alreadyProcessed: false, notify: false };
    }

    await commitReservedStock(tx, tenantId, order.id);
    await tx.order.update({ where: { id: order.id }, data: { status: "CONFIRMED", paymentStatus: "PAID", paidAt: new Date(), reservationExpiresAt: null } });
    await tx.orderStatusHistory.create({ data: { tenantId, orderId: order.id, fromStatus: "PENDING_PAYMENT", toStatus: "CONFIRMED", actorType: "payment", note: `Payment ${payment.reference} verified (${verified.channel ?? "online"})` } });
    const invSeq = await nextSequence(tx, `invoice:${tenantId}`);
    await tx.invoice.create({ data: { tenantId, orderId: order.id, invoiceNumber: `INV-${String(invSeq).padStart(5, "0")}` } });
    if (order.couponCode) {
      const coupon = await tx.coupon.findUnique({ where: { tenantId_code: { tenantId, code: order.couponCode } } });
      if (coupon) {
        await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
        await tx.couponRedemption.create({ data: { tenantId, couponId: coupon.id, customerId: order.customerId, orderId: order.id, amountMinor: order.discountMinor } });
      }
    }
    await tx.customerStoreMembership.updateMany({ where: { tenantId, customerId: order.customerId }, data: { lastOrderAt: new Date() } });
    return { status: "SUCCESS", orderId: order.id, alreadyProcessed: false, notify: true };
  });

  if (result.notify && result.orderId) {
    const order = await db.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { customer: true, items: true, tenant: { include: { store: true } } } });
    const total = formatMoney(order.totalMinor, order.currency);
    const storeName = order.tenant.store?.name ?? order.tenant.businessName;
    await notify({ template: "order_confirmation", to: order.customer.email, tenantId, brand: storeName, vars: { name: order.customer.name, storeName, total, orderNumber: order.orderNumber } });
    await notify({ template: "new_order_vendor", to: order.tenant.store?.contactEmail ?? order.tenant.businessEmail, tenantId, vars: { orderNumber: order.orderNumber, customerName: order.customer.name, total, itemCount: order.items.reduce((s, i) => s + i.quantity, 0) } });
    await notifyInApp({ audience: `vendor:${tenantId}`, tenantId, title: `New order ${order.orderNumber}`, body: `${order.customer.name} · ${total}`, templateKey: "new_order" });
    await notifyInApp({ audience: `customer:${order.customerId}`, tenantId, title: `Order ${order.orderNumber} confirmed`, body: `Payment of ${total} received.`, templateKey: "order_confirmation" });
    await queueWhatsapp(() => sendOrderWhatsapp(order.id, "confirmed"));
  }
  return { status: result.status, orderId: result.orderId, alreadyProcessed: result.alreadyProcessed };
}

/** Job: cancel unpaid orders whose reservation window has passed and release their stock. */
export async function expireUnpaidOrders(now = new Date(), scope: { tenantId?: string; take?: number } = {}) {
  const due = await db.order.findMany({ where: { status: "PENDING_PAYMENT", reservationExpiresAt: { lt: now }, ...(scope.tenantId ? { tenantId: scope.tenantId } : {}) }, take: scope.take ?? 200 });
  for (const o of due) {
    // Re-verify any pending payment first: a customer who just paid must not be cancelled.
    const pending = await db.payment.findMany({ where: { orderId: o.id, status: "PENDING" } });
    for (const p of pending) {
      try {
        await confirmOrderPayment(o.tenantId, p.reference);
      } catch {
        /* gateway unavailable or not configured: fall through to expiry */
      }
    }
    await db.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({ where: { id: o.id, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED", cancelReason: "Payment not completed in time", paymentStatus: "UNPAID", reservationExpiresAt: null } });
      if (claimed.count === 0) return;
      await releaseReservedStock(tx, o.tenantId, o.id);
      await tx.payment.updateMany({ where: { orderId: o.id, status: "PENDING" }, data: { status: "ABANDONED", failureReason: "Reservation expired" } });
      await tx.orderStatusHistory.create({ data: { tenantId: o.tenantId, orderId: o.id, fromStatus: "PENDING_PAYMENT", toStatus: "CANCELLED", actorType: "system", note: `Payment not completed within ${RESERVATION_MINUTES} minutes; stock released` } });
    });
  }
  return { expired: due.length };
}
