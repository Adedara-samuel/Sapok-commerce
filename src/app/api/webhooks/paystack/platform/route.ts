import { platformGateway } from "@/server/payments/gateways";
import { handlePaystackWebhook } from "@/server/payments/webhooks";
import { confirmSubscriptionPayment } from "@/server/billing/subscriptions";
import { confirmDemoPass } from "@/server/marketing/demo-pass";

/** Paystack webhook for SAPOK TECH subscription payments (platform account). */
/** Paystack retries webhooks that time out; give verification and fulfilment room. */
export const maxDuration = 30;

export async function POST(req: Request) {
  let gateway;
  try {
    gateway = platformGateway();
  } catch {
    return new Response("not configured", { status: 503 });
  }
  const rawBody = await req.text();
  const out = await handlePaystackWebhook({
    rawBody,
    signature: req.headers.get("x-paystack-signature"),
    scope: "platform",
    gateway,
    // Demo-access purchases share the platform account; route them by reference prefix.
    confirm: (reference) => (reference.startsWith("DEMO-") ? confirmDemoPass(reference, gateway) : confirmSubscriptionPayment(reference, gateway)),
  });
  return new Response(out.body, { status: out.status });
}
