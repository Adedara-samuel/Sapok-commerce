import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Package, ShoppingBag, Truck, Users, Wallet } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { vendorDashboard } from "@/server/analytics/vendor";
import { getPaymentConfigSafe } from "@/server/store/settings";
import { db } from "@/server/db";
import { hasPermission } from "@/lib/permissions";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/primitives";
import { BarList, TrendChart } from "@/components/app/charts";
import { SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Dashboard" };

const FALLBACK: [string, string][] = [
  ["orders.view", "/vendor/orders"],
  ["products.view", "/vendor/products"],
  ["customers.view", "/vendor/customers"],
  ["theme.manage", "/vendor/store/templates"],
  ["billing.manage", "/vendor/billing"],
];

export default async function VendorDashboardPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const ctx = await requireVendor();
  if (!hasPermission(ctx.permissions, "dashboard.view")) {
    const next = FALLBACK.find(([p]) => ctx.permissions.includes(p));
    redirect(next?.[1] ?? "/vendor/support");
  }
  const { days: daysRaw } = await searchParams;
  const days = [7, 30, 90].includes(Number(daysRaw)) ? Number(daysRaw) : 30;
  const t = ctx.tenant;
  const [d, payments, store, zones] = await Promise.all([
    vendorDashboard(t.id, days),
    getPaymentConfigSafe(t.id),
    db.store.findUnique({ where: { tenantId: t.id }, select: { logoUrl: true, isOnline: true } }),
    db.deliveryZone.count({ where: { tenantId: t.id, isActive: true } }),
  ]);
  const cur = t.currency;

  const checklist = [
    { done: Boolean(store?.logoUrl), label: "Add your logo and store details", href: "/vendor/settings" },
    { done: d.productCount > 0, label: "Add your first product", href: "/vendor/products/new" },
    { done: zones > 0, label: "Set delivery zones and fees", href: "/vendor/delivery" },
    { done: Boolean(payments?.hasSecret && payments.isEnabled), label: "Connect your Paystack account to get paid", href: "/vendor/payments" },
    { done: Boolean(store?.isOnline), label: "Put your store online", href: "/vendor/settings" },
  ];
  const remaining = checklist.filter((c) => !c.done).length;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${ctx.user.name.split(" ")[0]}`}
        description={`${t.businessName} · sales from your own store, paid into your own Paystack account.`}
        actions={
          <SelectFilter
            param="days"
            label="Period"
            options={[
              { value: "7", label: "Last 7 days" },
              { value: "all", label: "Last 30 days" },
              { value: "90", label: "Last 90 days" },
            ]}
          />
        }
      />

      {remaining > 0 && (
        <Card className="mb-6">
          <CardHeader title="Get your store ready" description={`${checklist.length - remaining} of ${checklist.length} done`} />
          <ul className="divide-y divide-line">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-surface-2">
                  {c.done ? <CheckCircle2 className="size-4 text-success" aria-label="Done" /> : <Circle className="size-4 text-faint" aria-label="To do" />}
                  <span className={c.done ? "flex-1 text-muted line-through" : "flex-1 text-ink"}>{c.label}</span>
                  {!c.done && <ArrowRight className="size-4 text-muted" aria-hidden />}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales" value={formatMoney(d.totalSalesMinor, cur)} change={d.salesChangePct} hint={`vs previous ${days} days`} icon={Wallet} />
        <StatCard label="Paid orders" value={d.paidOrders.toLocaleString()} change={d.ordersChangePct} hint={`Avg ${formatMoney(d.averageOrderMinor, cur)}`} icon={ShoppingBag} href="/vendor/orders" />
        <StatCard label="To fulfil" value={d.pendingOrders.toLocaleString()} hint={`${d.inDelivery} out for delivery`} icon={Truck} href="/vendor/orders?status=open" />
        <StatCard label="Customers" value={d.customerCount.toLocaleString()} hint={`${d.productCount} products`} icon={Users} href="/vendor/customers" />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TrendChart title="Sales" description={`Paid orders per day · last ${days} days`} data={d.series.map((s) => ({ date: s.date, value: s.revenue }))} format={{ kind: "money", currency: cur }} emptyText="No paid orders in this period yet." />
        </div>
        <Card>
          <CardHeader title="Top products" description={`By sales, last ${days} days`} />
          <CardBody>
            <BarList items={d.topProducts.map((p) => ({ label: p.name, value: p.revenueMinor, hint: `${p.units} sold` }))} format={{ kind: "money", currency: cur }} emptyText="Your best sellers will appear here." />
          </CardBody>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent orders" actions={<Link href="/vendor/orders" className="text-[13px] font-medium text-brand hover:underline">All orders</Link>} />
          {d.recentOrders.length === 0 ? (
            <CardBody className="text-sm text-muted">No orders yet. Share your store link to get your first sale.</CardBody>
          ) : (
            <ul className="divide-y divide-line">
              {d.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`/vendor/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink">
                        {o.orderNumber} <span className="font-normal text-muted">· {o.customer.name}</span>
                      </div>
                      <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Badge tone={ORDER_STATUS_TONE[o.status as OrderStatusKey]}>{ORDER_STATUS_LABEL[o.status as OrderStatusKey]}</Badge>
                      <span className="tabular w-24 text-right text-sm font-medium text-ink">{formatMoney(o.totalMinor, o.currency)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="Low stock" actions={<Link href="/vendor/inventory?filter=low" className="text-[13px] font-medium text-brand hover:underline">Inventory</Link>} />
          {d.lowStock.length === 0 ? (
            <CardBody className="flex items-center gap-2 text-sm text-muted">
              <Package className="size-4" /> Everything is well stocked.
            </CardBody>
          ) : (
            <ul className="divide-y divide-line">
              {d.lowStock.map((l) => (
                <li key={l.variantId} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-ink">
                    {l.productName}
                    {l.title !== "Default" && <span className="text-muted"> · {l.title}</span>}
                  </span>
                  <span className={`tabular flex shrink-0 items-center gap-1 font-medium ${l.available <= 0 ? "text-danger-strong" : "text-warning"}`}>
                    <AlertTriangle className="size-3.5" aria-hidden />
                    {l.available <= 0 ? "Out" : `${l.available} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
