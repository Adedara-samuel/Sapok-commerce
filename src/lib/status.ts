import type { StatusTone } from "./order-status";
import type { LicenseStatusKey } from "./licensing";

const ACTION_LABEL: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.logout": "Signed out",
};

const ACTOR_LABEL: Record<string, string> = {
  platform_user: "Admin team",
  vendor_user: "Store team",
  customer: "Shopper",
  system: "System",
  payments: "Payments",
};

/** Human-readable line for an audit entry, for rows recorded without a summary. */
export function auditSummary(a: { action: string; summary?: string | null; entityType: string }): string {
  if (a.summary) return a.summary;
  if (ACTION_LABEL[a.action]) return ACTION_LABEL[a.action];
  const [, verb] = a.action.split(".");
  const entity = a.entityType.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return verb ? `${entity.charAt(0).toUpperCase()}${entity.slice(1)} ${verb.replace(/_/g, " ")}` : entity;
}

export function auditActor(a: { actorName?: string | null; actorType: string }): string {
  return a.actorName ?? ACTOR_LABEL[a.actorType] ?? a.actorType.replace(/_/g, " ");
}

export const TENANT_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending approval", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  SUSPENDED: { label: "Suspended", tone: "danger" },
  DEACTIVATED: { label: "Deactivated", tone: "neutral" },
};

export const LICENSE_TONE: Record<LicenseStatusKey, StatusTone> = {
  TRIAL: "info",
  ACTIVE: "success",
  GRACE_PERIOD: "warning",
  EXPIRED: "danger",
  SUSPENDED: "danger",
  CANCELLED: "neutral",
};

export const TXN_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  PENDING: { label: "Pending", tone: "warning" },
  SUCCESS: { label: "Paid", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  ABANDONED: { label: "Abandoned", tone: "neutral" },
};

export const SUBSCRIPTION_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  TRIALING: { label: "Trialing", tone: "info" },
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  PAST_DUE: { label: "Past due", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "danger" },
};

export const TICKET_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  OPEN: { label: "Open", tone: "info" },
  PENDING: { label: "Awaiting vendor", tone: "warning" },
  RESOLVED: { label: "Resolved", tone: "success" },
  CLOSED: { label: "Closed", tone: "neutral" },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  UNPAID: { label: "Unpaid", tone: "warning" },
  PENDING: { label: "Pending", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  PARTIALLY_REFUNDED: { label: "Partly refunded", tone: "info" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

export const PRODUCT_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  ACTIVE: { label: "Active", tone: "success" },
  ARCHIVED: { label: "Archived", tone: "neutral" },
};

export function statusOf(map: Record<string, { label: string; tone: StatusTone }>, key: string) {
  return map[key] ?? { label: key, tone: "neutral" as StatusTone };
}
