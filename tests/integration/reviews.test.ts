import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { getTenantEntitlements } from "@/server/entitlements/service";
import { listReviews, listVendorReviews, ratingsFor, replyToReview, reviewEligibility, setReviewStatus, submitReview } from "@/server/storefront/reviews";
import { makeCustomer, makeOrder, makeProduct, makeTenant } from "./fixtures";

/** Puts the tenant on a plan whose `reviews` and `auth.google` features are on (Business) or off (Starter). */
async function putOnPlan(tenantId: string, business: boolean) {
  const plan = await db.subscriptionPlan.create({
    data: {
      code: `plan-${randomUUID().slice(0, 8)}`,
      name: business ? "Business" : "Starter",
      entitlements: { create: [ { key: "reviews", enabled: business }, { key: "auth.google", enabled: business } ] },
    },
  });
  await db.license.create({ data: { tenantId, planId: plan.id, licenseKey: `LIC-${randomUUID()}`, status: "ACTIVE" } });
}

async function deliveredOrder(tenantId: string, customerId: string, variant: { id: string; productId: string; priceMinor: number }) {
  const o = await makeOrder(tenantId, customerId, variant);
  return db.order.update({ where: { id: o.id }, data: { status: "DELIVERED", deliveredAt: new Date() } });
}

describe("product reviews", () => {
  let A: Awaited<ReturnType<typeof makeTenant>>;
  let B: Awaited<ReturnType<typeof makeTenant>>;
  let S: Awaited<ReturnType<typeof makeTenant>>;
  let pA: Awaited<ReturnType<typeof makeProduct>>;
  let pA2: Awaited<ReturnType<typeof makeProduct>>;
  let pS: Awaited<ReturnType<typeof makeProduct>>;
  let buyer: Awaited<ReturnType<typeof makeCustomer>>;
  let browser: Awaited<ReturnType<typeof makeCustomer>>;

  beforeAll(async () => {
    A = await makeTenant("revA");
    B = await makeTenant("revB");
    S = await makeTenant("revStarter");
    await putOnPlan(A.tenant.id, true);
    await putOnPlan(B.tenant.id, true);
    await putOnPlan(S.tenant.id, false);
    pA = await makeProduct(A, { name: "Reviewed Jacket" });
    pA2 = await makeProduct(A, { name: "Unbought Hat" });
    pS = await makeProduct(S);
    buyer = await makeCustomer(A.tenant.id);
    browser = await makeCustomer(A.tenant.id);
    await deliveredOrder(A.tenant.id, buyer.id, pA.variant);
    // An order that is merely placed (not delivered) does not qualify.
    await makeOrder(A.tenant.id, browser.id, pA.variant);
  });

  it("only shoppers whose order was delivered can review", async () => {
    expect((await reviewEligibility(A.tenant.id, null, pA.product.id)).status).toBe("signed_out");
    expect((await reviewEligibility(A.tenant.id, browser.id, pA.product.id)).status).toBe("not_purchased");
    expect((await reviewEligibility(A.tenant.id, buyer.id, pA2.product.id)).status).toBe("not_purchased");
    expect((await reviewEligibility(A.tenant.id, buyer.id, pA.product.id)).status).toBe("eligible");
    await expect(submitReview(A.tenant.id, browser, pA.product.id, { rating: 5, body: "Never received it but love it" })).rejects.toThrow(/delivered/);
    await expect(submitReview(A.tenant.id, buyer, pA2.product.id, { rating: 5, body: "I never bought this one" })).rejects.toThrow(/delivered/);
  });

  it("validates input and shows only a short public name", async () => {
    await expect(submitReview(A.tenant.id, buyer, pA.product.id, { rating: 6, body: "Out of range rating" })).rejects.toThrow();
    await expect(submitReview(A.tenant.id, buyer, pA.product.id, { rating: 4, body: "short" })).rejects.toThrow();
    const r = await submitReview(A.tenant.id, { id: buyer.id, name: "Adaeze Okafor" }, pA.product.id, { rating: 4, body: "Warm and well made, fits as expected." });
    expect(r.authorName).toBe("Adaeze O.");
    expect((await reviewEligibility(A.tenant.id, buyer.id, pA.product.id)).status).toBe("reviewed");
  });

  it("keeps one review per shopper per product (a second submit edits it)", async () => {
    await submitReview(A.tenant.id, buyer, pA.product.id, { rating: 2, body: "Changed my mind after a few washes." });
    const rows = await db.productReview.findMany({ where: { productId: pA.product.id, customerId: buyer.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].rating).toBe(2);
    const page = await listReviews(A.tenant.id, pA.product.id);
    expect(page.summary).toMatchObject({ count: 1, average: 2 });
  });

  it("excludes hidden reviews everywhere shoppers look, but vendors still see them", async () => {
    const review = await db.productReview.findFirstOrThrow({ where: { productId: pA.product.id } });
    await setReviewStatus(A.tenant.id, review.id, "HIDDEN", A.actor);
    expect((await listReviews(A.tenant.id, pA.product.id)).items).toHaveLength(0);
    expect((await listReviews(A.tenant.id, pA.product.id)).summary.count).toBe(0);
    expect((await ratingsFor(A.tenant.id, [pA.product.id])).get(pA.product.id)).toBeUndefined();
    expect((await listVendorReviews(A.tenant.id, { status: "HIDDEN" })).rows.map((r) => r.id)).toContain(review.id);
    await setReviewStatus(A.tenant.id, review.id, "PUBLISHED", A.actor);
    expect((await ratingsFor(A.tenant.id, [pA.product.id])).get(pA.product.id)).toEqual({ average: 2, count: 1 });
  });

  it("never lets another store see or moderate a review", async () => {
    const review = await db.productReview.findFirstOrThrow({ where: { productId: pA.product.id } });
    expect((await listReviews(B.tenant.id, pA.product.id)).items).toHaveLength(0);
    expect((await listVendorReviews(B.tenant.id, {})).rows).toHaveLength(0);
    await expect(setReviewStatus(B.tenant.id, review.id, "HIDDEN", B.actor)).rejects.toThrow();
    await expect(replyToReview(B.tenant.id, review.id, "Not my store", B.actor)).rejects.toThrow();
    // Store B cannot accept a review of store A's product either.
    await expect(submitReview(B.tenant.id, buyer, pA.product.id, { rating: 5, body: "Cross-store review attempt" })).rejects.toThrow();
    const after = await db.productReview.findUniqueOrThrow({ where: { id: review.id } });
    expect(after.status).toBe("PUBLISHED");
    expect(after.vendorReply).toBeNull();
  });

  it("blocks reviews on a plan without the feature (Starter)", async () => {
    const c = await makeCustomer(S.tenant.id);
    await deliveredOrder(S.tenant.id, c.id, pS.variant);
    await expect(submitReview(S.tenant.id, c, pS.product.id, { rating: 5, body: "Great product, arrived fast." })).rejects.toThrow(/not included in your current plan/);
  });

  it("gates Google sign-in by plan: Business yes, Starter no", async () => {
    expect((await getTenantEntitlements(A.tenant.id))["auth.google"].enabled).toBe(true);
    expect((await getTenantEntitlements(S.tenant.id))["auth.google"].enabled).toBe(false);
    // A store with no plan at all falls back to the catalogue default: off.
    const none = await makeTenant("revNone");
    expect((await getTenantEntitlements(none.tenant.id))["auth.google"].enabled).toBe(false);
  });
});
