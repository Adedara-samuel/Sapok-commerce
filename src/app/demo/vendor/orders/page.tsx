import Link from "next/link";
import { requireDemo } from "../../gate";
import { formatMoney } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Orders" };

export default async function DemoOrdersPage() {
  const s = await requireDemo("/demo/vendor/orders", "vendor");
  return (
    <>
      <PageHeader title="Orders" description="Open an order to move it through confirmation, packing, dispatch and delivery." />
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Order</TH>
              <TH>Customer</TH>
              <TH>Status</TH>
              <TH>Payment</TH>
              <TH className="text-right">Total</TH>
            </tr>
          </THead>
          <tbody>
            {s.orders.map((o) => (
              <TR key={o.id}>
                <TD>
                  <Link href={`/demo/vendor/orders/${o.id}`} className="font-medium text-ink hover:underline">{o.orderNumber}</Link>
                  <div className="text-xs text-muted">{formatDateTime(o.placedAt)}</div>
                </TD>
                <TD>{s.customers.find((c) => c.id === o.customerId)?.name}</TD>
                <TD><Badge tone={ORDER_STATUS_TONE[o.status]} dot>{ORDER_STATUS_LABEL[o.status]}</Badge></TD>
                <TD>{o.paid ? <Badge tone="success">Paid</Badge> : <Badge tone="warning">Unpaid</Badge>}</TD>
                <TD className="tabular text-right font-medium">{formatMoney(o.totalMinor, "NGN")}</TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
