import { CreditCard } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listPlans } from "@/server/billing/plans";
import { effectivePrice } from "@/server/billing/subscriptions";
import { getTenantEntitlements, getUsage } from "@/server/entitlements/service";
import { integrations } from "@/server/env";
import { db } from "@/server/db";
import { ENTITLEMENTS, formatLimit, resolveEntitlements } from "@/lib/entitlements";
import { INTERVAL_LABEL, INTERVAL_SHORT, LICENSE_LABEL } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { LICENSE_TONE, TXN_STATUS, statusOf } from "@/lib/status";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, KeyValue, Notice, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { PlanPicker, type PlanCard } from "./checkout";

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
  const paymentsReady = integrations().paystackPlatform;

  const cards: PlanCard[] = plans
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
            const eff = effectivePrice(x);
            const setup = priorPaid === 0 && p.setupFeeMinor > 0 ? `+ ${formatMoney(p.setupFeeMinor, p.currency)} one-time setup` : null;
            return { interval: x.interval, amountLabel: `${formatMoney(eff, p.currency)}${INTERVAL_SHORT[x.interval]}`, noteLabel: eff !== x.amountMinor ? `Promo · usually ${formatMoney(x.amountMinor, p.currency)}${setup ? ` · ${setup}` : ""}` : setup };
          }),
        features: ENTITLEMENTS.filter((d) => e[d.key].enabled).map((d) => (d.kind === "limit" ? `${formatLimit(e[d.key], "unit" in d ? d.unit : "")}` : d.label)),
      };
    });

  return (
    <>
      <PageHeader title="Plan & billing" description="Your SAPOK COMMERCE subscription. Payments are processed securely by Paystack." />
      {!paymentsReady && (
        <Notice tone="warning" title="Online subscription payments aren't available right now" className="mb-6">
          Contact SAPOK support to renew or change your plan.
        </Notice>
      )}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader title="Current subscription" />
          <CardBody>
            <KeyValue
              items={[
                { label: "Plan", value: subscription?.plan.name ?? plans.find((p) => p.id === currentPlanId)?.name ?? "—" },
                { label: "License", value: license ? <Badge tone={LICENSE_TONE[license.status]}>{LICENSE_LABEL[license.status]}</Badge> : "—" },
                { label: license?.status === "TRIAL" ? "Trial ends" : "Renews / expires", value: license?.expiresAt ? formatDate(license.expiresAt) : "—" },
                ...(license?.graceEndsAt && license.status === "GRACE_PERIOD" ? [{ label: "Grace period ends", value: formatDate(license.graceEndsAt) }] : []),
                ...(subscription ? [{ label: "Billing", value: `${formatMoney(subscription.amountMinor, subscription.currency)} ${INTERVAL_LABEL[subscription.interval].toLowerCase()}` }] : []),
                ...(subscription?.cardLast4 ? [{ label: "Saved card", value: `${subscription.cardBrand ?? "Card"} •••• ${subscription.cardLast4} · used for automatic renewals` }] : []),
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Usage" />
          <CardBody className="flex flex-col gap-4 text-sm">
            {[
              { label: "Products", used: products, v: ents["products.max"] },
              { label: "Staff seats", used: staff, v: ents["staff.max"] },
            ].map((u) => {
              const max = u.v.limit != null && u.v.limit >= 0 ? u.v.limit : null;
              const pct = max ? Math.min(100, Math.round((u.used / Math.max(max, 1)) * 100)) : 0;
              return (
                <div key={u.label}>
                  <div className="flex justify-between">
                    <span className="text-ink-2">{u.label}</span>
                    <span className="tabular font-medium text-ink">
                      {u.used.toLocaleString()} / {formatLimit(u.v)}
                    </span>
                  </div>
                  {max != null && (
                    <div className="mt-1.5 h-1.5 rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${u.label} used`}>
                      <div className={`h-full rounded-full ${pct >= 90 ? "bg-danger-strong" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <section className="mt-8">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Plans</h2>
        <PlanPicker plans={cards} paymentsReady={paymentsReady} />
      </section>

      <Card className="mt-8">
        <CardHeader title="Payment history" />
        {txns.length === 0 ? (
          <CardBody className="flex items-center gap-2 text-sm text-muted">
            <CreditCard className="size-4" /> No payments yet.
          </CardBody>
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Date</TH>
                <TH>Plan</TH>
                <TH>Status</TH>
                <TH>Receipt</TH>
                <TH className="text-right">Amount</TH>
              </tr>
            </THead>
            <tbody>
              {txns.map((x) => {
                const s = statusOf(TXN_STATUS, x.status);
                return (
                  <TR key={x.id}>
                    <TD className="whitespace-nowrap text-muted">{formatDateTime(x.paidAt ?? x.createdAt)}</TD>
                    <TD>
                      {x.subscription.plan.name} · {INTERVAL_LABEL[x.subscription.interval]}
                      {x.periodEnd && <div className="text-xs text-muted">Covers until {formatDate(x.periodEnd)}</div>}
                    </TD>
                    <TD>
                      <Badge tone={s.tone}>{s.label}</Badge>
                      {x.failureReason && <div className="text-xs text-muted">{x.failureReason}</div>}
                    </TD>
                    <TD className="font-mono text-xs">{x.receiptNumber ?? "—"}</TD>
                    <TD className="tabular text-right font-medium">{formatMoney(x.amountMinor, x.currency)}</TD>
                  </TR>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
