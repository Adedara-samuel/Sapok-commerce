import { requireDemo } from "../../gate";
import { formatMoney } from "@/lib/money";
import { Avatar, Card, PageHeader } from "@/components/ui/primitives";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata = { title: "Customers" };

export default async function DemoCustomersPage() {
  const s = await requireDemo("/demo/vendor/customers", "vendor");
  return (
    <>
      <PageHeader title="Customers" description="Sample shoppers. In a real store, each customer's addresses, orders and notes are here." />
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Customer</TH>
              <TH>Location</TH>
              <TH className="text-right">Paid orders</TH>
              <TH className="text-right">Total spent</TH>
            </tr>
          </THead>
          <tbody>
            {s.customers.map((c) => {
              const paid = s.orders.filter((o) => o.customerId === c.id && o.paid);
              return (
                <TR key={c.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} size={32} />
                      <div>
                        <div className="font-medium text-ink">{c.name}</div>
                        <div className="text-xs text-muted">{c.email}</div>
                      </div>
                    </div>
                  </TD>
                  <TD className="text-ink-2">{c.city}, {c.state}</TD>
                  <TD className="tabular text-right">{paid.length}</TD>
                  <TD className="tabular text-right font-medium">{formatMoney(paid.reduce((t, o) => t + o.totalMinor, 0), "NGN")}</TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
