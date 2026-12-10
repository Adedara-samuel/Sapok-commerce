import type { BillingInterval } from "@prisma/client";
import { ENTITLEMENTS, formatLimit, resolveEntitlements } from "@/lib/entitlements";
import { INTERVAL_SHORT } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import type { PlanCard } from "./checkout";

/** Plan + price rows as listPlans returns them (only the fields used here). */
export type PlanSource = {
  id: string;
  name: string;
  description: string | null;
  isCustom: boolean;
  currency: string;
  setupFeeMinor: number;
  entitlements: Parameters<typeof resolveEntitlements>[0];
  prices: { interval: BillingInterval; amountMinor: number; isActive: boolean; promoAmountMinor: number | null; promoEndsAt: Date | string | null }[];
};

/** The price a new checkout charges: the launch promo while it runs, otherwise the list price. */
export function promoPrice(p: { amountMinor: number; promoAmountMinor: number | null; promoEndsAt: Date | string | null }, now = new Date()) {
  return p.promoAmountMinor != null && (!p.promoEndsAt || new Date(p.promoEndsAt) > now) ? p.promoAmountMinor : p.amountMinor;
}

/** Plan cards for the billing page (shared by the real dashboard and the demo). */
export function planCards(plans: PlanSource[], currentPlanId: string | null, firstPayment: boolean): PlanCard[] {
  return plans
    .filter((p) => !p.isCustom || p.id === currentPlanId)
    .map((p) => {
      const e = resolveEntitlements(p.entitlements);
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        isCurrent: p.id === currentPlanId,
        prices: p.prices
          .filter((x) => x.isActive)
          .map((x) => {
            const eff = promoPrice(x);
            const setup = firstPayment && p.setupFeeMinor > 0 ? `+ ${formatMoney(p.setupFeeMinor, p.currency)} one-time setup` : null;
            return { interval: x.interval, amountLabel: `${formatMoney(eff, p.currency)}${INTERVAL_SHORT[x.interval]}`, noteLabel: eff !== x.amountMinor ? `Promo · usually ${formatMoney(x.amountMinor, p.currency)}${setup ? ` · ${setup}` : ""}` : setup };
          }),
        features: ENTITLEMENTS.filter((d) => e[d.key].enabled).map((d) => (d.kind === "limit" ? `${formatLimit(e[d.key], "unit" in d ? d.unit : "")}` : d.label)),
      };
    });
}
