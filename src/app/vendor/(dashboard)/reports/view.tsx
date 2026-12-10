import Link from "next/link";
import { Download, Lock } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, Notice, PageHeader, StatCard } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { BarList, TrendChart } from "@/components/app/charts";
import { DateRangeFilter } from "@/components/app/filters";

export type ReportsData = {
  grossMinor: number;
  refundedMinor: number;
  orders: number;
  averageMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  series: { date: string; revenue: number; orders: number }[];
  advanced: {
    topProducts: { name: string; revenueMinor: number; units: number }[];
    byCategory: { name: string; revenueMinor: number; units: number }[];
    topCustomers: { id: string; name: string; email: string; orders: number; spentMinor: number }[];
    profit: { profitMinor: number; revenueMinor: number; costMinor: number; coveragePct: number } | null;
  } | null;
};

export function ReportsView({ base, range, r, currency: cur, exportHref, canBill }: { base: string; range: { fromYmd: string; toYmd: string }; r: ReportsData; currency: string; exportHref: string | null; canBill: boolean }) {
  const net = r.grossMinor - r.refundedMinor;
  return (
    <>
      <PageHeader
        title="Oja Insights"
        description={`Paid orders from ${range.fromYmd} to ${range.toYmd}.`}
        actions={
          <>
            <DateRangeFilter defaultFrom={range.fromYmd} defaultTo={range.toYmd} />
            {exportHref && (
              <Button variant="secondary" asChild>
                <a href={exportHref} download>
                  <Download /> Export orders
                </a>
              </Button>
            )}
          </>
        }
      />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Gross sales" value={formatMoney(r.grossMinor, cur)} hint={`${r.orders} orders`} />
        <StatCard label="Net after refunds" value={formatMoney(net, cur)} hint={`${formatMoney(r.refundedMinor, cur)} refunded`} />
        <StatCard label="Average order" value={formatMoney(r.averageMinor, cur)} />
        <StatCard label="Discounts given" value={formatMoney(r.discountMinor, cur)} hint={`Delivery ${formatMoney(r.shippingMinor, cur, { compact: true })} · Tax ${formatMoney(r.taxMinor, cur, { compact: true })}`} />
      </section>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <TrendChart title="Sales" description="Paid order value per day" data={r.series.map((d) => ({ date: d.date, value: d.revenue }))} format={{ kind: "money", currency: cur }} emptyText="No paid orders in this period." />
        <TrendChart title="Orders" description="Paid orders per day" data={r.series.map((d) => ({ date: d.date, value: d.orders }))} format={{ kind: "count", unit: "orders" }} emptyText="No paid orders in this period." />
      </div>

      {!r.advanced ? (
        <Notice
          tone="brand"
          className="mt-6"
          title="Unlock product, category, customer and profit reports"
          action={
            canBill ? (
              <Button size="sm" asChild>
                <Link href={`${base}/billing`}>
                  <Lock /> See plans
                </Link>
              </Button>
            ) : undefined
          }
        >
          Advanced analytics is available on higher plans.
        </Notice>
      ) : (
        <>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader title="Top products" />
              <CardBody>
                <BarList items={r.advanced.topProducts.map((p) => ({ label: p.name, value: p.revenueMinor, hint: `${p.units} sold` }))} format={{ kind: "money", currency: cur }} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Sales by category" />
              <CardBody>
                <BarList items={r.advanced.byCategory.map((c) => ({ label: c.name, value: c.revenueMinor, hint: `${c.units} units` }))} format={{ kind: "money", currency: cur }} />
              </CardBody>
            </Card>
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
            <Card>
              <CardHeader title="Top customers" />
              {r.advanced.topCustomers.length === 0 ? (
                <CardBody className="text-sm text-muted">No customers in this period.</CardBody>
              ) : (
                <Table>
                  <THead>
                    <tr>
                      <TH>Customer</TH>
                      <TH className="text-right">Orders</TH>
                      <TH className="text-right">Spent</TH>
                    </tr>
                  </THead>
                  <tbody>
                    {r.advanced.topCustomers.map((c) => (
                      <TR key={c.id}>
                        <TD>
                          <Link href={`${base}/customers/${c.id}`} className="font-medium text-ink hover:underline">
                            {c.name}
                          </Link>
                          <div className="text-xs text-muted">{c.email}</div>
                        </TD>
                        <TD className="tabular text-right">{c.orders}</TD>
                        <TD className="tabular text-right font-medium">{formatMoney(c.spentMinor, cur)}</TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
            <Card>
              <CardHeader title="Gross profit" description="Based on the cost per item you entered on products." />
              <CardBody className="text-sm">
                {r.advanced.profit ? (
                  <div className="flex flex-col gap-2">
                    <div className="tabular font-display text-2xl font-semibold text-ink">{formatMoney(r.advanced.profit.profitMinor, cur)}</div>
                    <div className="text-muted">
                      {formatMoney(r.advanced.profit.revenueMinor, cur)} sales − {formatMoney(r.advanced.profit.costMinor, cur)} cost
                    </div>
                    <div className="text-xs text-muted">Covers {r.advanced.profit.coveragePct}% of sales. Add cost prices to more products for a complete picture.</div>
                  </div>
                ) : (
                  <p className="text-muted">Add a cost per item to your products to see profit here.</p>
                )}
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
