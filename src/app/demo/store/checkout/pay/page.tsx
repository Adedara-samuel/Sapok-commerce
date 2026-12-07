import { notFound, redirect } from "next/navigation";
import { CreditCard, FlaskConical } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { demoStore } from "../../context";
import { PayButtons } from "./pay-buttons";

export const metadata = { title: "Payment (simulated)" };

export default async function DemoPayPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order: orderNumber = "" } = await searchParams;
  const { s } = await demoStore("/checkout");
  if (!s.shopperSignedIn) redirect("/demo/store/account/login?next=/checkout");
  const o = s.orders.find((x) => x.orderNumber === orderNumber);
  if (!o) notFound();
  if (o.status !== "PENDING_PAYMENT") redirect(`/demo/store/checkout/complete?order=${encodeURIComponent(o.orderNumber)}`);
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="border p-6 sf-border sf-radius sf-surface">
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900">
          <FlaskConical className="size-4" /> Simulated payment page. No real card or money is involved.
        </div>
        <div className="flex items-center gap-3">
          <CreditCard className="size-6" />
          <div>
            <div className="sf-muted text-sm">Pay SAPOK FASHION</div>
            <div className="sf-h text-2xl">{formatMoney(o.totalMinor, "NGN")}</div>
          </div>
        </div>
        <p className="sf-muted mt-3 text-sm">
          Order {o.orderNumber}. In a real store this step is Paystack&apos;s secure checkout, and the order is confirmed only after the server verifies the payment.
        </p>
        <div className="mt-6">
          <PayButtons orderNumber={o.orderNumber} />
        </div>
      </div>
    </div>
  );
}
