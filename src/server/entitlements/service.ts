import "server-only";
import { db } from "../db";
import { Errors } from "../errors";
import { formatLimit, resolveEntitlements, withinLimit, ENTITLEMENTS, type EntitlementKey, type EntitlementMap } from "@/lib/entitlements";

/**
 * Centralised entitlement service. The tenant's plan comes from its license
 * (license.planId), so entitlements follow the paid/trial plan — never a name check.
 */
export async function getTenantEntitlements(tenantId: string): Promise<EntitlementMap> {
  const license = await db.license.findUnique({ where: { tenantId }, select: { planId: true } });
  if (!license?.planId) return resolveEntitlements([]);
  const rows = await db.planEntitlement.findMany({ where: { planId: license.planId } });
  return resolveEntitlements(rows);
}

export async function requireFeature(tenantId: string, key: EntitlementKey) {
  const ents = await getTenantEntitlements(tenantId);
  if (!ents[key].enabled) {
    const label = ENTITLEMENTS.find((e) => e.key === key)?.label ?? key;
    throw Errors.entitlement(`${label} is not included in your current plan. Upgrade to unlock it.`);
  }
}

const USAGE: Partial<Record<EntitlementKey, (tenantId: string) => Promise<number>>> = {
  "products.max": (tenantId) => db.product.count({ where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } } }),
  "staff.max": (tenantId) => db.vendorUser.count({ where: { tenantId, isOwner: false, status: { not: "DISABLED" } } }),
};

export async function getUsage(tenantId: string, key: EntitlementKey) {
  return (await USAGE[key]?.(tenantId)) ?? 0;
}

export async function requireCapacity(tenantId: string, key: EntitlementKey, adding = 1) {
  const ents = await getTenantEntitlements(tenantId);
  const used = await getUsage(tenantId, key);
  if (!withinLimit(ents[key], used, adding)) {
    const def = ENTITLEMENTS.find((e) => e.key === key);
    throw Errors.entitlement(
      `Your plan allows ${formatLimit(ents[key], def && "unit" in def ? def.unit : "")}. You are using ${used}. Upgrade your plan to add more.`,
    );
  }
}
