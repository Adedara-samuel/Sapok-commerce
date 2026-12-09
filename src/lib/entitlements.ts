/**
 * The catalog of plan entitlements. Plans store values for these keys in
 * PlanEntitlement rows (configured by Super Admin). Code checks entitlements
 * only through src/server/entitlements — never by plan name.
 */

export type EntitlementKind = "limit" | "feature";

export type EntitlementDef = {
  key: string;
  label: string;
  kind: EntitlementKind;
  description: string;
  unit?: string;
  /** value applied when a plan has no row for the key */
  default: { enabled: boolean; limit?: number | null };
};

export const ENTITLEMENTS = [
  { key: "products.max", label: "Products", kind: "limit", unit: "products", description: "Maximum active and draft products", default: { enabled: true, limit: 25 } },
  { key: "staff.max", label: "Staff accounts", kind: "limit", unit: "seats", description: "Team members besides the owner", default: { enabled: true, limit: 1 } },
  { key: "storage.mb", label: "Media storage", kind: "limit", unit: "MB", description: "Product & storefront media storage", default: { enabled: true, limit: 500 } },
  { key: "templates.premium", label: "Premium templates", kind: "feature", description: "Access to all industry templates", default: { enabled: false } },
  { key: "storefront.advancedCustomization", label: "Advanced customization", kind: "feature", description: "Section reordering, typography and layout controls", default: { enabled: false } },
  { key: "analytics.advanced", label: "Advanced analytics", kind: "feature", description: "Product, customer and trend reports", default: { enabled: false } },
  { key: "reviews", label: "Product reviews", kind: "feature", description: "Verified-buyer ratings and reviews on your storefront", default: { enabled: false } },
  { key: "notifications.whatsapp", label: "WhatsApp order updates (coming soon)", kind: "feature", description: "Automatic WhatsApp messages to shoppers when orders are paid, dispatched and delivered (coming soon)", default: { enabled: false } },
  { key: "auth.google", label: "Sign in with Google", kind: "feature", description: "Shoppers can create an account and sign in with Google in one tap", default: { enabled: false } },
  { key: "discounts", label: "Discounts & coupons", kind: "feature", description: "Coupon codes and promotions", default: { enabled: false } },
  // Not yet self-serve: there is no domain-connection screen, so it is labelled as coming soon and kept off the pricing highlights.
  { key: "domains.custom", label: "Custom domains (coming soon)", kind: "feature", description: "Connect your own domain (coming soon)", default: { enabled: false } },
  { key: "reports.export", label: "Report exports", kind: "feature", description: "CSV export of orders, products and customers", default: { enabled: true } },
  { key: "permissions.granular", label: "Granular permissions", kind: "feature", description: "Custom roles with per-permission control", default: { enabled: false } },
  { key: "support.priority", label: "Priority support", kind: "feature", description: "Faster response from SAPOK support", default: { enabled: false } },
] as const satisfies readonly EntitlementDef[];

export type EntitlementKey = (typeof ENTITLEMENTS)[number]["key"];

export type EntitlementValue = { enabled: boolean; limit: number | null };
export type EntitlementMap = Record<EntitlementKey, EntitlementValue>;

export const UNLIMITED = -1;

export function resolveEntitlements(rows: { key: string; enabled: boolean; limit: number | null }[]): EntitlementMap {
  const map = {} as EntitlementMap;
  for (const def of ENTITLEMENTS) {
    const row = rows.find((r) => r.key === def.key);
    map[def.key] = row
      ? { enabled: row.enabled, limit: row.limit }
      : { enabled: def.default.enabled, limit: "limit" in def.default ? (def.default.limit ?? null) : null };
  }
  return map;
}

/** True when `current` usage can grow by `adding` under the limit. */
export function withinLimit(v: EntitlementValue, current: number, adding = 1) {
  if (!v.enabled) return false;
  if (v.limit == null || v.limit === UNLIMITED) return true;
  return current + adding <= v.limit;
}

export function formatLimit(v: EntitlementValue, unit = "") {
  if (!v.enabled) return "Not included";
  if (v.limit == null || v.limit === UNLIMITED) return unit ? `Unlimited ${unit}` : "Unlimited";
  // "1 seat", "1 product": singular units for a limit of one.
  const u = v.limit === 1 && unit.endsWith("s") && unit !== "MB" ? unit.slice(0, -1) : unit;
  return `${v.limit.toLocaleString()}${u ? ` ${u}` : ""}`;
}
