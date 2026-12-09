import "server-only";
import { db } from "../db";
import { env } from "../env";
import { randomToken } from "../crypto";
import { sendRenewalWhatsapp } from "../notifications/whatsapp";
import { notify } from "../notifications/service";
import { getEffectiveLicense } from "../licensing/service";
import { getPlatformSettings } from "../platform/settings";
import { platformGateway } from "../payments/gateways";
import type { PaymentGateway } from "../payments/types";
import { applyVerifiedSubscriptionTxn, confirmSubscriptionPayment } from "./subscriptions";
import { formatDate } from "@/lib/utils";

/**
 * Scheduled billing jobs. Run via `pnpm jobs:run` (cron) or POST /api/jobs/run
 * with the JOBS_SECRET bearer token. Each job is idempotent.
 */

export async function runRenewals(now = new Date(), gateway?: PaymentGateway) {
  const settings = await getPlatformSettings();
  const dueBy = new Date(now.getTime() + 24 * 3_600_000);
  const subs = await db.subscription.findMany({
    where: {
      status: { in: ["ACTIVE", "PAST_DUE"] },
      cancelAtPeriodEnd: false,
      authorizationCode: { not: null },
      currentPeriodEnd: { lte: dueBy },
      renewalAttempts: { lt: settings.maxRenewalAttempts },
      OR: [{ lastRenewalAttempt: null }, { lastRenewalAttempt: { lt: new Date(now.getTime() - 20 * 3_600_000) } }],
    },
    include: { tenant: true, plan: { include: { prices: true } } },
    take: 200,
  });
  let charged = 0;
  let failed = 0;
  for (const sub of subs) {
    if (sub.tenant.status !== "ACTIVE") continue;
    const gw = gateway ?? platformGateway();
    const reference = `REN-${Date.now().toString(36).toUpperCase()}-${randomToken(5).toUpperCase().replace(/[^A-Z0-9]/g, "")}`;
    const txn = await db.subscriptionTransaction.create({
      data: { tenantId: sub.tenantId, subscriptionId: sub.id, reference, kind: "renewal", amountMinor: sub.amountMinor, currency: sub.currency, status: "PENDING" },
    });
    await db.subscription.update({ where: { id: sub.id }, data: { lastRenewalAttempt: now } });
    try {
      const verified = await gw.chargeAuthorization({
        authorizationCode: sub.authorizationCode!,
        email: sub.authorizationEmail ?? sub.tenant.businessEmail,
        amountMinor: sub.amountMinor,
        currency: sub.currency,
        reference,
        metadata: { scope: "platform_subscription", tenantId: sub.tenantId, subscriptionId: sub.id, renewal: true },
      });
      const res = await applyVerifiedSubscriptionTxn(txn.id, verified);
      if (res.status === "SUCCESS") charged++;
      else failed++;
    } catch (e) {
      failed++;
      await db.subscriptionTransaction.update({ where: { id: txn.id }, data: { status: "FAILED", failureReason: (e as Error).message.slice(0, 300) } });
      await db.subscription.update({ where: { id: sub.id }, data: { status: "PAST_DUE", renewalAttempts: { increment: 1 } } });
    }
  }
  // Subscriptions set to cancel at period end
  const ended = await db.subscription.updateMany({
    where: { cancelAtPeriodEnd: true, status: { in: ["ACTIVE", "PAST_DUE"] }, currentPeriodEnd: { lt: now } },
    data: { status: "CANCELLED", cancelledAt: now },
  });
  return { considered: subs.length, charged, failed, cancelled: ended.count };
}

export async function sendRenewalReminders(now = new Date()) {
  const settings = await getPlatformSettings();
  let sent = 0;
  for (const days of settings.renewalReminderDays) {
    const from = new Date(now.getTime() + (days - 1) * 86_400_000);
    const to = new Date(now.getTime() + days * 86_400_000);
    const licenses = await db.license.findMany({
      where: { status: { in: ["ACTIVE", "TRIAL"] }, expiresAt: { gt: from, lte: to } },
      include: { tenant: true },
    });
    for (const l of licenses) {
      const recent = await db.notification.findFirst({
        where: { tenantId: l.tenantId, templateKey: "subscription_reminder", createdAt: { gt: new Date(now.getTime() - 20 * 3_600_000) } },
      });
      if (recent) continue;
      const plan = l.planId ? await db.subscriptionPlan.findUnique({ where: { id: l.planId } }) : null;
      await notify({
        template: "subscription_reminder",
        to: l.tenant.businessEmail,
        tenantId: l.tenantId,
        vars: { ownerName: l.tenant.ownerName, planName: plan?.name ?? "current", storeName: l.tenant.businessName, periodEnd: formatDate(l.expiresAt), days },
        cta: { label: "Renew now", url: `${env().APP_URL}/vendor/billing` },
      });
      await sendRenewalWhatsapp({ tenantId: l.tenantId, phone: l.tenant.phone, ownerName: l.tenant.ownerName, planName: plan?.name ?? "current", storeName: l.tenant.businessName, renewsOn: l.expiresAt });
      sent++;
    }
  }
  return { sent };
}

/** Apply time-based license transitions (active → grace → expired) and notify on expiry. */
export async function processLicenseExpiry(now = new Date()) {
  const due = await db.license.findMany({
    where: { status: { in: ["TRIAL", "ACTIVE", "GRACE_PERIOD"] }, expiresAt: { lt: now } },
    include: { tenant: true },
    take: 500,
  });
  let expired = 0;
  for (const l of due) {
    const updated = await getEffectiveLicense(l.tenantId);
    if (updated && updated.status === "EXPIRED" && l.status !== "EXPIRED") {
      expired++;
      await notify({
        template: "license_expired",
        to: l.tenant.businessEmail,
        tenantId: l.tenantId,
        vars: { ownerName: l.tenant.ownerName, storeName: l.tenant.businessName },
        cta: { label: "Renew subscription", url: `${env().APP_URL}/vendor/billing` },
      });
    }
  }
  return { checked: due.length, expired };
}

/** Re-verify PENDING subscription transactions in case a webhook or redirect was missed. */
export async function reconcilePendingSubscriptionPayments(now = new Date(), gateway?: PaymentGateway) {
  const pending = await db.subscriptionTransaction.findMany({
    where: { status: "PENDING", createdAt: { lt: new Date(now.getTime() - 10 * 60_000), gt: new Date(now.getTime() - 3 * 86_400_000) } },
    take: 100,
  });
  let resolved = 0;
  for (const t of pending) {
    try {
      const r = await confirmSubscriptionPayment(t.reference, gateway ?? platformGateway());
      if (r.status !== "PENDING") resolved++;
    } catch {
      /* provider unavailable; retry next run */
    }
  }
  const stale = await db.subscriptionTransaction.updateMany({
    where: { status: "PENDING", createdAt: { lte: new Date(now.getTime() - 3 * 86_400_000) } },
    data: { status: "ABANDONED", failureReason: "Not completed within 3 days" },
  });
  return { checked: pending.length, resolved, abandoned: stale.count };
}
