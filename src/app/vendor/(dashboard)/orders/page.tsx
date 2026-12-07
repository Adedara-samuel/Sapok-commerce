import Link from "next/link";
import { Download, ShoppingBag } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { listOrders } from "@/server/orders/service";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { PAYMENT_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { pageParam, withParams } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { DateRangeFilter, FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export const metadata = { title: "Orders" };

type SP = { q?: string; status?: string; payment?: string; from?: string; to?: string; page?: string };
const ymd = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function OrdersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await requireVendor("orders.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listOrders(ctx.tenant.id, { search: sp.q, status: sp.status, payment: sp.payment, from: ymd(sp.from), to: ymd(sp.to), page });
  const filtered = Boolean(sp.q || sp.from || (sp.status && sp.status !== "all") || (sp.payment && sp.payment !== "all"));
  const exportHref = withParams("/vendor/orders/export", sp, { page: null });

  return (
    <>
      <PageHeader
        title="Orders"
        description="Paid orders are confirmed automatically once Paystack verifies the payment."
        actions={
          <Button variant="secondary" asChild>
            <a href={exportHref} download>
              <Download /> Export CSV
            </a>
          </Button>
        }
      />
      <Card>
        <FilterBar>
          <SearchFilter placeholder="Order number, customer name or email" />
          <SelectFilter
            param="status"
            label="Status"
            options={[{ value: "all", label: "All orders" }, { value: "open", label: "To fulfil" }, ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] }))]}
          />
          <SelectFilter param="payment" label="Payment" options={[{ value: "all", label: "Any payment" }, ...Object.entries(PAYMENT_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
          <DateRangeFilter align="start" />
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={filtered ? "No orders match" : "No orders yet"}
            description={filtered ? "Try a different filter or date range." : "When customers buy from your store, their orders appear here."}
            action={
              filtered ? (
                <Button variant="secondary" asChild>
                  <Link href="/vendor/orders">Clear filters</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Order</TH>
                  <TH>Customer</TH>
                  <TH>Status</TH>
                  <TH>Payment</TH>
                  <TH>Fulfilment</TH>
                  <TH className="text-right">Total</TH>
                </tr>
              </THead>
              <tbody>
                {rows.map((o) => {
                  const ps = statusOf(PAYMENT_STATUS, o.paymentStatus);
                  const s = o.status as OrderStatusKey;
                  return (
                    <TR key={o.id}>
                      <TD>
                        <Link href={`/vendor/orders/${o.id}`} className="font-medium text-ink hover:underline">
                          {o.orderNumber}
                        </Link>
                        <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                      </TD>
                      <TD>
                        <div className="text-ink">{o.customer.name}</div>
                        <div className="text-xs text-muted">{o.customer.email}</div>
                      </TD>
                      <TD>
                        <Badge tone={ORDER_STATUS_TONE[s]} dot>
                          {ORDER_STATUS_LABEL[s]}
                        </Badge>
                      </TD>
                      <TD>
                        <Badge tone={ps.tone}>{ps.label}</Badge>
                      </TD>
                      <TD className="text-ink-2">
                        {o.fulfilment === "PICKUP" ? "Pickup" : "Delivery"}
                        <span className="text-muted"> · {o._count.items} item{o._count.items === 1 ? "" : "s"}</span>
                      </TD>
                      <TD className="tabular text-right font-medium">{formatMoney(o.totalMinor, o.currency)}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams("/vendor/orders", sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
