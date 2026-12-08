import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { reserveStock } from "@/server/inventory/service";
import { confirmOrderPayment } from "@/server/storefront/checkout";
import { handlePaystackWebhook } from "@/server/payments/webhooks";
import { PaystackGateway } from "@/server/payments/paystack";
import { fakeGateway, makeCustomer, makeOrder, makePayment, makeProduct, makeTenant, stockOf } from "./fixtures";

async function pendingOrder(onHand = 5, qty = 2) {
  const t = await makeTenant("pay");
  const { variant, product } = await makeProduct(t, { onHand });
  const customer = await makeCustomer(t.tenant.id);
  const order = await makeOrder(t.tenant.id, customer.id, { id: variant.id, productId: product.id, priceMinor: variant.priceMinor }, qty);
  await db.$transaction((tx) => reserveStock(tx, t.tenant.id, [{ variantId: variant.id, quantity: qty, name: "Item" }], order.id));
  const payment = await makePayment(t.tenant.id, order.id, order.totalMinor);
  return { t, variant, order, payment };
}

describe("payment confirmation", () => {
  it("confirms an order exactly once when callback, webhook and retries race", async () => {
    const { t, variant, order, payment } = await pendingOrder(5, 2);
    const gw = fakeGateway({ status: "success", amountMinor: payment.amountMinor });

    const results = await Promise.all(Array.from({ length: 8 }, () => confirmOrderPayment(t.tenant.id, payment.reference, gw)));

    expect(results.filter((r) => r.status === "SUCCESS" && !r.alreadyProcessed)).toHaveLength(1);
    const fresh = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(fresh.status).toBe("CONFIRMED");
    expect(fresh.paymentStatus).toBe("PAID");
    expect(await stockOf(variant.id)).toEqual({ onHand: 3, reserved: 0 }); // sold once, not eight times
    expect(await db.invoice.count({ where: { orderId: order.id } })).toBe(1);
    expect(await db.orderStatusHistory.count({ where: { orderId: order.id, toStatus: "CONFIRMED" } })).toBe(1);
    expect(await db.notification.count({ where: { tenantId: t.tenant.id, templateKey: "order_confirmation", channel: "EMAIL" } })).toBe(1);

    // Later calls short-circuit without asking the provider again.
    const callsBefore = gw.calls.verify;
    expect((await confirmOrderPayment(t.tenant.id, payment.reference, gw)).alreadyProcessed).toBe(true);
    expect(gw.calls.verify).toBe(callsBefore);
  });

  it("never confirms when the provider reports a different amount", async () => {
    const { t, variant, order, payment } = await pendingOrder(5, 1);
    const gw = fakeGateway({ status: "success", amountMinor: payment.amountMinor - 100 });
    const r = await confirmOrderPayment(t.tenant.id, payment.reference, gw);
    expect(r.status).toBe("FAILED");
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).failureReason).toMatch(/mismatch/);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_PAYMENT");
    expect(await stockOf(variant.id)).toEqual({ onHand: 5, reserved: 1 });
  });

  it("leaves the order pending while the provider has not settled", async () => {
    const { t, order, payment } = await pendingOrder(5, 1);
    const r = await confirmOrderPayment(t.tenant.id, payment.reference, fakeGateway({ status: "pending", amountMinor: payment.amountMinor }));
    expect(r.status).toBe("PENDING");
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("PENDING");
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING_PAYMENT");
  });

  it("records money that arrives after cancellation and flags it for refund instead of dropping it", async () => {
    const { t, variant, order, payment } = await pendingOrder(5, 1);
    await db.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    const r = await confirmOrderPayment(t.tenant.id, payment.reference, fakeGateway({ status: "success", amountMinor: payment.amountMinor }));
    expect(r.status).toBe("SUCCESS");
    const fresh = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { history: true } });
    expect(fresh.status).toBe("CANCELLED");
    expect(fresh.paymentStatus).toBe("PAID");
    expect(fresh.history.some((h) => /Refund required/.test(h.note ?? ""))).toBe(true);
    expect((await stockOf(variant.id)).onHand).toBe(5);
  });
});

describe("Paystack webhook pipeline", () => {
  const SECRET = "sk_test_integration_only";
  const sign = (body: string) => createHmac("sha512", SECRET).update(body).digest("hex");

  it("rejects bad signatures before touching the database", async () => {
    const before = await db.webhookEvent.count();
    const r = await handlePaystackWebhook({ rawBody: "{}", signature: "bad", scope: "test", gateway: new PaystackGateway(SECRET), confirm: async () => {} });
    expect(r.status).toBe(401);
    expect(await db.webhookEvent.count()).toBe(before);
  });

  it("processes each event once and acknowledges duplicates", async () => {
    const reference = `ORD-WH-${Date.now()}`;
    const body = JSON.stringify({ event: "charge.success", data: { reference, amount: 999999999 } });
    const confirmed: string[] = [];
    const opts = { rawBody: body, signature: sign(body), scope: "store:test", gateway: new PaystackGateway(SECRET), confirm: async (ref: string) => void confirmed.push(ref) };

    expect((await handlePaystackWebhook(opts)).body).toBe("ok");
    expect((await handlePaystackWebhook(opts)).body).toBe("duplicate");
    expect(confirmed).toEqual([reference]);
  });

  it("asks Paystack to retry after a transient failure, then completes", async () => {
    const reference = `ORD-RETRY-${Date.now()}`;
    const body = JSON.stringify({ event: "charge.success", data: { reference } });
    let fail = true;
    const opts = {
      rawBody: body, signature: sign(body), scope: "store:test", gateway: new PaystackGateway(SECRET),
      confirm: async () => {
        if (fail) throw new Error("database busy");
      },
    };
    expect((await handlePaystackWebhook(opts)).status).toBe(500);
    fail = false;
    expect((await handlePaystackWebhook(opts)).body).toBe("ok");
  });

  it("ignores non-charge events", async () => {
    const body = JSON.stringify({ event: "transfer.success", data: { reference: "T-1" } });
    const r = await handlePaystackWebhook({ rawBody: body, signature: sign(body), scope: "test", gateway: new PaystackGateway(SECRET), confirm: async () => { throw new Error("should not run"); } });
    expect(r.body).toBe("ignored");
  });
});
