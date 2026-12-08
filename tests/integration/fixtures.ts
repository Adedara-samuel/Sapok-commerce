import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import type { PaymentGateway, VerifiedTransaction } from "@/server/payments/types";
import type { Actor } from "@/server/audit";

const uid = () => randomUUID().slice(0, 8);

export async function makeTenant(label = "store") {
  const slug = `${label}-${uid()}`;
  const tenant = await db.tenant.create({
    data: {
      businessName: `Test ${label}`,
      slug,
      ownerName: "Test Owner",
      businessEmail: `${slug}@example.test`,
      category: "Fashion & Clothing",
      status: "ACTIVE",
      store: { create: { name: `Test ${label}` } },
    },
  });
  const location = await db.inventoryLocation.create({ data: { tenantId: tenant.id, name: "Main location", isDefault: true } });
  const actor: Actor = { type: "vendor_user", id: randomUUID(), tenantId: tenant.id, name: "Test Owner" };
  return { tenant, locationId: location.id, actor };
}

export async function makeProduct(t: { tenant: { id: string }; locationId: string }, opts: { onHand?: number; priceMinor?: number; name?: string } = {}) {
  const name = opts.name ?? `Product ${uid()}`;
  const product = await db.product.create({
    data: {
      tenantId: t.tenant.id,
      name,
      slug: `p-${uid()}`,
      status: "ACTIVE",
      variants: { create: { tenantId: t.tenant.id, title: "Default", sku: `SKU-${uid()}`, priceMinor: opts.priceMinor ?? 10_000_00, isDefault: true } },
    },
    include: { variants: true },
  });
  const variant = product.variants[0];
  await db.inventoryLevel.create({ data: { tenantId: t.tenant.id, variantId: variant.id, locationId: t.locationId, onHand: opts.onHand ?? 10 } });
  return { product, variant };
}

export async function makeCustomer(tenantId: string) {
  const email = `shopper-${uid()}@example.test`;
  const customer = await db.customer.create({ data: { email, name: "Test Shopper", passwordHash: "not-a-real-hash" } });
  await db.customerStoreMembership.create({ data: { tenantId, customerId: customer.id } });
  return customer;
}

/** An unpaid order for one line, optionally with its stock already reserved. */
export async function makeOrder(
  tenantId: string,
  customerId: string,
  v: { id: string; productId: string; priceMinor: number },
  qty = 1,
) {
  const total = v.priceMinor * qty;
  return db.order.create({
    data: {
      tenantId,
      customerId,
      orderNumber: `T-${uid()}`,
      trackingToken: randomUUID(),
      subtotalMinor: total,
      totalMinor: total,
      reservationExpiresAt: new Date(Date.now() + 30 * 60_000),
      items: { create: { tenantId, productId: v.productId, variantId: v.id, productName: "Test item", unitPriceMinor: v.priceMinor, quantity: qty, lineTotalMinor: total } },
    },
  });
}

export async function makePayment(tenantId: string, orderId: string, amountMinor: number) {
  return db.payment.create({ data: { tenantId, orderId, provider: "fake", reference: `ORD-TEST-${uid()}`, amountMinor, currency: "NGN" } });
}

/** A gateway that answers verify() with a fixed result and counts calls. Never touches the network. */
export function fakeGateway(result: Partial<VerifiedTransaction> & Pick<VerifiedTransaction, "status" | "amountMinor">) {
  const calls = { verify: 0 };
  const gw: PaymentGateway & { calls: typeof calls } = {
    provider: "fake",
    calls,
    async initialize() {
      throw new Error("not used");
    },
    async verify(reference: string) {
      calls.verify++;
      // Let concurrent callers interleave like real network calls would.
      await new Promise((r) => setTimeout(r, 5));
      return { reference, currency: "NGN", paidAt: new Date(), channel: "card", gatewayResponse: "Approved", customerEmail: null, authorization: null, raw: {}, ...result };
    },
    async chargeAuthorization() {
      throw new Error("not used");
    },
    async refund() {
      throw new Error("not used");
    },
    verifyWebhook: () => true,
  };
  return gw;
}

export async function stockOf(variantId: string) {
  return db.inventoryLevel.findFirstOrThrow({ where: { variantId }, select: { onHand: true, reserved: true } });
}
