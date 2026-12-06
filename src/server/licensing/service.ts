import "server-only";
import type { LicenseStatus, Prisma } from "@prisma/client";
import { db, type Tx } from "../db";
import { licenseKey } from "../crypto";
import { computeLicenseStatus } from "@/lib/licensing";
import { getPlatformSettings } from "../platform/settings";

type ActorRef = { type: "system" | "platform_user" | "payment"; id?: string | null };

export async function createLicense(tx: Tx, tenantId: string, opts: { planId?: string | null; trialDays: number }) {
  const now = new Date();
  const expiresAt = opts.trialDays > 0 ? new Date(now.getTime() + opts.trialDays * 86_400_000) : now;
  const license = await tx.license.create({
    data: {
      tenantId,
      licenseKey: licenseKey(),
      status: opts.trialDays > 0 ? "TRIAL" : "EXPIRED",
      planId: opts.planId ?? null,
      startsAt: now,
      expiresAt,
    },
  });
  await tx.licenseEvent.create({
    data: { licenseId: license.id, toStatus: license.status, reason: opts.trialDays > 0 ? `${opts.trialDays}-day trial started` : "Awaiting first payment", actorType: "system" },
  });
  return license;
}

export async function transitionLicense(
  tx: Tx,
  licenseId: string,
  data: { status: LicenseStatus; reason: string; actor: ActorRef; expiresAt?: Date | null; graceEndsAt?: Date | null; planId?: string | null; suspendedReason?: string | null; metadata?: Prisma.InputJsonValue },
) {
  const current = await tx.license.findUniqueOrThrow({ where: { id: licenseId } });
  const updated = await tx.license.update({
    where: { id: licenseId },
    data: {
      status: data.status,
      ...(data.expiresAt !== undefined ? { expiresAt: data.expiresAt } : {}),
      ...(data.graceEndsAt !== undefined ? { graceEndsAt: data.graceEndsAt } : {}),
      ...(data.planId !== undefined ? { planId: data.planId } : {}),
      ...(data.suspendedReason !== undefined ? { suspendedReason: data.suspendedReason } : {}),
    },
  });
  if (current.status !== data.status || data.expiresAt !== undefined) {
    await tx.licenseEvent.create({
      data: {
        licenseId,
        fromStatus: current.status,
        toStatus: data.status,
        reason: data.reason,
        actorType: data.actor.type,
        actorId: data.actor.id ?? null,
        metadata: data.metadata,
      },
    });
  }
  return updated;
}

/**
 * Read a tenant's license, applying time-based transitions (expiry → grace → expired)
 * lazily so access decisions are correct even between scheduled job runs.
 */
export async function getEffectiveLicense(tenantId: string) {
  const license = await db.license.findUnique({ where: { tenantId } });
  if (!license) return null;
  const settings = await getPlatformSettings();
  const graceDays = license.graceDaysOverride ?? settings.graceDays;
  const next = computeLicenseStatus(license, graceDays);
  if (next.status !== license.status) {
    return transitionLicense(db, license.id, {
      status: next.status,
      graceEndsAt: next.graceEndsAt,
      reason: next.status === "GRACE_PERIOD" ? `Subscription lapsed; ${graceDays}-day grace period started` : next.status === "EXPIRED" ? "License expired" : "License renewed",
      actor: { type: "system" },
    });
  }
  return license;
}
