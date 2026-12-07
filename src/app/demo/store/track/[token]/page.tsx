import { notFound } from "next/navigation";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { OrderView } from "@/components/storefront/order-view";
import { demoOrderDetail } from "@/server/demo/views";
import { demoStore } from "../../context";

export const metadata = { title: "Order tracking" };

export default async function DemoTrackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { s } = await demoStore("/track");
  const o = s.orders.find((x) => x.trackingToken === decodeURIComponent(token));
  if (!o) notFound();
  const d = demoOrderDetail(s, o);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="sf-h text-3xl">Order {d.orderNumber}</h1>
      <p className="sf-muted mb-8 mt-1 text-sm">
        Status: <strong style={{ color: "var(--s-text)" }}>{ORDER_STATUS_LABEL[d.status]}</strong>
      </p>
      <OrderView order={d} showAddress={false} />
    </div>
  );
}
