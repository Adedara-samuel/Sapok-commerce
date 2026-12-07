import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { requireVendor } from "@/server/auth/vendor";
import { confirmSubscriptionPayment } from "@/server/billing/subscriptions";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/primitives";

export const metadata = { title: "Payment result" };

/**
 * Paystack redirects here after checkout. The redirect itself proves nothing:
 * we verify the reference with Paystack on the server (idempotently) and only
 * then show success. The webhook may already have processed it.
 */
export default async function BillingCallbackPage({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const ctx = await requireVendor("billing.manage");
  const sp = await searchParams;
  const reference = (sp.reference ?? sp.trxref ?? "").slice(0, 100);
  const txn = reference ? await db.subscriptionTransaction.findUnique({ where: { reference }, include: { subscription: { include: { plan: true } } } }) : null;

  let state: "success" | "pending" | "failed" | "unknown" = "unknown";
  let message = "We couldn't find that payment.";
  if (txn && txn.tenantId === ctx.tenant.id) {
    try {
      const r = await confirmSubscriptionPayment(reference);
      const status = r.alreadyProcessed ? (await db.subscriptionTransaction.findUnique({ where: { reference } }))?.status : r.status;
      if (status === "SUCCESS") state = "success";
      else if (status === "PENDING") state = "pending";
      else state = "failed";
    } catch {
      state = "pending";
    }
    message = "";
  }
  const fresh = txn ? await db.subscriptionTransaction.findUnique({ where: { reference } }) : null;

  const Icon = state === "success" ? CheckCircle2 : state === "pending" ? Clock : XCircle;
  const tone = state === "success" ? "bg-success-soft text-success" : state === "pending" ? "bg-warning-soft text-warning" : "bg-danger-soft text-danger-strong";

  return (
    <Card className="mx-auto mt-6 max-w-lg">
      <CardBody className="flex flex-col items-center gap-4 py-10 text-center">
        <div className={`grid size-14 place-items-center rounded-full ${tone}`}>
          <Icon className="size-7" />
        </div>
        {state === "success" && fresh && txn ? (
          <>
            <h1 className="font-display text-xl font-semibold text-ink">Payment confirmed</h1>
            <p className="text-sm text-muted">
              {formatMoney(fresh.amountMinor, fresh.currency)} for {txn.subscription.plan.name}. Your plan is active
              {fresh.periodEnd ? ` until ${formatDate(fresh.periodEnd)}` : ""}.
              {fresh.receiptNumber ? ` Receipt ${fresh.receiptNumber}.` : ""}
            </p>
          </>
        ) : state === "pending" ? (
          <>
            <h1 className="font-display text-xl font-semibold text-ink">Payment is being confirmed</h1>
            <p className="text-sm text-muted">Paystack hasn&apos;t confirmed this payment yet. It usually takes a moment. We&apos;ll activate your plan automatically once it&apos;s confirmed; you don&apos;t need to pay again.</p>
          </>
        ) : state === "failed" ? (
          <>
            <h1 className="font-display text-xl font-semibold text-ink">Payment not completed</h1>
            <p className="text-sm text-muted">{fresh?.failureReason ?? "The payment was cancelled or declined."} No money was taken for this attempt.</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-xl font-semibold text-ink">Payment not found</h1>
            <p className="text-sm text-muted">{message}</p>
          </>
        )}
        <div className="flex gap-2 pt-2">
          <Button asChild>
            <Link href="/vendor/billing">Back to billing</Link>
          </Button>
          {state === "success" && (
            <Button asChild variant="secondary">
              <Link href="/vendor">Go to dashboard</Link>
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
