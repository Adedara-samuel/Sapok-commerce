import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { loadStore } from "@/server/storefront/context";
import { confirmOrderPayment } from "@/server/storefront/checkout";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { sfHref } from "@/components/storefront/theme-vars";
import { RetryPayment } from "@/components/storefront/retry-payment";

export const metadata = { title: "Order status", robots: { index: false } };

/**
 * Paystack redirects the shopper here. The redirect itself proves nothing:
 * the payment is verified with Paystack on the server (idempotently; the
 * webhook may already have done it) before the order is shown as confirmed.
 */
export default async function CheckoutCompletePage({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const { site } = await params;
  const sp = await searchParams;
  const load = await loadStore(site);
  if (load.kind !== "ok") notFound();
  const { ctx, tenantId } = load;
  const href = (p: string) => sfHref(ctx.basePath, p, ctx.isDraft);
  const reference = (sp.reference ?? sp.trxref ?? "").slice(0, 100);
  const payment = reference ? await db.payment.findUnique({ where: { reference }, include: { order: true } }) : null;
  // Only the shopper who owns the order (or anyone with the reference on this store) sees the summary; nothing sensitive is shown.
  if (!payment || payment.tenantId !== tenantId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="sf-h text-2xl">We couldn&apos;t find that payment</h1>
        <Link href={href("/account/orders")} className="sf-btn mt-6">View my orders</Link>
      </div>
    );
  }
  let state: "paid" | "pending" | "failed" = "pending";
  try {
    const r = await confirmOrderPayment(tenantId, reference);
    const fresh = await db.payment.findUnique({ where: { reference } });
    state = fresh?.status === "SUCCESS" ? "paid" : fresh?.status === "PENDING" ? "pending" : "failed";
    void r;
  } catch {
    state = "pending";
  }
  const order = await db.order.findUnique({ where: { id: payment.orderId } });
  if (!order) notFound();
  const canRetry = state === "failed" && order.status === "PENDING_PAYMENT" && (!order.reservationExpiresAt || order.reservationExpiresAt > new Date());

  const Icon = state === "paid" ? CheckCircle2 : state === "pending" ? Clock : XCircle;
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <Icon className="mx-auto size-14" style={{ color: state === "failed" ? "#dc2626" : "var(--s-primary)" }} />
      {state === "paid" ? (
        <>
          <h1 className="sf-h mt-5 text-3xl">Thank you for your order!</h1>
          <p className="sf-muted mt-3">
            Order <strong style={{ color: "var(--s-text)" }}>{order.orderNumber}</strong> is confirmed. We&apos;ve emailed your receipt for {formatMoney(order.totalMinor, order.currency)}.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={href(`/track/${order.trackingToken}`)} className="sf-btn">Track your order</Link>
            <Link href={href("/shop")} className="sf-btn sf-btn-outline">Continue shopping</Link>
          </div>
        </>
      ) : state === "pending" ? (
        <>
          <h1 className="sf-h mt-5 text-3xl">Confirming your payment</h1>
          <p className="sf-muted mt-3">We&apos;re waiting for Paystack to confirm payment for order {order.orderNumber}. This usually takes a moment; you&apos;ll get an email as soon as it&apos;s confirmed. Please don&apos;t pay again.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={href(`/account/orders/${order.orderNumber}`)} className="sf-btn">View order</Link>
          </div>
        </>
      ) : (
        <>
          <h1 className="sf-h mt-5 text-3xl">Payment not completed</h1>
          <p className="sf-muted mt-3">Your payment for order {order.orderNumber} didn&apos;t go through, so you haven&apos;t been charged.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {canRetry ? <RetryPayment orderNumber={order.orderNumber} /> : <Link href={href("/cart")} className="sf-btn">Back to cart</Link>}
          </div>
          {!canRetry && <p className="sf-muted mt-4 text-sm">The items are no longer reserved. Add them to your cart again to reorder.</p>}
        </>
      )}
    </div>
  );
}
