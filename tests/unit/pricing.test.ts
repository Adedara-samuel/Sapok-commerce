import { describe, expect, it } from "vitest";
import { couponEligibility, matchDeliveryZone, priceCart, type PricingCoupon, type PricingLine } from "@/lib/pricing";

const NOW = new Date("2026-06-01T12:00:00Z");

const line = (over: Partial<PricingLine> = {}): PricingLine => ({
  variantId: "v1",
  productId: "p1",
  categoryId: "c1",
  unitPriceMinor: 10_000_00,
  quantity: 1,
  ...over,
});

const coupon = (over: Partial<PricingCoupon> = {}): PricingCoupon => ({
  code: "SAVE10",
  type: "PERCENTAGE",
  scope: "ORDER",
  value: 1000,
  minSubtotalMinor: 0,
  maxDiscountMinor: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  usedCount: 0,
  perCustomerLimit: null,
  productIds: [],
  categoryIds: [],
  customerIds: [],
  isActive: true,
  ...over,
});

describe("priceCart", () => {
  it("sums line totals and ignores zero-quantity lines", () => {
    const r = priceCart({ lines: [line({ quantity: 2 }), line({ variantId: "v2", unitPriceMinor: 500_00, quantity: 0 })], now: NOW });
    expect(r.subtotalMinor).toBe(20_000_00);
    expect(r.totalMinor).toBe(20_000_00);
  });

  it("applies a percentage coupon and allocates it across lines without losing a kobo", () => {
    const r = priceCart({
      lines: [line({ unitPriceMinor: 333 }), line({ variantId: "v2", unitPriceMinor: 667 })],
      coupon: coupon({ value: 1000 }),
      now: NOW,
    });
    expect(r.discountMinor).toBe(100);
    expect(Object.values(r.lineDiscounts).reduce((a, b) => a + b, 0)).toBe(r.discountMinor);
    expect(r.couponApplied).toBe("SAVE10");
  });

  it("caps a discount at maxDiscountMinor and never below zero", () => {
    expect(priceCart({ lines: [line()], coupon: coupon({ value: 5000, maxDiscountMinor: 1_000_00 }), now: NOW }).discountMinor).toBe(1_000_00);
    expect(priceCart({ lines: [line({ unitPriceMinor: 500 })], coupon: coupon({ type: "FIXED", value: 10_000 }), now: NOW }).totalMinor).toBe(0);
  });

  it("only discounts eligible products for a product-scoped coupon", () => {
    const r = priceCart({
      lines: [line({ productId: "a", unitPriceMinor: 1000 }), line({ variantId: "v2", productId: "b", unitPriceMinor: 1000 })],
      coupon: coupon({ scope: "PRODUCTS", productIds: ["a"], value: 5000 }),
      now: NOW,
    });
    expect(r.discountMinor).toBe(500);
    expect(r.lineDiscounts).toEqual({ v1: 500 });
  });

  it("rejects a coupon that matches no items", () => {
    const r = priceCart({ lines: [line()], coupon: coupon({ scope: "CATEGORIES", categoryIds: ["other"] }), now: NOW });
    expect(r.discountMinor).toBe(0);
    expect(r.couponError).toMatch(/does not apply/);
  });

  it("charges delivery unless the zone threshold or a free-shipping code applies", () => {
    const delivery = { type: "DELIVERY" as const, feeMinor: 2_500_00, freeOverMinor: 50_000_00 };
    expect(priceCart({ lines: [line()], delivery, now: NOW }).shippingMinor).toBe(2_500_00);
    expect(priceCart({ lines: [line({ quantity: 5 })], delivery, now: NOW }).shippingMinor).toBe(0);
    const free = priceCart({ lines: [line()], delivery, coupon: coupon({ type: "FREE_SHIPPING" }), now: NOW });
    expect(free.shippingMinor).toBe(0);
    expect(free.freeShipping).toBe(true);
  });

  it("adds exclusive tax and extracts inclusive tax without changing the total", () => {
    const ex = priceCart({ lines: [line({ unitPriceMinor: 10_000 })], taxRateBps: 750, now: NOW });
    expect(ex.taxMinor).toBe(750);
    expect(ex.totalMinor).toBe(10_750);
    const inc = priceCart({ lines: [line({ unitPriceMinor: 10_750 })], taxRateBps: 750, taxInclusive: true, now: NOW });
    expect(inc.taxMinor).toBe(750);
    expect(inc.totalMinor).toBe(10_750);
  });
});

describe("couponEligibility", () => {
  const ctx = { subtotalMinor: 10_000, now: NOW };
  it.each([
    [{ isActive: false }, /not active/],
    [{ startsAt: new Date("2026-07-01") }, /not active yet/],
    [{ endsAt: new Date("2026-05-01") }, /expired/],
    [{ usageLimit: 3, usedCount: 3 }, /usage limit/],
    [{ customerIds: ["someone-else"] }, /not available for your account/],
    [{ minSubtotalMinor: 20_000 }, /minimum spend/],
  ] as const)("refuses %o", (over, msg) => {
    expect(couponEligibility(coupon(over as Partial<PricingCoupon>), ctx)).toMatch(msg);
  });

  it("enforces the per-customer limit", () => {
    expect(couponEligibility(coupon({ perCustomerLimit: 1 }), { ...ctx, customerUses: 1 })).toMatch(/already used/);
    expect(couponEligibility(coupon({ perCustomerLimit: 1 }), { ...ctx, customerUses: 0 })).toBeNull();
  });
});

describe("matchDeliveryZone", () => {
  const zones = [
    { id: "everywhere", states: ["*"], cities: [], isActive: true, sortOrder: 9 },
    { id: "lagos", states: ["Lagos"], cities: [], isActive: true, sortOrder: 1 },
    { id: "lekki", states: ["Lagos"], cities: ["Lekki"], isActive: true, sortOrder: 2 },
    { id: "off", states: ["Abuja"], cities: [], isActive: false, sortOrder: 0 },
  ];
  it("prefers city, then state, then the catch-all, and skips inactive zones", () => {
    expect(matchDeliveryZone(zones, { state: "lagos", city: " LEKKI " })?.id).toBe("lekki");
    expect(matchDeliveryZone(zones, { state: "Lagos", city: "Ikeja" })?.id).toBe("lagos");
    expect(matchDeliveryZone(zones, { state: "Abuja" })?.id).toBe("everywhere");
    expect(matchDeliveryZone(zones.slice(1), { state: "Kano" })).toBeNull();
  });
});
