import "server-only";
import { z } from "zod";
import { db } from "../db";
import { env } from "../env";
import { Errors } from "../errors";
import { hashPassword, passwordSchema } from "../password";
import { enforceRateLimit, LIMITS } from "../rate-limit";
import { audit, type Actor } from "../audit";
import { notify } from "../notifications/service";
import { consumeToken, issueToken, peekToken } from "./tokens";
import { createSession, requestMeta, revokeAllSessions } from "./session";

/* ── Vendor: invitation acceptance ─────────────────────────────────────── */

/** What the accept page shows before the user sets a password. Null when the link is unusable. */
export async function describeVendorInvitation(token: string) {
  const row = (await peekToken(token, "VENDOR_INVITATION")) ?? (await peekToken(token, "STAFF_INVITATION"));
  if (!row) return null;
  const user = await db.vendorUser.findUnique({ where: { id: row.subjectId }, include: { tenant: true, role: true } });
  if (!user || user.status === "DISABLED") return null;
  return { name: user.name, email: user.email, storeName: user.tenant.businessName, roleName: user.role.name, isOwner: user.isOwner };
}

const acceptInput = z.object({ token: z.string().min(20).max(200), password: passwordSchema, name: z.string().trim().min(2).max(120).optional() });

export async function acceptVendorInvitation(raw: z.input<typeof acceptInput>) {
  const input = acceptInput.parse(raw);
  const meta = await requestMeta();
  await enforceRateLimit(`accept:${meta.ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.window);
  const purpose = (await peekToken(input.token, "VENDOR_INVITATION")) ? "VENDOR_INVITATION" : "STAFF_INVITATION";
  const passwordHash = await hashPassword(input.password);
  const user = await db.$transaction(async (tx) => {
    const row = await consumeToken(tx, input.token, purpose);
    const u = await tx.vendorUser.findUnique({ where: { id: row.subjectId } });
    if (!u || u.status === "DISABLED") throw Errors.validation("This invitation is no longer valid.");
    const updated = await tx.vendorUser.update({
      where: { id: u.id },
      data: { passwordHash, status: "ACTIVE", failedLogins: 0, lockedUntil: null, ...(input.name ? { name: input.name } : {}) },
    });
    await audit({ actor: { type: "vendor_user", id: u.id, tenantId: u.tenantId }, tenantId: u.tenantId, action: "auth.invitation_accepted", entityType: "VendorUser", entityId: u.id, ipAddress: meta.ip }, tx);
    return updated;
  });
  await createSession("VENDOR", user.id, user.tenantId);
}

/* ── Password reset (vendor + platform) ───────────────────────────────── */

const emailSchema = z.string().trim().toLowerCase().email().max(200);

/** Always resolves the same way whether or not the account exists (no enumeration). */
export async function requestVendorPasswordReset(emailRaw: string) {
  const email = emailSchema.parse(emailRaw);
  const meta = await requestMeta();
  await enforceRateLimit(`reset:vendor:${meta.ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.window);
  const user = await db.vendorUser.findUnique({ where: { email }, include: { tenant: true } });
  if (!user || user.status !== "ACTIVE" || user.tenant.deletedAt) return;
  const { token } = await issueToken({ purpose: "PASSWORD_RESET", realm: "VENDOR", subjectId: user.id, tenantId: user.tenantId });
  await notify({
    template: "password_reset",
    to: user.email,
    tenantId: user.tenantId,
    vars: { name: user.name },
    cta: { label: "Reset password", url: `${env().APP_URL}/vendor/reset-password?token=${token}` },
  });
}

export async function requestPlatformPasswordReset(emailRaw: string) {
  const email = emailSchema.parse(emailRaw);
  const meta = await requestMeta();
  await enforceRateLimit(`reset:platform:${meta.ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.window);
  const user = await db.platformUser.findUnique({ where: { email } });
  if (!user || !user.isActive) return;
  const { token } = await issueToken({ purpose: "PASSWORD_RESET", realm: "PLATFORM", subjectId: user.id });
  await notify({
    template: "password_reset",
    to: user.email,
    vars: { name: user.name },
    cta: { label: "Reset password", url: `${env().APP_URL}/admin/reset-password?token=${token}` },
  });
}

const resetInput = z.object({ token: z.string().min(20).max(200), password: passwordSchema });

export async function resetPassword(realm: "VENDOR" | "PLATFORM" | "CUSTOMER", raw: z.input<typeof resetInput>) {
  const input = resetInput.parse(raw);
  const meta = await requestMeta();
  await enforceRateLimit(`reset-apply:${meta.ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.window);
  const passwordHash = await hashPassword(input.password);
  const subjectId = await db.$transaction(async (tx) => {
    const row = await consumeToken(tx, input.token, "PASSWORD_RESET");
    if (row.realm !== realm) throw Errors.validation("This link is invalid or has expired. Please request a new one.");
    const data = { passwordHash, failedLogins: 0, lockedUntil: null };
    if (realm === "VENDOR") await tx.vendorUser.update({ where: { id: row.subjectId }, data });
    else if (realm === "PLATFORM") await tx.platformUser.update({ where: { id: row.subjectId }, data });
    else await tx.customer.update({ where: { id: row.subjectId }, data });
    const actor: Actor =
      realm === "VENDOR" && row.tenantId
        ? { type: "vendor_user", id: row.subjectId, tenantId: row.tenantId }
        : realm === "PLATFORM"
          ? { type: "platform_user", id: row.subjectId }
          : { type: "customer", id: row.subjectId };
    await audit(
      {
        actor,
        tenantId: row.tenantId,
        action: "auth.password_reset",
        entityType: realm === "VENDOR" ? "VendorUser" : realm === "PLATFORM" ? "PlatformUser" : "Customer",
        entityId: row.subjectId,
        ipAddress: meta.ip,
      },
      tx,
    );
    return row.subjectId;
  });
  // Every existing session for this account is revoked after a reset.
  await revokeAllSessions(realm, subjectId);
}

/** Customer reset: the link points back at the store the request came from. */
export async function requestCustomerPasswordReset(tenantId: string, storeName: string, resetBaseUrl: string, emailRaw: string) {
  const email = emailSchema.parse(emailRaw);
  const meta = await requestMeta();
  await enforceRateLimit(`reset:customer:${meta.ip}`, LIMITS.passwordReset.limit, LIMITS.passwordReset.window);
  const customer = await db.customer.findUnique({ where: { email }, include: { memberships: { where: { tenantId } } } });
  if (!customer || customer.memberships.length === 0 || customer.memberships[0].isBlocked) return;
  const { token } = await issueToken({ purpose: "PASSWORD_RESET", realm: "CUSTOMER", subjectId: customer.id, tenantId });
  await notify({
    template: "password_reset",
    to: customer.email,
    tenantId,
    brand: storeName,
    vars: { name: customer.name },
    cta: { label: "Reset password", url: `${resetBaseUrl}?token=${token}` },
  });
}
