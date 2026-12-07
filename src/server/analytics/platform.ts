import "server-only";
import { db } from "../db";
import { dayKeys } from "@/lib/range";

/**
 * Platform metrics for SAPOK TECH. Revenue figures here are SUBSCRIPTION revenue
 * (SubscriptionTransaction) only. Vendor product sales are reported separately
 * as marketplace GMV and are never presented as SAPOK revenue.
 */
export async function platformOverview(range: { from: Date; to: Date }) {
  const now = new Date();
  const monthAgo = new Date(now.getTime() - 30 * 86_400_000);
  const quarterAgo = new Date(now.getTime() - 91 * 86_400_000);
  const yearAgo = new Date(now.getTime() - 365 * 86_400_000);
  const success = { status: "SUCCESS" as const };

  const [
    tenantStatus,
    licenseStatus,
    customers,
    products,
    orders,
    revRange,
    rev30,
    rev90,
    rev365,
    failures,
    activeSubs,
    gmv,
    recentActivity,
    revenueDaily,
    vendorDaily,
    renewals,
  ] = await Promise.all([
    db.tenant.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } }),
    db.license.groupBy({ by: ["status"], _count: { _all: true } }),
    db.customer.count(),
    db.product.count({ where: { deletedAt: null } }),
    db.order.count({ where: { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] } } }),
    db.subscriptionTransaction.aggregate({ where: { ...success, paidAt: { gte: range.from, lte: range.to } }, _sum: { amountMinor: true }, _count: { _all: true } }),
    db.subscriptionTransaction.aggregate({ where: { ...success, paidAt: { gte: monthAgo } }, _sum: { amountMinor: true } }),
    db.subscriptionTransaction.aggregate({ where: { ...success, paidAt: { gte: quarterAgo } }, _sum: { amountMinor: true } }),
    db.subscriptionTransaction.aggregate({ where: { ...success, paidAt: { gte: yearAgo } }, _sum: { amountMinor: true } }),
    db.subscriptionTransaction.count({ where: { status: "FAILED", createdAt: { gte: range.from, lte: range.to } } }),
    db.subscription.findMany({ where: { status: { in: ["ACTIVE", "PAST_DUE"] } }, select: { amountMinor: true, interval: true } }),
    db.order.aggregate({ where: { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] }, paidAt: { gte: range.from, lte: range.to } }, _sum: { totalMinor: true } }),
    db.auditLog.findMany({ where: { actorType: { in: ["platform_user", "system"] } }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.$queryRaw<{ day: Date; amount: bigint }[]>`
      SELECT date_trunc('day', "paidAt") as day, SUM("amountMinor")::bigint as amount FROM "SubscriptionTransaction"
      WHERE status = 'SUCCESS' AND "paidAt" BETWEEN ${range.from} AND ${range.to} GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT date_trunc('day', "createdAt") as day, COUNT(*)::bigint as count FROM "Tenant"
      WHERE "deletedAt" IS NULL AND "createdAt" BETWEEN ${range.from} AND ${range.to} GROUP BY 1 ORDER BY 1`,
    db.subscriptionTransaction.groupBy({ by: ["kind", "status"], where: { createdAt: { gte: range.from, lte: range.to } }, _count: { _all: true } }),
  ]);

  // Monthly recurring revenue: normalise every live subscription to a monthly amount.
  const mrr = activeSubs.reduce((s, sub) => s + (sub.interval === "MONTHLY" ? sub.amountMinor : sub.interval === "QUARTERLY" ? sub.amountMinor / 3 : sub.amountMinor / 12), 0);

  const ts = Object.fromEntries(tenantStatus.map((t) => [t.status, t._count._all])) as Record<string, number>;
  const ls = Object.fromEntries(licenseStatus.map((t) => [t.status, t._count._all])) as Record<string, number>;

  const revenueSeries: { date: string; revenue: number; vendors: number }[] = [];
  let cumulativeVendors = await db.tenant.count({ where: { deletedAt: null, createdAt: { lt: range.from } } });
  const revByDay = new Map(revenueDaily.map((x) => [new Date(x.day).toISOString().slice(0, 10), Number(x.amount)]));
  const vendorsByDay = new Map(vendorDaily.map((x) => [new Date(x.day).toISOString().slice(0, 10), Number(x.count)]));
  for (const key of dayKeys(range.from, range.to)) {
    cumulativeVendors += vendorsByDay.get(key) ?? 0;
    revenueSeries.push({ date: key, revenue: revByDay.get(key) ?? 0, vendors: cumulativeVendors });
  }

  const renewalStats = { success: 0, failed: 0 };
  for (const r of renewals) {
    if (r.kind !== "renewal") continue;
    if (r.status === "SUCCESS") renewalStats.success += r._count._all;
    if (r.status === "FAILED") renewalStats.failed += r._count._all;
  }

  return {
    vendors: {
      total: Object.values(ts).reduce((a, b) => a + b, 0),
      active: ts.ACTIVE ?? 0,
      pending: ts.PENDING ?? 0,
      suspended: ts.SUSPENDED ?? 0,
      deactivated: ts.DEACTIVATED ?? 0,
    },
    licenses: { active: (ls.ACTIVE ?? 0), trial: ls.TRIAL ?? 0, grace: ls.GRACE_PERIOD ?? 0, expired: ls.EXPIRED ?? 0, suspended: ls.SUSPENDED ?? 0 },
    customers,
    products,
    orders,
    revenue: {
      rangeMinor: revRange._sum.amountMinor ?? 0,
      rangeCount: revRange._count._all,
      last30Minor: rev30._sum.amountMinor ?? 0,
      last90Minor: rev90._sum.amountMinor ?? 0,
      last365Minor: rev365._sum.amountMinor ?? 0,
      mrrMinor: Math.round(mrr),
      arrMinor: Math.round(mrr * 12),
    },
    paymentFailures: failures,
    renewals: renewalStats,
    vendorGmvMinor: gmv._sum.totalMinor ?? 0,
    recentActivity,
    revenueSeries,
  };
}

export async function platformAlerts() {
  const soon = new Date(Date.now() + 7 * 86_400_000);
  const [pending, grace, expiringSoon, failed24h, openTickets, newLeads] = await Promise.all([
    db.tenant.count({ where: { status: "PENDING", deletedAt: null } }),
    db.license.count({ where: { status: "GRACE_PERIOD" } }),
    db.license.count({ where: { status: { in: ["ACTIVE", "TRIAL"] }, expiresAt: { lte: soon, gt: new Date() } } }),
    db.subscriptionTransaction.count({ where: { status: "FAILED", createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "PENDING"] } } }),
    db.demoRequest.count({ where: { status: "NEW" } }),
  ]);
  const alerts: { tone: "warning" | "danger" | "info"; title: string; href: string }[] = [];
  if (pending) alerts.push({ tone: "info", title: `${pending} vendor${pending > 1 ? "s" : ""} awaiting approval`, href: "/admin/vendors?status=PENDING" });
  if (grace) alerts.push({ tone: "warning", title: `${grace} store${grace > 1 ? "s" : ""} in grace period`, href: "/admin/licenses?status=GRACE_PERIOD" });
  if (expiringSoon) alerts.push({ tone: "info", title: `${expiringSoon} license${expiringSoon > 1 ? "s" : ""} expire within 7 days`, href: "/admin/licenses" });
  if (failed24h) alerts.push({ tone: "danger", title: `${failed24h} failed subscription payment${failed24h > 1 ? "s" : ""} in 24h`, href: "/admin/billing?status=FAILED" });
  if (newLeads) alerts.push({ tone: "info", title: `${newLeads} new demo request${newLeads > 1 ? "s" : ""} from the website`, href: "/admin/demo-requests?status=NEW" });
  if (openTickets) alerts.push({ tone: "info", title: `${openTickets} open support request${openTickets > 1 ? "s" : ""}`, href: "/admin/support" });
  return alerts;
}
