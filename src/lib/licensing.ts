/**
 * Licensing rules (pure). A license never deletes data: expiry and suspension
 * only restrict what the vendor and their customers can do.
 */

export type LicenseStatusKey = "TRIAL" | "ACTIVE" | "GRACE_PERIOD" | "EXPIRED" | "SUSPENDED" | "CANCELLED";

export const LICENSE_LABEL: Record<LicenseStatusKey, string> = {
  TRIAL: "Trial",
  ACTIVE: "Active",
  GRACE_PERIOD: "Grace period",
  EXPIRED: "Expired",
  SUSPENDED: "Suspended",
  CANCELLED: "Cancelled",
};

export type DashboardAccess = "full" | "billing_only" | "blocked";

/** Storefront is publicly reachable for these statuses (grace keeps stores open while renewal is pending). */
export function storefrontOpen(status: LicenseStatusKey) {
  return status === "TRIAL" || status === "ACTIVE" || status === "GRACE_PERIOD";
}

export function dashboardAccess(status: LicenseStatusKey): DashboardAccess {
  switch (status) {
    case "TRIAL":
    case "ACTIVE":
    case "GRACE_PERIOD":
      return "full";
    case "EXPIRED":
    case "CANCELLED":
      return "billing_only"; // can view data read-only and renew
    case "SUSPENDED":
      return "blocked"; // platform action; only billing/support pages
  }
}

/**
 * Derive the time-based status. Administrative states (SUSPENDED, CANCELLED)
 * are sticky and only change through explicit actions.
 */
export function computeLicenseStatus(
  l: { status: LicenseStatusKey; expiresAt: Date | null },
  graceDays: number,
  now = new Date(),
): { status: LicenseStatusKey; graceEndsAt: Date | null } {
  if (l.status === "SUSPENDED" || l.status === "CANCELLED") return { status: l.status, graceEndsAt: null };
  if (!l.expiresAt) return { status: l.status, graceEndsAt: null };
  const graceEndsAt = new Date(l.expiresAt.getTime() + graceDays * 86_400_000);
  if (now <= l.expiresAt) return { status: l.status === "GRACE_PERIOD" || l.status === "EXPIRED" ? "ACTIVE" : l.status, graceEndsAt: null };
  if (now <= graceEndsAt) return { status: l.status === "TRIAL" ? "EXPIRED" : "GRACE_PERIOD", graceEndsAt };
  return { status: "EXPIRED", graceEndsAt };
}

export function addInterval(from: Date, interval: "MONTHLY" | "QUARTERLY" | "ANNUAL") {
  const d = new Date(from);
  const months = interval === "MONTHLY" ? 1 : interval === "QUARTERLY" ? 3 : 12;
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  // clamp month-end overflow (e.g. Jan 31 + 1 month → Feb 28/29)
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d;
}

export const INTERVAL_LABEL = { MONTHLY: "Monthly", QUARTERLY: "Quarterly", ANNUAL: "Annual" } as const;
export const INTERVAL_SHORT = { MONTHLY: "/mo", QUARTERLY: "/qtr", ANNUAL: "/yr" } as const;
