import Link from "next/link";
import { AlertTriangle, Building2, CalendarCheck, CircleAlert, Info, KeyRound, LifeBuoy, Package, Plus, Receipt, ShoppingBag, Sparkles, Users } from "lucide-react";
import { OjaMark } from "@/components/app/brand";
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
  const user = await requirePlatformUser();
  const range = parseRange(await searchParams, 30);
  const [o, alerts] = await Promise.all([platformOverview(range), platformAlerts()]);
  const currency = "NGN";
  const hour = Number(new Intl.DateTimeFormat("en-NG", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en-NG", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Lagos" }).format(new Date());

  return (
    <>
      {/* Oja HQ welcome band: real headline numbers + the jobs staff do most. */}
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#06221c] p-6 text-white shadow-lg sm:p-8">
        <div className="mk-drift pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-[radial-gradient(circle,#14b8a6_0%,transparent_65%)] opacity-60" aria-hidden />
        <div className="mk-drift pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-[radial-gradient(circle,#f97316_0%,transparent_68%)] opacity-25 [animation-delay:-6s]" aria-hidden />
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:22px_22px]" aria-hidden />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-200 ring-1 ring-white/15">
              <OjaMark className="size-4" /> Oja HQ · {today}
            </div>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {greeting}, {user.name.split(" ")[0]}.
            </h1>
            <p className="mt-2 max-w-xl text-sm text-teal-50/75">Subscription revenue earned by SAPOK TECH. Vendor sales are shown separately and are never counted as SAPOK revenue.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {[
                { href: "/admin/vendors/new", label: "Add a vendor", icon: Plus, primary: true },
                { href: "/admin/demo-requests", label: "Demo requests", icon: CalendarCheck },
                { href: "/admin/support", label: "Support", icon: LifeBuoy },
                { href: "/admin/plans", label: "Plans & promo", icon: Sparkles },
              ].map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className={
                    a.primary
                      ? "inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-sm font-semibold text-[#06221c] shadow-sm transition hover:bg-teal-50"
                      : "inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 text-sm font-medium text-white ring-1 ring-white/15 transition hover:bg-white/15"
                  }
                >
                  <a.icon className="size-4" /> {a.label}
                </Link>
              ))}
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3 lg:min-w-[420px]">
            {[
              { k: "MRR", v: formatMoney(o.revenue.mrrMinor, currency, { compact: true }) },
              { k: "Live stores", v: o.vendors.active.toLocaleString() },
              { k: "On trial", v: o.licenses.trial.toLocaleString() },
            ].map((x) => (
              <div key={x.k} className="rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10 backdrop-blur">
                <dt className="text-[11px] font-medium uppercase tracking-wider text-teal-100/70">{x.k}</dt>
                <dd className="tabular mt-1 font-display text-2xl font-bold">{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-ink">Platform overview</h2>
        <DateRangeFilter defaultFrom={range.fromYmd} defaultTo={range.toYmd} />
      </div>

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
