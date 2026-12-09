import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "../db";
import { Errors } from "../errors";
import { createSession, destroySession, readSession, requestMeta } from "./session";
import { LOCKOUT, verifyPassword } from "../password";
import { enforceRateLimit, LIMITS } from "../rate-limit";
import { audit } from "../audit";
import { getEffectiveLicense } from "../licensing/service";
import { dashboardAccess, type DashboardAccess, type LicenseStatusKey } from "@/lib/licensing";
import { hasPermission, type VendorPermission } from "@/lib/permissions";

export type VendorCtx = {
  user: { id: string; name: string; email: string; isOwner: boolean };
  tenant: { id: string; businessName: string; slug: string; status: string; currency: string; timezone: string };
  permissions: string[];
  roleName: string;
  license: { status: LicenseStatusKey; expiresAt: Date | null; graceEndsAt: Date | null } | null;
  access: DashboardAccess;
};

/**
 * Resolves the signed-in vendor user, their tenant and license. The tenant id
 * ALWAYS comes from the server-side session → user record, never from the request.
 */
export const getVendorContext = cache(async (): Promise<VendorCtx | null> => {
  const session = await readSession("VENDOR");
  if (!session) return null;
  const user = await db.vendorUser.findUnique({
    where: { id: session.subjectId },
    include: { role: true, tenant: true },
  });
  if (!user || user.status !== "ACTIVE" || user.tenantId !== session.tenantId) return null;
  if (user.tenant.deletedAt || user.tenant.status === "DEACTIVATED") return null;
  const license = await getEffectiveLicense(user.tenantId);
  let access: DashboardAccess = license ? dashboardAccess(license.status) : "billing_only";
  if (user.tenant.status === "SUSPENDED") access = "blocked";
  return {
    user: { id: user.id, name: user.name, email: user.email, isOwner: user.isOwner },
    tenant: {
      id: user.tenant.id,
      businessName: user.tenant.businessName,
      slug: user.tenant.slug,
      status: user.tenant.status,
      currency: user.tenant.currency,
      timezone: user.tenant.timezone,
    },
    permissions: user.isOwner ? [...user.role.permissions, "billing.manage", "staff.manage"] : user.role.permissions,
    roleName: user.role.name,
    license: license ? { status: license.status, expiresAt: license.expiresAt, graceEndsAt: license.graceEndsAt } : null,
    access,
  };
});

/** Read access (pages). Redirects to login; enforces the permission. */
export async function requireVendor(permission?: VendorPermission) {
  const ctx = await getVendorContext();
  if (!ctx) redirect("/vendor/login");
  if (permission && !hasPermission(ctx.permissions, permission)) throw Errors.forbidden();
  return ctx;
}

/** Write access (mutations): also requires an active license and an approved, active tenant. */
export async function requireVendorWrite(permission: VendorPermission, opts: { allowWhenLapsed?: boolean } = {}) {
  const ctx = await requireVendor(permission);
  if (!opts.allowWhenLapsed) {
    if (ctx.tenant.status === "SUSPENDED") throw Errors.license("Your store is suspended. Contact SAPOK support.");
    if (ctx.access !== "full") throw Errors.license("Your subscription is not active. Renew your plan to make changes.");
  }
  return ctx;
}

export function vendorActor(ctx: VendorCtx) {
  return { type: "vendor_user" as const, id: ctx.user.id, tenantId: ctx.tenant.id, name: ctx.user.name };
}

export async function vendorLogin(email: string, password: string) {
  const meta = await requestMeta();
  await enforceRateLimit(`login:vendor:${meta.ip}`, LIMITS.login.limit, LIMITS.login.window);
  const user = await db.vendorUser.findUnique({ where: { email: email.toLowerCase().trim() }, include: { tenant: true } });
  if (user?.lockedUntil && user.lockedUntil > new Date()) throw Errors.rateLimited("Account temporarily locked. Try again later.");
  const ok = await verifyPassword(user?.passwordHash, password);
  if (!user || !ok) {
    if (user) {
      const failed = user.failedLogins + 1;
      await db.vendorUser.update({
        where: { id: user.id },
        data: { failedLogins: failed, lockedUntil: failed >= LOCKOUT.maxFailures ? new Date(Date.now() + LOCKOUT.lockMinutes * 60_000) : null },
      });
    }
    throw Errors.unauthenticated("Invalid email or password");
  }
  if (user.status === "INVITED") throw Errors.unauthenticated("Please accept your invitation email to activate your account first.");
  if (user.status === "DISABLED") throw Errors.forbidden("This account has been disabled. Contact your store owner.");
  if (user.tenant.status === "DEACTIVATED" || user.tenant.deletedAt) throw Errors.forbidden("This store has been deactivated.");
  await db.vendorUser.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession("VENDOR", user.id, user.tenantId);
  await audit({ actor: { type: "vendor_user", id: user.id, tenantId: user.tenantId, name: user.name }, action: "auth.login", entityType: "VendorUser", entityId: user.id, summary: "Signed in to the store dashboard", ipAddress: meta.ip });
}

export async function vendorLogout() {
  await destroySession("VENDOR");
}
