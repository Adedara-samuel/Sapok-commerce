import Link from "next/link";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { confirmDemoPass } from "@/server/marketing/demo-pass";
import { db } from "@/server/db";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/primitives";

export const metadata = { title: "Demo access", robots: { index: false } };

/** Paystack returns here. Access is granted only after server-side verification with Paystack. */
export default async function DemoUnlockCallback({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const sp = await searchParams;
  const reference = (sp.reference ?? sp.trxref ?? "").slice(0, 100);
  let state: "ok" | "pending" | "failed" | "missing" = "missing";
  if (reference.startsWith("DEMO-") && (await db.demoPass.findUnique({ where: { reference }, select: { id: true } }))) {
    try {
      await confirmDemoPass(reference);
      const p = await db.demoPass.findUnique({ where: { reference } });
      state = p?.status === "SUCCESS" ? "ok" : p?.status === "PENDING" ? "pending" : "failed";
    } catch {
      state = "pending";
    }
  }
  const Icon = state === "ok" ? CheckCircle2 : state === "pending" ? Clock : XCircle;
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4">
      <Card className="w-full max-w-md">
        <CardBody className="flex flex-col items-center gap-4 py-10 text-center">
          <Icon className={`size-12 ${state === "ok" ? "text-success" : state === "pending" ? "text-warning" : "text-danger-strong"}`} />
          <h1 className="font-display text-xl font-semibold text-ink">
            {state === "ok" ? "Demo unlocked" : state === "pending" ? "Confirming your payment" : state === "failed" ? "Payment not completed" : "Payment not found"}
          </h1>
          <p className="text-sm text-muted">
            {state === "ok"
              ? "Thanks! Your access is active. We've emailed your receipt."
              : state === "pending"
                ? "Paystack hasn't confirmed the payment yet. It usually takes a moment. Don't pay again; refresh in a minute."
                : state === "failed"
                  ? "The payment was cancelled or declined, so you haven't been charged."
                  : "We couldn't find that payment."}
          </p>
          <Button asChild>
            <Link href="/demo">{state === "ok" ? "Enter the demo" : "Back to the demo page"}</Link>
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}
