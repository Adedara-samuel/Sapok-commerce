import "server-only";
import { db } from "../db";
import { env } from "../env";
import { decryptSecret } from "../crypto";
import { Errors } from "../errors";
import { PaystackGateway } from "./paystack";
import type { PaymentGateway } from "./types";

/** SAPOK TECH's own gateway — used ONLY for vendor subscription fees. */
export function platformGateway(): PaymentGateway {
  const e = env();
  if (!e.PAYSTACK_SECRET_KEY) throw Errors.integration("Subscription payments are not configured yet (PAYSTACK_SECRET_KEY). Contact SAPOK support.");
  return new PaystackGateway(e.PAYSTACK_SECRET_KEY, e.PAYSTACK_BASE_URL);
}

/**
 * A vendor's own gateway for customer sales, built from their encrypted credentials.
 * The platform's credentials are never used here.
 */
export async function storeGateway(tenantId: string): Promise<PaymentGateway> {
  const cfg = await db.storePaymentConfig.findUnique({ where: { tenantId_provider: { tenantId, provider: "paystack" } } });
  if (!cfg || !cfg.isEnabled || !cfg.secretKeyEnc) throw Errors.integration("This store has not set up online payments yet.");
  return new PaystackGateway(decryptSecret(cfg.secretKeyEnc), env().PAYSTACK_BASE_URL);
}

export async function storePaymentsReady(tenantId: string) {
  const cfg = await db.storePaymentConfig.findUnique({ where: { tenantId_provider: { tenantId, provider: "paystack" } } });
  return Boolean(cfg?.isEnabled && cfg.secretKeyEnc);
}
