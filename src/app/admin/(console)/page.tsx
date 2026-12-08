import Link from "next/link";
import { AlertTriangle, Building2, CircleAlert, Info, KeyRound, Package, Receipt, ShoppingBag, Users } from "lucide-react";
import { requirePlatformUser } from "@/server/auth/platform";
import { platformAlerts, platformOverview } from "@/server/analytics/platform";
import { parseRange } from "@/lib/range";
import { formatMoney } from "@/lib/money";
import { formatDateTime, pluralize } from "@/lib/utils";
import { auditActor, auditSummary } from "@/lib/status";
import { Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/primitives";
import { TrendChart } from "@/components/app/charts";
import { DateRangeFilter } from "@/components/app/filters";

export const metadata = { title: "Dashboard" };

const ALERT_ICON = { danger: CircleAlert, warning: AlertTriangle, info: Info } as const;
const ALERT_TONE = { danger: "text-danger-strong", warning: "text-warning", info: "text-info" } as const;

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requirePlatformUser();
  const range = parseRange(await searchParams, 30);
  const [o, alerts] = await Promise.all([platformOverview(range), platformAlerts()]);
  const currency = "NGN";

  return (
    <>
      <PageHeader
        title="Platform overview"
        description="Subscription revenue earned by SAPOK TECH. Vendor sales are shown separately and are never counted as SAPOK revenue."
        actions={<DateRangeFilter defaultFrom={range.fromYmd} defaultTo={range.toYmd} />}
      />

      {alerts.length > 0 && (
        <Card className="mb-6">
          <ul className="divide-y divide-line">
            {alerts.map((a) => {
              const Icon = ALERT_ICON[a.tone];
              return (
                <li key={a.title}>
                  <Link href={a.href} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-surface-2">
                    <Icon className={`size-4 shrink-0 ${ALERT_TONE[a.tone]}`} aria-hidden />
                    <span className="flex-1 text-ink">{a.title}</span>
                    <span className="text-[13px] font-medium text-brand">Review</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <section aria-label="Subscription revenue" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Revenue in range" value={formatMoney(o.revenue.rangeMinor, currency)} hint={pluralize(o.revenue.rangeCount, "payment")} icon={Receipt} href="/admin/billing" />
        <StatCard label="MRR" value={formatMoney(o.revenue.mrrMinor, currency)} hint={`ARR ${formatMoney(o.revenue.arrMinor, currency, { compact: true })}`} />
        <StatCard label="Last 90 days" value={formatMoney(o.revenue.last90Minor, currency)} hint={`12 mo ${formatMoney(o.revenue.last365Minor, currency, { compact: true })}`} />
        <StatCard label="Failed payments" value={o.paymentFailures.toLocaleString()} hint={`Renewals ${o.renewals.success} ok · ${o.renewals.failed} failed`} href="/admin/billing?status=FAILED" />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TrendChart
            title="Subscription revenue"
            description={`Daily successful subscription payments · ${range.days} days`}
            data={o.revenueSeries.map((d) => ({ date: d.date, value: d.revenue }))}
            format={{ kind: "money", currency }}
            emptyText="No subscription payments in this period."
          />
        </div>
        <Card>
          <CardHeader title="Licenses" description="Current status of every store license" />
          <CardBody className="grid grid-cols-2 gap-4">
            {[
              ["Active", o.licenses.active, "ACTIVE"],
              ["Trial", o.licenses.trial, "TRIAL"],
              ["Grace period", o.licenses.grace, "GRACE_PERIOD"],
              ["Expired", o.licenses.expired, "EXPIRED"],
              ["Suspended", o.licenses.suspended, "SUSPENDED"],
            ].map(([label, n, status]) => (
              <Link key={status} href={`/admin/licenses?status=${status}`} className="rounded-lg border border-line px-3 py-2.5 hover:border-line-strong">
                <div className="text-xs text-muted">{label}</div>
                <div className="tabular font-display text-xl font-semibold text-ink">{Number(n).toLocaleString()}</div>
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>

      <section aria-label="Platform activity" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Vendors" value={o.vendors.total.toLocaleString()} hint={`${o.vendors.active} active · ${o.vendors.pending} pending · ${o.vendors.suspended} suspended`} icon={Building2} href="/admin/vendors" />
        <StatCard label="Customers" value={o.customers.toLocaleString()} hint="Registered shopper accounts" icon={Users} />
        <StatCard label="Products" value={o.products.toLocaleString()} hint="Across all stores" icon={Package} />
        <StatCard label="Paid orders" value={o.orders.toLocaleString()} hint="Across all stores" icon={ShoppingBag} />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TrendChart title="Vendors on the platform" description="Cumulative stores, excluding deleted" data={o.revenueSeries.map((d) => ({ date: d.date, value: d.vendors }))} format={{ kind: "count", unit: "stores" }} />
        </div>
        <Card>
          <CardHeader title="Vendor sales (GMV)" description="Paid order value processed by vendors in this range. This money belongs to vendors, not SAPOK." />
          <CardBody>
            <div className="tabular font-display text-2xl font-semibold text-ink">{formatMoney(o.vendorGmvMinor, currency)}</div>
            <p className="mt-2 text-[13px] text-muted">Collected through each vendor&apos;s own Paystack account.</p>
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Recent administrative activity" actions={<Link href="/admin/audit" className="text-[13px] font-medium text-brand hover:underline">Full audit log</Link>} />
        {o.recentActivity.length === 0 ? (
          <CardBody className="text-sm text-muted">No administrative actions recorded yet.</CardBody>
        ) : (
          <ul className="divide-y divide-line">
            {o.recentActivity.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-muted">{a.action}</span>
                  <p className="truncate text-sm text-ink">{auditSummary(a)}</p>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {auditActor(a)} ·{formatDateTime(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
        <KeyRound className="size-3.5" /> All figures come from recorded transactions. Nothing on this page is estimated or simulated.
      </p>
    </>
  );
}
