import "server-only";
import { priceCart, type PricingCoupon } from "@/lib/pricing";
import { canTransition, ORDER_STATUS_LABEL, type OrderStatusKey } from "@/lib/order-status";
import type { CartView, DeliveryOption } from "@/lib/storefront/types";
import { Errors } from "../errors";
import { DEMO_IDENTITIES } from "./fixtures";
import { available, logActivity, token, type DemoState } from "./state";

/**
 * Demo commerce rules, mirroring production behaviour on in-memory data.
 * Payments are SIMULATED: nothing is ever sent to Paystack or any provider.
 */

const DEMO_CUSTOMER_ID = "c-chioma";

/** The delivery methods shoppers can pick (the store owner manages them under Delivery). */
const activeMethods = (s: DemoState) => s.methods.filter((m) => m.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

/** Most specific active zone for an address: a city match, then a state match, then a nationwide zone. */
function zoneFor(s: DemoState, state: string, city: string) {
  const zones = s.zones.filter((z) => z.isActive);
  return (
    zones.find((z) => z.states.includes(state) && z.cities.some((c) => c.toLowerCase() === city.toLowerCase())) ??
    zones.find((z) => z.states.includes(state) && z.cities.length === 0) ??
    zones.find((z) => z.states.includes("*")) ??
    null
  );
}
const tax = (s: DemoState) => ({ taxRateBps: s.settings.taxRateBps, taxInclusive: s.settings.taxInclusive });

function findVariant(s: DemoState, variantId: string) {
  for (const p of s.products) {
    const v = p.variants.find((x) => x.id === variantId);
    if (v) return { p, v };
  }
  return null;
}

function couponFor(s: DemoState, code: string | null): PricingCoupon | null {
  const c = code ? s.coupons.find((x) => x.code === code) : null;
  if (!c) return null;
  return { code: c.code, type: c.type, scope: c.scope, value: c.value, minSubtotalMinor: c.minSubtotalMinor, maxDiscountMinor: c.maxDiscountMinor, startsAt: c.startsAt ? new Date(c.startsAt) : null, endsAt: c.endsAt ? new Date(c.endsAt) : null, usageLimit: c.usageLimit, usedCount: c.usedCount, perCustomerLimit: null, productIds: c.productIds, categoryIds: c.categoryIds, customerIds: [], isActive: c.isActive };
}

function lines(s: DemoState) {
  return s.cart.items
    .map((i) => {
      const f = findVariant(s, i.variantId);
      if (!f) return null;
      const avail = available(f.v);
      const issue = f.p.status !== "ACTIVE" ? "No longer available" : avail < i.quantity ? (avail === 0 ? "Out of stock" : `Only ${avail} available`) : null;
      return { ...i, p: f.p, v: f.v, avail, issue };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

export function demoCartView(s: DemoState): CartView {
  const ls = lines(s);
  const pricing = priceCart({
    lines: ls.filter((l) => !l.issue).map((l) => ({ variantId: l.v.id, productId: l.p.id, categoryId: l.p.categoryId, unitPriceMinor: l.v.priceMinor, quantity: l.quantity })),
    coupon: couponFor(s, s.cart.couponCode),
    customerId: s.shopperSignedIn ? DEMO_CUSTOMER_ID : null,
    ...tax(s),
  });
  return {
    items: ls.map((l) => ({ variantId: l.v.id, productId: l.p.id, slug: l.p.slug, productName: l.p.name, variantTitle: l.v.title === "Default" ? null : l.v.title, image: l.p.images[0] ?? null, unitPriceMinor: l.v.priceMinor, compareAtMinor: l.v.compareAtMinor, quantity: l.quantity, lineTotalMinor: l.v.priceMinor * l.quantity, available: l.avail, issue: l.issue })),
    itemCount: ls.reduce((t, l) => t + l.quantity, 0),
    subtotalMinor: pricing.subtotalMinor,
    discountMinor: pricing.discountMinor,
    couponCode: s.cart.couponCode,
    couponError: s.cart.couponCode ? pricing.couponError : null,
    currency: "NGN",
  };
}

export function demoAddToCart(s: DemoState, variantId: string, qty: number) {
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw Errors.validation("Choose a valid quantity");
  const f = findVariant(s, variantId);
  if (!f || f.p.status !== "ACTIVE") throw Errors.validation("This product is no longer available");
  const existing = s.cart.items.find((i) => i.variantId === variantId);
  const next = (existing?.quantity ?? 0) + qty;
  const avail = available(f.v);
  if (next > avail) throw Errors.conflict(avail <= 0 ? `${f.p.name} is out of stock` : `Only ${avail} left in stock`);
  if (existing) existing.quantity = next;
  else s.cart.items.push({ variantId, quantity: qty });
}

export function demoSetQuantity(s: DemoState, variantId: string, qty: number) {
  if (qty <= 0) {
    s.cart.items = s.cart.items.filter((i) => i.variantId !== variantId);
    return;
  }
  const f = findVariant(s, variantId);
  if (!f) return;
  if (qty > available(f.v)) throw Errors.conflict(`Only ${available(f.v)} left in stock`);
  const it = s.cart.items.find((i) => i.variantId === variantId);
  if (it) it.quantity = Math.min(99, Math.floor(qty));
}

export function demoSetCoupon(s: DemoState, code: string | null) {
  if (!s.cart.items.length) throw Errors.validation("Your cart is empty");
  if (code) {
    const c = s.coupons.find((x) => x.code === code.trim().toUpperCase());
    const now = Date.now();
    if (!c || !c.isActive || (c.startsAt && new Date(c.startsAt).getTime() > now) || (c.endsAt && new Date(c.endsAt).getTime() < now) || (c.usageLimit != null && c.usedCount >= c.usageLimit))
      throw Errors.validation(`That code isn't valid.${s.coupons.some((x) => x.isActive) ? ` Try ${s.coupons.filter((x) => x.isActive).slice(0, 2).map((x) => x.code).join(" or ")}.` : ""}`);
  }
  s.cart.couponCode = code ? code.trim().toUpperCase() : null;
}

export function demoQuote(s: DemoState, input: { addressId: string | null; deliveryMethodId: string | null }) {
  const ls = lines(s);
  if (!ls.length) throw Errors.validation("Your cart is empty");
  if (!s.settings.isOnline) throw Errors.conflict(s.settings.offlineMessage || "The store is offline right now");
  const address = input.addressId ? s.addresses.find((a) => a.id === input.addressId) ?? null : null;
  const base = priceCart({ lines: ls.map((l) => ({ variantId: l.v.id, productId: l.p.id, categoryId: l.p.categoryId, unitPriceMinor: l.v.priceMinor, quantity: l.quantity })), coupon: couponFor(s, s.cart.couponCode), customerId: DEMO_CUSTOMER_ID });
  const after = base.subtotalMinor - base.discountMinor;
  const zone = address ? zoneFor(s, address.state, address.city) : null;
  const eta = (z: NonNullable<typeof zone>) => (z.etaMinDays === z.etaMaxDays ? `${z.etaMinDays} day${z.etaMinDays === 1 ? "" : "s"}` : `${z.etaMinDays}–${z.etaMaxDays} days`);
  const methods = activeMethods(s);
  const options: DeliveryOption[] = methods.map((m) => {
    if (m.type === "PICKUP") return { id: m.id, name: m.name, type: "PICKUP", description: m.description, feeMinor: m.surchargeMinor, etaLabel: "Ready next day", pickupAddress: m.pickupAddress, available: true };
    if (!address) return { id: m.id, name: m.name, type: "DELIVERY", description: m.description, feeMinor: null, etaLabel: null, pickupAddress: null, available: false, reason: "Add an address to see delivery fees" };
    if (!zone) return { id: m.id, name: m.name, type: "DELIVERY", description: m.description, feeMinor: null, etaLabel: null, pickupAddress: null, available: false, reason: `We don't deliver to ${address.state} yet` };
    const fee = zone.freeOverMinor != null && after >= zone.freeOverMinor ? 0 : zone.feeMinor;
    return { id: m.id, name: m.name, type: "DELIVERY", description: m.description, feeMinor: fee + m.surchargeMinor, etaLabel: eta(zone), pickupAddress: null, available: true };
  });
  const method = methods.find((m) => m.id === input.deliveryMethodId) ?? null;
  if (method?.type === "DELIVERY" && !address) throw Errors.validation("Add a delivery address");
  if (method?.type === "DELIVERY" && !zone) throw Errors.validation("Delivery isn't available to this address. Choose pickup or another address.");
  const pricing = priceCart({
    lines: ls.map((l) => ({ variantId: l.v.id, productId: l.p.id, categoryId: l.p.categoryId, unitPriceMinor: l.v.priceMinor, quantity: l.quantity })),
    coupon: couponFor(s, s.cart.couponCode),
    customerId: DEMO_CUSTOMER_ID,
    ...tax(s),
    delivery: method?.type === "PICKUP" ? { type: "PICKUP", surchargeMinor: method.surchargeMinor } : method && zone ? { type: "DELIVERY", feeMinor: zone.feeMinor, freeOverMinor: zone.freeOverMinor, surchargeMinor: method.surchargeMinor } : null,
  });
  return { ls, address, method, options, pricing };
}

export function demoPlaceOrder(s: DemoState, input: { addressId: string | null; deliveryMethodId: string; note: string }) {
  const q = demoQuote(s, input);
  const issues = q.ls.filter((l) => l.issue);
  if (issues.length) throw Errors.conflict(`Some items need attention: ${issues.map((i) => i.p.name).join(", ")}`);
  if (!q.method) throw Errors.validation("Choose a delivery option");
  if (s.customers.find((c) => c.id === DEMO_CUSTOMER_ID)?.blocked) throw Errors.forbidden("This store can't accept your order. Please contact the store.");
  const id = `o-${++s.seq}`;
  const orderNumber = `SAP-${1000 + s.seq}`;
  const now = new Date().toISOString();
  for (const l of q.ls) l.v.reserved += l.quantity; // hold stock exactly like production
  const reference = `DEMO-ORD-${token(8)}`;
  s.orders.unshift({
    id,
    orderNumber,
    customerId: DEMO_CUSTOMER_ID,
    status: "PENDING_PAYMENT",
    paid: false,
    fulfilment: q.method.type,
    items: q.ls.map((l) => ({ productId: l.p.id, variantId: l.v.id, name: l.p.name, variantTitle: l.v.title === "Default" ? null : l.v.title, image: l.p.images[0] ?? null, unitPriceMinor: l.v.priceMinor, quantity: l.quantity })),
    subtotalMinor: q.pricing.subtotalMinor,
    discountMinor: q.pricing.discountMinor,
    shippingMinor: q.pricing.shippingMinor,
    taxMinor: q.pricing.taxMinor,
    totalMinor: q.pricing.totalMinor,
    couponCode: q.pricing.couponApplied,
    placedAt: now,
    address: q.address && q.method.type === "DELIVERY" ? { recipient: q.address.recipient, phone: q.address.phone, line1: q.address.line1, area: q.address.area ?? "", city: q.address.city, state: q.address.state } : null,
    history: [{ status: "PENDING_PAYMENT", at: now, note: `Order placed · payment ref ${reference}`, actor: DEMO_IDENTITIES.customer.name }],
    trackingToken: `demo-track-${token(12)}`,
    riderName: null,
    note: input.note || null,
  });
  if (q.pricing.couponApplied) {
    const c = s.coupons.find((x) => x.code === q.pricing.couponApplied);
    if (c) c.usedCount += 1;
  }
  s.cart = { items: [], couponCode: null };
  logActivity(s, DEMO_IDENTITIES.customer.name, "order.placed", `${orderNumber} placed (awaiting simulated payment)`);
  return { orderNumber, reference, authorizationUrl: `/demo/store/checkout/pay?order=${encodeURIComponent(orderNumber)}` };
}

/** Simulated payment outcome (the demo "payment page" calls this). Never contacts a real provider. */
export function demoSettlePayment(s: DemoState, orderNumber: string, outcome: "success" | "failed") {
  const o = s.orders.find((x) => x.orderNumber === orderNumber);
  if (!o) throw Errors.notFound("Order");
  if (o.status !== "PENDING_PAYMENT") return o;
  const now = new Date().toISOString();
  if (outcome === "success") {
    for (const it of o.items) {
      const f = findVariant(s, it.variantId);
      if (f) {
        f.v.reserved = Math.max(0, f.v.reserved - it.quantity);
        f.v.onHand = Math.max(0, f.v.onHand - it.quantity);
        f.p.sold += it.quantity;
        logStock(s, f.p, f.v, "SALE", -it.quantity, `${o.orderNumber} paid`);
      }
    }
    o.status = "CONFIRMED";
    o.paid = true;
    o.history.push({ status: "CONFIRMED", at: now, note: "Payment verified (simulated)", actor: "Payments" });
    logActivity(s, "Payments", "order.paid", `${o.orderNumber} paid (simulated)`);
  } else {
    o.history.push({ status: "PENDING_PAYMENT", at: now, note: "Simulated payment declined", actor: "Payments" });
  }
  return o;
}

/** Records a stock change in the demo's stock history (newest first, capped). */
export function logStock(s: DemoState, p: { name: string }, v: { id: string; title: string; onHand: number }, type: string, quantity: number, reason: string | null) {
  s.stockMoves.unshift({ id: `sm-${token(6)}`, at: new Date().toISOString(), variantId: v.id, productName: p.name, variantTitle: v.title, type, quantity, onHandAfter: v.onHand, reason });
  s.stockMoves.length = Math.min(s.stockMoves.length, 200);
}

export type DemoTransitionExtra = { riderId?: string | null; carrier?: string; trackingRef?: string; receivedBy?: string; restock?: boolean };

export function demoTransition(s: DemoState, orderId: string, to: OrderStatusKey, note: string | null, actor: string, extra: DemoTransitionExtra = {}) {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o) throw Errors.notFound("Order");
  if (!canTransition(o.status, to, o.fulfilment)) throw Errors.conflict(`An order that is ${ORDER_STATUS_LABEL[o.status].toLowerCase()} cannot be marked ${ORDER_STATUS_LABEL[to].toLowerCase()}`);
  if (["CANCELLED", "REJECTED", "RETURNED"].includes(to) && !note) throw Errors.validation("Please give a reason", { fields: { note: "Required" } });
  const from = o.status;
  if (from === "PENDING_PAYMENT" && to === "CANCELLED") {
    for (const it of o.items) {
      const f = findVariant(s, it.variantId);
      if (f) f.v.reserved = Math.max(0, f.v.reserved - it.quantity);
    }
  } else if (o.paid && ["CANCELLED", "REJECTED", "RETURNED"].includes(to) && extra.restock !== false) {
    for (const it of o.items) {
      const f = findVariant(s, it.variantId);
      if (f) {
        f.v.onHand += it.quantity;
        logStock(s, f.p, f.v, "RETURN", it.quantity, `${o.orderNumber} ${ORDER_STATUS_LABEL[to].toLowerCase()}`);
      }
    }
  }
  o.status = to;
  if (to === "DISPATCHED") {
    const rider = extra.riderId ? s.riders.find((r) => r.id === extra.riderId) : null;
    o.riderName = rider?.name ?? (extra.carrier ? null : (o.riderName ?? null));
    o.riderPhone = rider?.phone ?? null;
    o.carrier = rider ? "In-house rider" : extra.carrier?.trim() || null;
    o.trackingRef = rider ? null : extra.trackingRef?.trim() || null;
  }
  if (to === "DELIVERED") o.receivedBy = extra.receivedBy?.trim() || null;
  o.history.push({ status: to, at: new Date().toISOString(), note, actor });
  logActivity(s, actor, "order.status_changed", `${o.orderNumber}: ${ORDER_STATUS_LABEL[from]} → ${ORDER_STATUS_LABEL[to]}`);
  return o;
}
