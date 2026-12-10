import { notFound } from "next/navigation";
import { requireVendor } from "@/server/auth/vendor";
import { getCustomerForVendor } from "@/server/customers/service";
import { CustomerDetailView } from "../view";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireVendor("customers.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await getCustomerForVendor(ctx.tenant.id, id);
  if (!d) notFound();
  return (
    <CustomerDetailView
      base="/vendor"
      currency={ctx.tenant.currency}
      canEdit={ctx.access === "full"}
      d={{ ...d, orders: d.orders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, placedAt: o.placedAt, status: o.status, itemCount: o._count.items, totalMinor: o.totalMinor, currency: o.currency })) }}
    />
  );
}
