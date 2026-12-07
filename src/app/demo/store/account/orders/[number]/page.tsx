import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/utils";
import { OrderView } from "@/components/storefront/order-view";
import { RetryPayment } from "@/components/storefront/retry-payment";
import { demoOrderDetail } from "@/server/demo/views";
import { demoStore } from "../../../context";

export default async function DemoOrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { s, href } = await demoStore("/account");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login");
  const o = s.orders.find((x) => x.orderNumber === decodeURIComponent(number) && x.customerId === "c-chioma");
  if (!o) notFound();
  const d = demoOrderDetail(s, o);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link href={href("/account")} className="sf-muted text-sm hover:underline">← All orders</Link>
      <div className="mb-8 mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="sf-h text-3xl">Order {d.orderNumber}</h1>
          <p className="sf-muted mt-1 text-sm">
            Placed {formatDateTime(d.placedAt)} · {ORDER_STATUS_LABEL[d.status]}
          </p>
        </div>
        {d.status === "PENDING_PAYMENT" && <RetryPayment orderNumber={d.orderNumber} />}
      </div>
      <OrderView order={d} />
    </div>
  );
}
