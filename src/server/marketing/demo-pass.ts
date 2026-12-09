import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { randomToken, sha256 } from "../crypto";
import { audit } from "../audit";
import { requestMeta } from "../auth/session";
import { enforceRateLimit } from "../rate-limit";
import { platformGateway } from "../payments/gateways";
import type { PaymentGateway, VerifiedTransaction } from "../payments/types";
import { getPlatformSettings } from "../platform/settings";
import { notify } from "../notifications/service";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";

/**
 * Paid access to the live demo. This is REAL billing to SAPOK TECH's own
 * Paystack account and is verified server-side; the demo environment itself
 * is fully isolated and never reads production data.
 */
export const DEMO_PASS_COOKIE = "sc_demo_pass";

const purchaseInput = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
});

async function setPassCookie(token: string) {
  (await cookies()).set(DEMO_PASS_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: env().NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 90 });
}

/**
 * The demo is priced in US dollars and charged in naira (Paystack collects NGN):
 * naira amount = dollars × the admin-set rate, rounded to whole naira.
 */
export function demoNairaMinor(usdCents: number, usdToNgnRate: number) {
  return Math.round((usdCents / 100) * usdToNgnRate) * 100;
}

export async function demoOffer() {
  const s = await getPlatformSettings();
  const feeMinor = demoNairaMinor(s.demoAccessFeeUsdCents, s.usdToNgnRate);
  return { required: s.demoPaywallEnabled && feeMinor > 0, feeMinor, currency: "NGN", usdCents: s.demoAccessFeeUsdCents, days: s.demoAccessDays };
}

/** The visitor's demo pass, if valid. */
export async function currentDemoPass() {
  const offer = await demoOffer();
  const token = (await cookies()).get(DEMO_PASS_COOKIE)?.value;
  const pass = token && token.length <= 128 ? await db.demoPass.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  const active = !!pass && pass.status === "SUCCESS" && !!pass.expiresAt && pass.expiresAt > new Date();
  return { offer, pass, active: active || !offer.required, pending: pass?.status === "PENDING" };
}

export async function startDemoPurchase(raw: z.input<typeof purchaseInput>, gateway?: PaymentGateway) {
  const input = purchaseInput.parse(raw);
  const meta = await requestMeta();
  await enforceRateLimit(`demo-pass:${meta.ip}`, 8, 60 * 60);
  const offer = await demoOffer();
  const token = randomToken(32);
  const reference = `DEMO-${Date.now().toString(36).toUpperCase()}-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, "")}`;

  if (!offer.required) {
    // Free access mode (configured by SAPOK): no payment involved.
    await db.demoPass.create({ data: { name: input.name, email: input.email, reference, amountMinor: 0, currency: offer.currency, status: "SUCCESS", tokenHash: sha256(token), accessDays: offer.days, paidAt: new Date(), expiresAt: new Date(Date.now() + offer.days * 86_400_000), ipAddress: meta.ip } });
    await setPassCookie(token);
    return { authorizationUrl: "/demo" };
  }

  const gw = gateway ?? platformGateway();
  await db.demoPass.create({ data: { name: input.name, email: input.email, reference, amountMinor: offer.feeMinor, currency: offer.currency, tokenHash: sha256(token), accessDays: offer.days, ipAddress: meta.ip } });
  const init = await gw.initialize({
    email: input.email,
    amountMinor: offer.feeMinor,
    currency: offer.currency,
    reference,
    callbackUrl: `${env().APP_URL}/demo/unlock/callback`,
    metadata: { scope: "demo_pass", name: input.name },
  });
  // The cookie is set now but grants nothing until the payment is verified.
  await setPassCookie(token);
  return { authorizationUrl: init.authorizationUrl };
}

/** Idempotent confirmation (callback and webhook). Activates only after server-side verification. */
export async function confirmDemoPass(reference: string, gateway?: PaymentGateway) {
  const pass = await db.demoPass.findUnique({ where: { reference } });
  if (!pass) throw Errors.notFound("Demo pass");
  if (pass.status !== "PENDING") return { status: pass.status, alreadyProcessed: true };
  const verified: VerifiedTransaction = await (gateway ?? platformGateway()).verify(reference);
  if (verified.status === "pending") return { status: "PENDING" as const, alreadyProcessed: false };
  const ok = verified.status === "success" && verified.amountMinor === pass.amountMinor && verified.currency === pass.currency;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + pass.accessDays * 86_400_000);
  const claimed = await db.demoPass.updateMany({
    where: { id: pass.id, status: "PENDING" },
    data: ok ? { status: "SUCCESS", paidAt: verified.paidAt ?? now, expiresAt } : { status: verified.status === "abandoned" ? "ABANDONED" : "FAILED" },
  });
  if (claimed.count === 0) return { status: "PROCESSED", alreadyProcessed: true };
  if (ok) {
    await audit({ actor: { type: "system", name: "Payments" }, action: "demo.pass_paid", entityType: "DemoPass", entityId: pass.id, summary: `${formatMoney(pass.amountMinor, pass.currency)} · ${pass.email}`, metadata: { reference } as Prisma.InputJsonValue });
    await notify({
      template: "demo_pass_paid",
      to: pass.email,
      vars: { name: pass.name, amount: formatMoney(pass.amountMinor, pass.currency), until: formatDate(expiresAt), reference },
      cta: { label: "Open the live demo", url: `${env().APP_URL}/demo` },
    });
  }
  return { status: ok ? ("SUCCESS" as const) : ("FAILED" as const), alreadyProcessed: false };
}

/** Paystack return page: confirm (idempotently) and report the pass status, without trusting the redirect. */
export async function demoPassReturn(referenceRaw: string): Promise<"ok" | "pending" | "failed" | "missing"> {
  const reference = referenceRaw.slice(0, 100);
  if (!reference.startsWith("DEMO-")) return "missing";
  const exists = await db.demoPass.findUnique({ where: { reference }, select: { id: true } });
  if (!exists) return "missing";
  try {
    await confirmDemoPass(reference);
  } catch {
    return "pending";
  }
  const p = await db.demoPass.findUnique({ where: { reference }, select: { status: true } });
  return p?.status === "SUCCESS" ? "ok" : p?.status === "PENDING" ? "pending" : "failed";
}

export async function demoPassRevenue(range: { from: Date; to: Date }) {
  const r = await db.demoPass.aggregate({ where: { status: "SUCCESS", amountMinor: { gt: 0 }, paidAt: { gte: range.from, lte: range.to } }, _sum: { amountMinor: true }, _count: { _all: true } });
  return { amountMinor: r._sum.amountMinor ?? 0, count: r._count._all };
}
