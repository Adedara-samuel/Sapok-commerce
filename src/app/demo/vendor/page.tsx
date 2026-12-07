import Link from "next/link";
import { ShoppingBag, Truck, Users, Wallet } from "lucide-react";
import { requireDemo } from "../gate";
import { available } from "@/server/demo/state";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { dayKeys } from "@/lib/range";
import { Badge, Card, CardBody, CardHeader, PageHeader, StatCard } from "@/components/ui/primitives";
import { BarList, TrendChart } from "@/components/app/charts";

export const metadata = { title: "Dashboard" };

export default async function DemoVendorDashboard() {
  const s = await requireDemo("/demo/vendor", "vendor");
  const paid = s.orders.filter((o) => o.paid);
  const since = Date.now() - 30 * 86_400_000;
  const recent = paid.filter((o) => new Date(o.placedAt).getTime() >= since);
  const sales = recent.reduce((t, o) => t + o.totalMinor, 0);
  const today = new Date();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 29));
  const series = dayKeys(from, today).map((d) => ({ date: d, value: recent.filter((o) => o.placedAt.slice(0, 10) === d).reduce((t, o) => t + o.totalMinor, 0) }));
  const toFulfil = s.orders.filter((o) => ["CONFIRMED", "PROCESSING", "PACKAGED"].includes(o.status)).length;
  const inDelivery = s.orders.filter((o) => ["DISPATCHED", "IN_TRANSIT"].includes(o.status)).length;
  const byProduct = new Map<string, { name: string; value: number; units: number }>();
  for (const o of recent) for (const it of o.items) {
    const e = byProduct.get(it.productId) ?? { name: it.name, value: 0, units: 0 };
    e.value += it.unitPriceMinor * it.quantity;
    e.units += it.quantity;
    byProduct.set(it.productId, e);
  }
  const top = [...byProduct.values()].sort((a, b) => b.value - a.value).slice(0, 5);
  const low = s.products.filter((p) => p.status === "ACTIVE").flatMap((p) => p.variants.map((v) => ({ p, v, a: available(v) }))).filter((x) => x.a <= x.v.lowStockThreshold).slice(0, 6);

  return (
    <>
      <PageHeader title="Welcome back, Tunde" description="SAPOK FASHION · demo data. Try processing an order, editing a product or switching the store template." />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales (30 days)" value={formatMoney(sales, "NGN")} icon={Wallet} hint={`${recent.length} paid orders`} />
        <StatCard label="To fulfil" value={toFulfil.toLocaleString()} icon={ShoppingBag} href="/demo/vendor/orders" />
        <StatCard label="Out for delivery" value={inDelivery.toLocaleString()} icon={Truck} href="/demo/vendor/orders" />
        <StatCard label="Customers" value={s.customers.length.toLocaleString()} icon={Users} href="/demo/vendor/customers" />
      </section>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <TrendChart title="Sales" description="Paid orders per day · last 30 days" data={series} format={{ kind: "money", currency: "NGN" }} />
        </div>
        <Card>
          <CardHeader title="Top products" />
          <CardBody>
            <BarList items={top.map((t) => ({ label: t.name, value: t.value, hint: `${t.units} sold` }))} format={{ kind: "money", currency: "NGN" }} />
          </CardBody>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent orders" actions={<Link href="/demo/vendor/orders" className="text-[13px] font-medium text-brand hover:underline">All orders</Link>} />
          <ul className="divide-y divide-line">
            {s.orders.slice(0, 6).map((o) => (
              <li key={o.id}>
                <Link href={`/demo/vendor/orders/${o.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-surface-2">
                  <div>
                    <div className="text-sm font-medium text-ink">
                      {o.orderNumber} <span className="font-normal text-muted">· {s.customers.find((c) => c.id === o.customerId)?.name}</span>
                    </div>
                    <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Badge>
                    <span className="tabular w-24 text-right text-sm font-medium">{formatMoney(o.totalMinor, "NGN")}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Low stock" />
          {low.length === 0 ? (
            <CardBody className="text-sm text-muted">Everything is well stocked.</CardBody>
          ) : (
            <ul className="divide-y divide-line">
              {low.map(({ p, v, a }) => (
                <li key={v.id}>
                  <Link href={`/demo/vendor/products/${p.id}`} className="flex justify-between gap-3 px-5 py-2.5 text-sm hover:bg-surface-2">
                    <span className="truncate text-ink">
                      {p.name}
                      {v.title !== "Default" && <span className="text-muted"> · {v.title}</span>}
                    </span>
                    <span className={`tabular shrink-0 font-medium ${a === 0 ? "text-danger-strong" : "text-warning"}`}>{a === 0 ? "Out" : `${a} left`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
