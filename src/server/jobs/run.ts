import "server-only";
import { processLicenseExpiry, reconcilePendingSubscriptionPayments, runRenewals, sendRenewalReminders } from "../billing/jobs";
import { expireUnpaidOrders } from "../storefront/checkout";
import { integrations } from "../env";

export const JOBS = {
  "orders.expire-unpaid": () => expireUnpaidOrders(),
  "licenses.expire": () => processLicenseExpiry(),
  "billing.reminders": () => sendRenewalReminders(),
  "billing.reconcile": () => (integrations().paystackPlatform ? reconcilePendingSubscriptionPayments() : Promise.resolve({ skipped: "Paystack not configured" })),
  "billing.renewals": () => (integrations().paystackPlatform ? runRenewals() : Promise.resolve({ skipped: "Paystack not configured" })),
} as const;

export type JobName = keyof typeof JOBS;

/** Run all (or selected) jobs. Each job is isolated: one failure never stops the others. */
export async function runJobs(only?: JobName[]) {
  const names = (only?.length ? only : (Object.keys(JOBS) as JobName[])).filter((n) => n in JOBS);
  const results: Record<string, { ok: boolean; ms: number; result?: unknown; error?: string }> = {};
  for (const name of names) {
    const t = Date.now();
    try {
      results[name] = { ok: true, ms: 0, result: await JOBS[name]() };
    } catch (e) {
      results[name] = { ok: false, ms: 0, error: (e as Error).message };
      console.error(`[job:${name}]`, e);
    }
    results[name].ms = Date.now() - t;
  }
  return results;
}
