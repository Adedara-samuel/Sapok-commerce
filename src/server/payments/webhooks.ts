import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import type { PaymentGateway } from "./types";

type Outcome = { status: number; body: string };

/**
 * Shared Paystack webhook pipeline:
 *  1. verify the HMAC-SHA512 signature against the right secret (platform or the vendor's own),
 *  2. record the event once (unique per provider+scope+event+reference); duplicates are acknowledged,
 *  3. hand the reference to an idempotent confirmer that RE-VERIFIES with Paystack's API.
 * The webhook payload is never trusted for amounts or status.
 */
export async function handlePaystackWebhook(opts: {
  rawBody: string;
  signature: string | null;
  scope: string;
  gateway: PaymentGateway;
  confirm: (reference: string) => Promise<unknown>;
}): Promise<Outcome> {
  if (!opts.gateway.verifyWebhook(opts.rawBody, opts.signature)) return { status: 401, body: "invalid signature" };

  let payload: { event?: string; data?: { reference?: string; id?: number } };
  try {
    payload = JSON.parse(opts.rawBody);
  } catch {
    return { status: 400, body: "invalid json" };
  }
  const event = String(payload.event ?? "unknown").slice(0, 80);
  const reference = String(payload.data?.reference ?? "").slice(0, 120);
  // Only charge events carry a payment to confirm; acknowledge the rest.
  if (!reference || !event.startsWith("charge.")) return { status: 200, body: "ignored" };

  const eventKey = `${event}:${reference}`;
  let record;
  try {
    record = await db.webhookEvent.create({ data: { provider: "paystack", scope: opts.scope, eventKey, event, payload: payload as Prisma.InputJsonValue } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const existing = await db.webhookEvent.findUnique({ where: { provider_scope_eventKey: { provider: "paystack", scope: opts.scope, eventKey } } });
      if (existing?.processedAt) return { status: 200, body: "duplicate" };
      record = existing;
    } else throw e;
  }
  if (!record) return { status: 200, body: "duplicate" };

  try {
    await opts.confirm(reference);
    await db.webhookEvent.update({ where: { id: record.id }, data: { processedAt: new Date(), error: null } });
    return { status: 200, body: "ok" };
  } catch (e) {
    const message = (e as Error).message?.slice(0, 500) ?? "error";
    await db.webhookEvent.update({ where: { id: record.id }, data: { error: message } });
    // Unknown references (e.g. another integration on the same Paystack account) are acknowledged so Paystack stops retrying.
    if (/not found/i.test(message)) return { status: 200, body: "unknown reference" };
    // Transient failure: ask Paystack to retry later.
    return { status: 500, body: "retry" };
  }
}
