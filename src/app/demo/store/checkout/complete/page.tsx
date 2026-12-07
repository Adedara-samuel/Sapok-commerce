import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, XCircle } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { RetryPayment } from "@/components/storefront/retry-payment";
import { demoStore } from "../../context";

export const metadata = { title: "Order status" };

export default async function DemoCompletePage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: orderNumber = "" } = await searchParams;
  const { s, href } = await demoStore("/checkout");
  const o = s.orders.find((x) => x.orderNumber === orderNumber);
  if (!o) notFound();
  const paid = o.paid;
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      {paid ? <CheckCircle2 className="mx-auto size-14" style={{ color: "var(--s-primary)" }} /> : <XCircle className="mx-auto size-14 text-red-600" />}
      <h1 className="sf-h mt-5 text-3xl">{paid ? "Thank you for your order!" : "Payment not completed"}</h1>
      <p className="sf-muted mt-3">
        {paid ? (
          <>
            Order <strong style={{ color: "var(--s-text)" }}>{o.orderNumber}</strong> for {formatMoney(o.totalMinor, "NGN")} is confirmed. Switch to the store owner view to process it.
          </>
        ) : (
          <>The simulated payment for order {o.orderNumber} was declined. The items stay reserved for you.</>
        )}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {paid ? (
          <>
            <Link href={href(`/track/${o.trackingToken}`)} className="sf-btn">Track order</Link>
            <Link href="/demo" className="sf-btn sf-btn-outline">Switch to store owner</Link>
          </>
        ) : (
          <RetryPayment orderNumber={o.orderNumber} />
        )}
      </div>
    </div>
  );
}
