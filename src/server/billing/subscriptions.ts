import "server-only";
import type { BillingInterval, Prisma } from "@prisma/client";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { randomToken } from "../crypto";
import { audit, type Actor } from "../audit";
import { nextSequence } from "../sequence";
import { notify } from "../notifications/service";
import { platformGateway } from "../payments/gateways";
import type { PaymentGateway, VerifiedTransaction } from "../payments/types";
import { transitionLicense } from "../licensing/service";
import { getPlatformSettings } from "../platform/settings";
import { addInterval, INTERVAL_LABEL } from "@/lib/licensing";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export function effectivePrice(price: { amountMinor: number; promoAmountMinor: number | null; promoEndsAt: Date | null }, now = new Date()) {
  if (price.promoAmountMinor != null && (!price.promoEndsAt || price.promoEndsAt > now)) return price.promoAmountMinor;
  return price.amountMinor;
}

/**
 * Begin a subscription payment. Creates a PENDING transaction and returns the
 * Paystack checkout URL. Nothing is activated here.
 */
export async function startSubscriptionCheckout(
  tenantId: string,
  planId: string,
  interval: BillingInterval,
  actor: Actor,
  gateway: PaymentGateway = platformGateway(),
) {
  const [tenant, plan, priorPaid] = await Promise.all([
    db.tenant.findUnique({ where: { id: tenantId } }),
    db.subscriptionPlan.findUnique({ where: { id: planId }, include: { prices: true } }),
    db.subscriptionTransaction.count({ where: { tenantId, status: "SUCCESS", amountMinor: { gt: 0 } } }),
  ]);
  if (!tenant) throw Errors.notFound("Store");
  if (tenant.status === "SUSPENDED" || tenant.status === "DEACTIVATED") throw Errors.forbidden("This store cannot be billed while suspended. Contact SAPOK support.");
  if (!plan || !plan.isActive) throw Errors.validation("This plan is not available");
  const price = plan.prices.find((p) => p.interval === interval && p.isActive);
  if (!price) throw Errors.validation("This billing interval is not available for the plan");

  const amountMinor = effectivePrice(price) + (priorPaid === 0 ? plan.setupFeeMinor : 0);
  if (amountMinor <= 0) throw Errors.validation("This plan has no payable amount; contact SAPOK to activate it");

  let sub = await db.subscription.findFirst({
    where: { tenantId, planId, interval, status: { in: ["PENDING_PAYMENT", "ACTIVE", "TRIALING", "PAST_DUE"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!sub) {
    sub = await db.subscription.create({
      data: { tenantId, planId, interval, amountMinor: effectivePrice(price), currency: plan.currency, status: "PENDING_PAYMENT" },
    });
  }

  const reference = `SUB-${Date.now().toString(36).toUpperCase()}-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
  await db.subscriptionTransaction.create({
    data: { tenantId, subscriptionId: sub.id, reference, kind: priorPaid === 0 ? "initial" : "renewal", amountMinor, currency: plan.currency, status: "PENDING" },
  });

  const init = await gateway.initialize({
    email: tenant.businessEmail,
    amountMinor,
    currency: plan.currency,
    reference,
    callbackUrl: `${env().APP_URL}/vendor/billing/callback`,
    metadata: { scope: "platform_subscription", tenantId, subscriptionId: sub.id, planCode: plan.code, interval },
  });
  await audit({ actor, tenantId, action: "billing.checkout_started", entityType: "Subscription", entityId: sub.id, summary: `${plan.name} ${INTERVAL_LABEL[interval]} · ${formatMoney(amountMinor, plan.currency)}`, metadata: { reference } });
  return { reference, authorizationUrl: init.authorizationUrl };
}

/**
 * Confirm a subscription transaction. Safe to call any number of times from the
 * browser callback, the webhook and the reconciliation job: the transaction is
 * claimed atomically and only processed once. The license is activated only
 * from a server-side verification with Paystack — never from the redirect.
 */
export async function confirmSubscriptionPayment(reference: string, gateway: PaymentGateway = platformGateway()) {
  const txn = await db.subscriptionTransaction.findUnique({ where: { reference }, include: { subscription: { include: { plan: true } }, tenant: true } });
  if (!txn) throw Errors.notFound("Transaction");
  if (txn.status !== "PENDING") return { status: txn.status, alreadyProcessed: true };

  const verified = await gateway.verify(reference);
  return applyVerifiedSubscriptionTxn(txn.id, verified);
}

export async function applyVerifiedSubscriptionTxn(txnId: string, verified: VerifiedTransaction) {
  if (verified.status === "pending") return { status: "PENDING" as const, alreadyProcessed: false };

  const result = await db.$transaction(async (tx) => {
    // Atomic claim: only one concurrent caller moves PENDING → final state.
    const txn = await tx.subscriptionTransaction.findUniqueOrThrow({ where: { id: txnId }, include: { subscription: { include: { plan: true } }, tenant: true } });
    if (txn.status !== "PENDING") return { status: txn.status, alreadyProcessed: true, txn };

    const amountOk = verified.amountMinor === txn.amountMinor && verified.currency === txn.currency;
    const success = verified.status === "success" && amountOk;

    if (!success) {
      const reason = verified.status === "success" ? "Amount or currency mismatch" : (verified.gatewayResponse ?? verified.status);
      const claimed = await tx.subscriptionTransaction.updateMany({
        where: { id: txn.id, status: "PENDING" },
        data: { status: verified.status === "abandoned" ? "ABANDONED" : "FAILED", failureReason: reason, providerPayload: verified.raw as Prisma.InputJsonValue },
      });
      if (claimed.count === 0) return { status: "PROCESSED", alreadyProcessed: true, txn };
      if (txn.kind === "renewal") {
        await tx.subscription.update({ where: { id: txn.subscriptionId }, data: { status: "PAST_DUE", renewalAttempts: { increment: 1 }, lastRenewalAttempt: new Date() } });
      }
      return { status: "FAILED" as const, alreadyProcessed: false, txn, reason };
    }

    const license = await tx.license.findUnique({ where: { tenantId: txn.tenantId } });
    const now = new Date();
    // Renewals extend from the current expiry if it is still in the future.
    const base = license?.expiresAt && license.expiresAt > now && (license.status === "ACTIVE" || license.status === "GRACE_PERIOD") && license.planId === txn.subscription.planId ? license.expiresAt : now;
    const periodEnd = addInterval(base, txn.subscription.interval);
    const receiptSeq = await nextSequence(tx, "receipt");
    const receiptNumber = `SC-${now.getUTCFullYear()}-${String(receiptSeq).padStart(6, "0")}`;

    const claimed = await tx.subscriptionTransaction.updateMany({
      where: { id: txn.id, status: "PENDING" },
      data: { status: "SUCCESS", paidAt: verified.paidAt ?? now, channel: verified.channel, periodStart: base, periodEnd, receiptNumber, providerPayload: verified.raw as Prisma.InputJsonValue },
    });
    if (claimed.count === 0) return { status: "PROCESSED", alreadyProcessed: true, txn };

    await tx.subscription.update({
      where: { id: txn.subscriptionId },
      data: {
        status: "ACTIVE",
        currentPeriodStart: base,
        currentPeriodEnd: periodEnd,
        renewalAttempts: 0,
        cancelAtPeriodEnd: false,
        ...(verified.authorization?.reusable
          ? { authorizationCode: verified.authorization.code, authorizationEmail: verified.customerEmail, cardLast4: verified.authorization.last4, cardBrand: verified.authorization.brand }
          : {}),
      },
    });
    // A tenant has one live subscription: retire others (plan change).
    await tx.subscription.updateMany({
      where: { tenantId: txn.tenantId, id: { not: txn.subscriptionId }, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE", "PENDING_PAYMENT"] } },
      data: { status: "CANCELLED", cancelledAt: now },
    });
    if (license && license.status !== "SUSPENDED") {
      await transitionLicense(tx, license.id, {
        status: "ACTIVE",
        expiresAt: periodEnd,
        graceEndsAt: null,
        planId: txn.subscription.planId,
        reason: `Payment ${txn.reference} verified`,
        actor: { type: "payment", id: null },
        metadata: { reference: txn.reference },
      });
    }
    await audit({ actor: { type: "system", name: "payments" }, tenantId: txn.tenantId, action: "billing.payment_verified", entityType: "SubscriptionTransaction", entityId: txn.id, summary: `${formatMoney(txn.amountMinor, txn.currency)} for ${txn.subscription.plan.name}` }, tx);
    return { status: "SUCCESS" as const, alreadyProcessed: false, txn, periodEnd, receiptNumber };
  });

  if (!result.alreadyProcessed) {
    const t = result.txn;
    if (result.status === "SUCCESS" && "periodEnd" in result) {
      await notify({
        template: "subscription_payment",
        to: t.tenant.businessEmail,
        tenantId: t.tenantId,
        vars: { ownerName: t.tenant.ownerName, amount: formatMoney(t.amountMinor, t.currency), planName: t.subscription.plan.name, interval: INTERVAL_LABEL[t.subscription.interval], periodEnd: formatDate(result.periodEnd), receiptNumber: result.receiptNumber ?? "" },
      });
    } else if (result.status === "FAILED" && t.kind === "renewal") {
      const s = await getPlatformSettings();
      await notify({
        template: "subscription_failed",
        to: t.tenant.businessEmail,
        tenantId: t.tenantId,
        vars: { ownerName: t.tenant.ownerName, storeName: t.tenant.businessName, reason: "reason" in result ? String(result.reason) : "payment declined", graceDays: s.graceDays },
        cta: { label: "Update payment", url: `${env().APP_URL}/vendor/billing` },
      });
    }
  }
  return { status: result.status, alreadyProcessed: result.alreadyProcessed };
}

/** Super Admin manual adjustment: extend or set the license expiry (e.g. offline payment, goodwill). */
export async function adminAdjustLicense(
  tenantId: string,
  input: { action: "extend" | "suspend" | "activate" | "set_plan"; days?: number; planId?: string; reason: string },
  actor: Actor & { type: "platform_user" },
) {
  if (!input.reason.trim()) throw Errors.validation("A reason is required for manual adjustments");
  const license = await db.license.findUnique({ where: { tenantId } });
  if (!license) throw Errors.notFound("License");
  await db.$transaction(async (tx) => {
    const actorRef = { type: "platform_user" as const, id: actor.id };
    if (input.action === "extend") {
      const days = Math.max(1, Math.min(730, input.days ?? 0));
      const base = license.expiresAt && license.expiresAt > new Date() ? license.expiresAt : new Date();
      await transitionLicense(tx, license.id, {
        status: license.status === "TRIAL" ? "TRIAL" : license.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
        expiresAt: new Date(base.getTime() + days * 86_400_000),
        graceEndsAt: null,
        reason: `Extended ${days} days: ${input.reason}`,
        actor: actorRef,
      });
    } else if (input.action === "suspend") {
      await transitionLicense(tx, license.id, { status: "SUSPENDED", suspendedReason: input.reason, reason: input.reason, actor: actorRef });
    } else if (input.action === "activate") {
      await transitionLicense(tx, license.id, { status: "ACTIVE", suspendedReason: null, reason: input.reason, actor: actorRef });
    } else if (input.action === "set_plan") {
      if (!input.planId) throw Errors.validation("Choose a plan");
      await transitionLicense(tx, license.id, { status: license.status, planId: input.planId, reason: `Plan changed: ${input.reason}`, actor: actorRef, expiresAt: license.expiresAt });
    }
    await audit({ actor, tenantId, action: `license.${input.action}`, entityType: "License", entityId: license.id, summary: input.reason }, tx);
  });
}
