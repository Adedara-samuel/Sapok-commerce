import Link from "next/link";
import { Download, ShoppingBag } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, ORDER_STATUS_TONE, type OrderStatusKey } from "@/lib/order-status";
import { PAYMENT_STATUS, statusOf } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";
import { withParams } from "@/lib/url";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, Pagination } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { DateRangeFilter, FilterBar, SearchFilter, SelectFilter } from "@/components/app/filters";

export type OrdersSP = { q?: string; status?: string; payment?: string; from?: string; to?: string; page?: string };
export type OrderListRow = { id: string; orderNumber: string; placedAt: Date | string; customerName: string; customerEmail: string; status: string; paymentStatus: string; fulfilment: string; itemCount: number; totalMinor: number; currency: string };

export function OrdersView({ base, sp, rows, total, page, pageSize, exportHref }: { base: string; sp: OrdersSP; rows: OrderListRow[]; total: number; page: number; pageSize: number; exportHref: string | null }) {
  const filtered = Boolean(sp.q || sp.from || (sp.status && sp.status !== "all") || (sp.payment && sp.payment !== "all"));
  return (
    <>
      <PageHeader
        title="Orders"
        description="Paid orders are confirmed automatically once Paystack verifies the payment."
        actions={
          exportHref ? (
            <Button variant="secondary" asChild>
              <a href={exportHref} download>
                <Download /> Export CSV
              </a>
            </Button>
          ) : undefined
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
                  <Link href={`${base}/orders`}>Clear filters</Link>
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
                        <Link href={`${base}/orders/${o.id}`} className="font-medium text-ink hover:underline">
                          {o.orderNumber}
                        </Link>
                        <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                      </TD>
                      <TD>
                        <div className="text-ink">{o.customerName}</div>
                        <div className="text-xs text-muted">{o.customerEmail}</div>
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
                        <span className="text-muted"> · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}</span>
                      </TD>
                      <TD className="tabular text-right font-medium">{formatMoney(o.totalMinor, o.currency)}</TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={pageSize} total={total} hrefFor={(p) => withParams(`${base}/orders`, sp, { page: p })} />
          </>
        )}
      </Card>
    </>
  );
}
