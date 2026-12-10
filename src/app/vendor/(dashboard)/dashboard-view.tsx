import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Package, ShoppingBag, Truck, Users, Wallet } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/primitives";
import { BarList, TrendChart } from "@/components/app/charts";
import { SelectFilter } from "@/components/app/filters";

/** Shared by the real dashboard and the live demo: data in, markup out (no data access here). */
export type DashboardData = {
  totalSalesMinor: number;
  salesChangePct: number | null;
  paidOrders: number;
  ordersChangePct: number | null;
  averageOrderMinor: number;
  pendingOrders: number;
  inDelivery: number;
  customerCount: number;
  series: { date: string; revenue: number }[];
  topProducts: { name: string; revenueMinor: number; units: number }[];
  recentOrders: { id: string; orderNumber: string; customerName: string; placedAt: Date | string; status: string; totalMinor: number; currency: string }[];
  lowStock: { variantId: string; productName: string; title: string; available: number }[];
};

export function DashboardView({ base, firstName, businessName, currency: cur, days, d, checklist }: { base: string; firstName: string; businessName: string; currency: string; days: number; d: DashboardData; checklist: { done: boolean; label: string; href: string }[] }) {
  const remaining = checklist.filter((c) => !c.done).length;
  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description={`${businessName} · sales from your own store, paid into your own Paystack account.`}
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
        <StatCard label="Paid orders" value={d.paidOrders.toLocaleString()} change={d.ordersChangePct} hint={`Avg ${formatMoney(d.averageOrderMinor, cur)}`} icon={ShoppingBag} href={`${base}/orders`} />
        <StatCard label="To fulfil" value={d.pendingOrders.toLocaleString()} hint={`${d.inDelivery} out for delivery`} icon={Truck} href={`${base}/orders?status=open`} />
        <StatCard label="Customers" value={d.customerCount.toLocaleString()} hint="Registered shoppers" icon={Users} href={`${base}/customers`} />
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
          <CardHeader title="Recent orders" actions={<Link href={`${base}/orders`} className="text-[13px] font-medium text-brand hover:underline">All orders</Link>} />
          {d.recentOrders.length === 0 ? (
            <CardBody className="text-sm text-muted">No orders yet. Share your store link to get your first sale.</CardBody>
          ) : (
            <ul className="divide-y divide-line">
              {d.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link href={`${base}/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink">
                        {o.orderNumber} <span className="font-normal text-muted">· {o.customerName}</span>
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
          <CardHeader title="Low stock" actions={<Link href={`${base}/inventory?filter=low`} className="text-[13px] font-medium text-brand hover:underline">Inventory</Link>} />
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
