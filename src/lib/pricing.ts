/**
 * Checkout pricing engine — pure and deterministic. The server always computes
 * totals with this from database prices; browser-submitted totals are never trusted.
 */
import { applyBps } from "./money";

export type PricingLine = {
  variantId: string;
  productId: string;
  categoryId: string | null;
  unitPriceMinor: number;
  quantity: number;
};

export type PricingCoupon = {
  code: string;
  type: "PERCENTAGE" | "FIXED" | "FREE_SHIPPING";
  scope: "ORDER" | "PRODUCTS" | "CATEGORIES";
  value: number; // bps for PERCENTAGE, minor for FIXED
  minSubtotalMinor: number;
  maxDiscountMinor: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomerLimit: number | null;
  productIds: string[];
  categoryIds: string[];
  customerIds: string[];
  isActive: boolean;
};

export type PricingDelivery =
  | { type: "PICKUP"; surchargeMinor?: number }
  | { type: "DELIVERY"; feeMinor: number; freeOverMinor: number | null; surchargeMinor?: number };

export type PricingInput = {
  lines: PricingLine[];
  coupon?: PricingCoupon | null;
  couponCustomerUses?: number;
  customerId?: string | null;
  delivery?: PricingDelivery | null;
  taxRateBps?: number;
  taxInclusive?: boolean;
  now?: Date;
};

export type PricingResult = {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  lineDiscounts: Record<string, number>;
  couponApplied: string | null;
  couponError: string | null;
  freeShipping: boolean;
};

export function couponEligibility(
  c: PricingCoupon,
  ctx: { subtotalMinor: number; customerId?: string | null; customerUses?: number; now: Date },
): string | null {
  if (!c.isActive) return "This code is not active";
  if (c.startsAt && ctx.now < c.startsAt) return "This code is not active yet";
  if (c.endsAt && ctx.now > c.endsAt) return "This code has expired";
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return "This code has reached its usage limit";
  if (c.customerIds.length > 0 && (!ctx.customerId || !c.customerIds.includes(ctx.customerId)))
    return "This code is not available for your account";
  if (c.perCustomerLimit != null && (ctx.customerUses ?? 0) >= c.perCustomerLimit)
    return "You have already used this code";
  if (ctx.subtotalMinor < c.minSubtotalMinor) return "Your order does not meet this code's minimum spend";
  return null;
}

export function priceCart(input: PricingInput): PricingResult {
  const now = input.now ?? new Date();
  const lines = input.lines.filter((l) => l.quantity > 0);
  const subtotalMinor = lines.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);

  let discountMinor = 0;
  let freeShipping = false;
  let couponApplied: string | null = null;
  let couponError: string | null = null;
  const lineDiscounts: Record<string, number> = {};

  const c = input.coupon;
  if (c) {
    couponError = couponEligibility(c, {
      subtotalMinor,
      customerId: input.customerId,
      customerUses: input.couponCustomerUses,
      now,
    });
    if (!couponError) {
      const eligible = lines.filter((l) =>
        c.scope === "ORDER"
          ? true
          : c.scope === "PRODUCTS"
            ? c.productIds.includes(l.productId)
            : l.categoryId != null && c.categoryIds.includes(l.categoryId),
      );
      const eligibleSubtotal = eligible.reduce((s, l) => s + l.unitPriceMinor * l.quantity, 0);
      if (c.type === "FREE_SHIPPING") {
        freeShipping = true;
        couponApplied = c.code;
      } else if (eligibleSubtotal === 0) {
        couponError = "This code does not apply to the items in your cart";
      } else {
        let raw = c.type === "PERCENTAGE" ? applyBps(eligibleSubtotal, c.value) : c.value;
        if (c.maxDiscountMinor != null) raw = Math.min(raw, c.maxDiscountMinor);
        discountMinor = Math.min(raw, eligibleSubtotal);
        couponApplied = c.code;
        // Allocate the discount across eligible lines proportionally (last line absorbs rounding).
        let allocated = 0;
        eligible.forEach((l, i) => {
          const lineTotal = l.unitPriceMinor * l.quantity;
          const share =
            i === eligible.length - 1 ? discountMinor - allocated : Math.floor((discountMinor * lineTotal) / eligibleSubtotal);
          lineDiscounts[l.variantId] = share;
          allocated += share;
        });
      }
    }
  }

  let shippingMinor = 0;
  const d = input.delivery;
  if (d) {
    if (d.type === "DELIVERY") {
      const afterDiscount = subtotalMinor - discountMinor;
      const zoneFree = d.freeOverMinor != null && afterDiscount >= d.freeOverMinor;
      shippingMinor = freeShipping || zoneFree ? 0 : d.feeMinor;
      shippingMinor += d.surchargeMinor ?? 0;
    } else {
      shippingMinor = d.surchargeMinor ?? 0;
    }
  }

  const taxable = subtotalMinor - discountMinor;
  const bps = input.taxRateBps ?? 0;
  let taxMinor = 0;
  if (bps > 0) {
    taxMinor = input.taxInclusive ? taxable - Math.round((taxable * 10_000) / (10_000 + bps)) : applyBps(taxable, bps);
  }

  const totalMinor = taxable + shippingMinor + (input.taxInclusive ? 0 : taxMinor);

  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
    lineDiscounts,
    couponApplied,
    couponError,
    freeShipping,
  };
}

/** Pick the delivery zone that matches a destination. Most specific (city match) wins. */
export function matchDeliveryZone<
  Z extends { id: string; states: string[]; cities: string[]; isActive: boolean; sortOrder: number },
>(zones: Z[], dest: { state: string; city?: string | null }): Z | null {
  const norm = (s: string) => s.trim().toLowerCase();
  const state = norm(dest.state);
  const city = dest.city ? norm(dest.city) : null;
  const active = zones.filter((z) => z.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const stateMatch = (z: Z) => z.states.some((s) => s === "*" || norm(s) === state);
  const cityMatch = (z: Z) => z.cities.length === 0 || (city != null && z.cities.some((c) => norm(c) === city));
  return (
    active.find((z) => z.cities.length > 0 && stateMatch(z) && cityMatch(z)) ??
    active.find((z) => z.cities.length === 0 && z.states.some((s) => norm(s) === state)) ??
    active.find((z) => z.cities.length === 0 && z.states.includes("*")) ??
    null
  );
}
