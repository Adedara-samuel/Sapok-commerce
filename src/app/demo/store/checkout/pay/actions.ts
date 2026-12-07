"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/server/http";
import { Errors } from "@/server/errors";
import { currentDemoPass } from "@/server/marketing/demo-pass";
import { getDemoState } from "@/server/demo/state";
import { demoSettlePayment } from "@/server/demo/commerce";

/** Simulated payment. No request is ever made to Paystack or any provider. */
export async function simulatePaymentAction(orderNumber: string, outcome: "success" | "failed") {
  const res = await runAction(async () => {
    if (!(await currentDemoPass()).active) throw Errors.forbidden("Unlock the live demo first");
    const s = await getDemoState();
    if (!s?.shopperSignedIn) throw Errors.unauthenticated("Sign in to continue");
    demoSettlePayment(s, String(orderNumber).slice(0, 40), outcome === "success" ? "success" : "failed");
  });
  if (res.ok) redirect(`/demo/store/checkout/complete?order=${encodeURIComponent(orderNumber)}`);
  return res;
}
