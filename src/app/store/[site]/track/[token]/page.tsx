import Link from "next/link";
import { openStore } from "@/server/storefront/page-helpers";
import { orderByTrackingToken } from "@/server/storefront/account";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatDate } from "@/lib/utils";
import { OrderView } from "@/components/storefront/order-view";

export const metadata = { title: "Order tracking", robots: { index: false, follow: false } };

export default async function TrackOrderPage({ params }: { params: Promise<{ site: string; token: string }> }) {
  const { site, token } = await params;
  const { tenantId, href } = await openStore(site);
  const order = await orderByTrackingToken(tenantId, decodeURIComponent(token));
  if (!order)
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="sf-h text-2xl">Order not found</h1>
        <p className="sf-muted mt-2 text-sm">Check the link in your confirmation email.</p>
        <Link href={href("/track")} className="sf-btn mt-6">Try again</Link>
      </div>
    );
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="sf-h text-3xl">Order {order.orderNumber}</h1>
      <p className="sf-muted mb-8 mt-1 text-sm">
        Hi {order.customerName}, here&apos;s the latest on your order from {formatDate(order.placedAt)}: <strong style={{ color: "var(--s-text)" }}>{ORDER_STATUS_LABEL[order.status]}</strong>
      </p>
      <OrderView order={order} />
    </div>
  );
}
