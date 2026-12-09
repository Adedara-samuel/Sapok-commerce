import { storeGateway } from "@/server/payments/gateways";
import { handlePaystackWebhook } from "@/server/payments/webhooks";
import { confirmOrderPayment } from "@/server/storefront/checkout";

/**
 * Paystack webhook for a vendor's own account (customer order payments).
 * The signature is checked with THAT vendor's secret key, so one store can
 * never confirm another store's payments.
 */
/** Paystack retries webhooks that time out; give verification and fulfilment room. */
export const maxDuration = 30;

export async function POST(req: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) return new Response("not found", { status: 404 });
  let gateway;
  try {
    gateway = await storeGateway(tenantId);
  } catch {
    return new Response("not configured", { status: 404 });
  }
  const rawBody = await req.text();
  const out = await handlePaystackWebhook({
    rawBody,
    signature: req.headers.get("x-paystack-signature"),
    scope: `store:${tenantId}`,
    gateway,
    confirm: (reference) => confirmOrderPayment(tenantId, reference, gateway),
  });
  return new Response(out.body, { status: out.status });
}
