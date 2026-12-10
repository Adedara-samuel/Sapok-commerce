import { requireVendor } from "@/server/auth/vendor";
import { listPlans } from "@/server/billing/plans";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { integrations } from "@/server/env";
import { db } from "@/server/db";
import { formatLimit } from "@/lib/entitlements";
import { INTERVAL_LABEL, LICENSE_LABEL } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { LICENSE_TONE } from "@/lib/status";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import { BillingView } from "./view";
import { planCards } from "./plan-cards";

export const metadata = { title: "Plan & billing" };

export default async function BillingPage() {
  const ctx = await requireVendor("billing.manage");
  const t = ctx.tenant.id;
  const [plans, ents, products, staff, subscription, txns, priorPaid] = await Promise.all([
    listPlans({ activeOnly: true }),
    getTenantEntitlements(t),
    getUsage(t, "products.max"),
    getUsage(t, "staff.max"),
    db.subscription.findFirst({ where: { tenantId: t, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "PENDING_PAYMENT"] } }, orderBy: { updatedAt: "desc" }, include: { plan: true } }),
    db.subscriptionTransaction.findMany({ where: { tenantId: t }, orderBy: { createdAt: "desc" }, take: 20, include: { subscription: { select: { plan: { select: { name: true } }, interval: true } } } }),
    db.subscriptionTransaction.count({ where: { tenantId: t, status: "SUCCESS", amountMinor: { gt: 0 } } }),
  ]);
  const license = ctx.license;
  const currentPlanId = (await db.license.findUnique({ where: { tenantId: t }, select: { planId: true } }))?.planId ?? subscription?.planId ?? null;
  const limit = (v: { limit?: number | null }) => (v.limit != null && v.limit >= 0 ? v.limit : null);

  return (
    <BillingView
      paymentsReady={integrations().paystackPlatform}
      data={{
        summary: [
          { label: "Plan", value: subscription?.plan.name ?? plans.find((p) => p.id === currentPlanId)?.name ?? "—" },
          { label: "License", value: license ? <Badge tone={LICENSE_TONE[license.status]}>{LICENSE_LABEL[license.status]}</Badge> : "—" },
          { label: license?.status === "TRIAL" ? "Trial ends" : "Renews / expires", value: license?.expiresAt ? formatDate(license.expiresAt) : "—" },
          ...(license?.graceEndsAt && license.status === "GRACE_PERIOD" ? [{ label: "Grace period ends", value: formatDate(license.graceEndsAt) }] : []),
          ...(subscription ? [{ label: "Billing", value: `${formatMoney(subscription.amountMinor, subscription.currency)} ${INTERVAL_LABEL[subscription.interval].toLowerCase()}` }] : []),
          ...(subscription?.cardLast4 ? [{ label: "Saved card", value: `${subscription.cardBrand ?? "Card"} •••• ${subscription.cardLast4} · used for automatic renewals` }] : []),
        ],
        usage: [
          { label: "Products", used: products, max: limit(ents["products.max"]), limitLabel: formatLimit(ents["products.max"]) },
          { label: "Staff seats", used: staff, max: limit(ents["staff.max"]), limitLabel: formatLimit(ents["staff.max"]) },
        ],
        plans: planCards(plans, currentPlanId, priorPaid === 0),
        txns: txns.map((x) => ({ id: x.id, at: x.paidAt ?? x.createdAt, plan: `${x.subscription.plan.name} · ${INTERVAL_LABEL[x.subscription.interval]}`, periodNote: x.periodEnd ? `Covers until ${formatDate(x.periodEnd)}` : null, status: x.status, failureReason: x.failureReason, receiptNumber: x.receiptNumber, amountMinor: x.amountMinor, currency: x.currency })),
      }}
    />
  );
}
