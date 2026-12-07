import Link from "next/link";
import { notFound } from "next/navigation";
import { storeCustomer } from "@/server/storefront/page-helpers";
import { customerOrder } from "@/server/storefront/account";
import { db } from "@/server/db";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { OrderView } from "@/components/storefront/order-view";
import { RetryPayment } from "@/components/storefront/retry-payment";

export const metadata = { title: "Order", robots: { index: false } };

export default async function CustomerOrderPage({ params }: { params: Promise<{ site: string; number: string }> }) {
  const { site, number } = await params;
  const orderNumber = decodeURIComponent(number).slice(0, 40);
  const { customer, href, tenantId } = await storeCustomer(site, `/account/orders/${orderNumber}`);
  const order = await customerOrder(tenantId, customer.id, orderNumber);
  if (!order) notFound();
  const raw = order.status === "PENDING_PAYMENT" ? await db.order.findFirst({ where: { tenantId, orderNumber }, select: { reservationExpiresAt: true } }) : null;
  const canPay = order.status === "PENDING_PAYMENT" && (!raw?.reservationExpiresAt || raw.reservationExpiresAt > new Date());
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href={href("/account")} className="sf-muted text-sm hover:underline">← All orders</Link>
      <div className="mb-8 mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="sf-h text-3xl">Order {order.orderNumber}</h1>
          <p className="sf-muted mt-1 text-sm">
            Placed {formatDateTime(order.placedAt)} · {ORDER_STATUS_LABEL[order.status]}
          </p>
        </div>
        {canPay && <RetryPayment orderNumber={order.orderNumber} />}
      </div>
      <OrderView order={order} />
    </div>
  );
}
