import { ENTITLEMENTS } from "@/lib/entitlements";

/** Plain (non-client) module so both the server page and the client editor can use it. */
export type PlanInterval = "MONTHLY" | "QUARTERLY" | "ANNUAL";

export type PlanDraft = {
  id: string | null;
  code: string;
  name: string;
  description: string;
  isActive: boolean;
  isCustom: boolean;
  sortOrder: number;
  currency: string;
  trialDays: number;
  setupFeeMinor: number;
  prices: { interval: PlanInterval; amountMinor: number; promoAmountMinor: number | null; promoEndsAt: string | null; isActive: boolean }[];
  entitlements: { key: string; enabled: boolean; limit: number | null }[];
};

export function emptyPlan(): PlanDraft {
  return {
    id: null,
    code: "",
    name: "",
    description: "",
    isActive: true,
    isCustom: false,
    sortOrder: 0,
    currency: "NGN",
    trialDays: 14,
    setupFeeMinor: 0,
    prices: [{ interval: "MONTHLY", amountMinor: 0, promoAmountMinor: null, promoEndsAt: null, isActive: true }],
    entitlements: ENTITLEMENTS.map((e) => ({ key: e.key, enabled: e.default.enabled, limit: "limit" in e.default ? (e.default.limit ?? null) : null })),
  };
}
