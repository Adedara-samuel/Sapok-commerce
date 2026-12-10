import { requireVendor } from "@/server/auth/vendor";
import { listOrders } from "@/server/orders/service";
import { pageParam, withParams } from "@/lib/url";
import { OrdersView, type OrdersSP } from "./view";

export const metadata = { title: "Orders" };

const ymd = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export default async function OrdersPage({ searchParams }: { searchParams: Promise<OrdersSP> }) {
  const ctx = await requireVendor("orders.view");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const { rows, total, pageSize } = await listOrders(ctx.tenant.id, { search: sp.q, status: sp.status, payment: sp.payment, from: ymd(sp.from), to: ymd(sp.to), page });
  return (
    <OrdersView
      base="/vendor"
      sp={sp}
      page={page}
      total={total}
      pageSize={pageSize}
      exportHref={withParams("/vendor/orders/export", sp, { page: null })}
      rows={rows.map((o) => ({ id: o.id, orderNumber: o.orderNumber, placedAt: o.placedAt, customerName: o.customer.name, customerEmail: o.customer.email, status: o.status, paymentStatus: o.paymentStatus, fulfilment: o.fulfilment, itemCount: o._count.items, totalMinor: o.totalMinor, currency: o.currency }))}
    />
  );
}
