import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { PlatformRoleKey } from "@prisma/client";
import { db } from "../db";
import { Errors } from "../errors";
import { createSession, destroySession, readSession, requestMeta } from "./session";
import { LOCKOUT, verifyPassword } from "../password";
import { enforceRateLimit, LIMITS } from "../rate-limit";
import { audit } from "../audit";

export type PlatformUserCtx = { id: string; name: string; email: string; role: PlatformRoleKey };

export const getPlatformUser = cache(async (): Promise<PlatformUserCtx | null> => {
  const session = await readSession("PLATFORM");
  if (!session) return null;
  const user = await db.platformUser.findUnique({ where: { id: session.subjectId } });
  if (!user || !user.isActive) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});

/** For pages and actions: redirects to login when signed out; 403 when the role is insufficient. */
export async function requirePlatformUser(roles?: PlatformRoleKey[]) {
  const user = await getPlatformUser();
  if (!user) redirect("/admin/login");
  if (roles && !roles.includes(user.role) && user.role !== "SUPER_ADMIN") throw Errors.forbidden();
  return user;
}

export async function platformLogin(email: string, password: string) {
  const meta = await requestMeta();
  await enforceRateLimit(`login:platform:${meta.ip}`, LIMITS.login.limit, LIMITS.login.window);
  const user = await db.platformUser.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (user?.lockedUntil && user.lockedUntil > new Date()) throw Errors.rateLimited("Account temporarily locked. Try again later.");
  const ok = await verifyPassword(user?.passwordHash, password);
  if (!user || !ok || !user.isActive) {
    if (user) {
      const failed = user.failedLogins + 1;
      await db.platformUser.update({
        where: { id: user.id },
        data: { failedLogins: failed, lockedUntil: failed >= LOCKOUT.maxFailures ? new Date(Date.now() + LOCKOUT.lockMinutes * 60_000) : null },
      });
    }
    throw Errors.unauthenticated("Invalid email or password");
  }
  await db.platformUser.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await createSession("PLATFORM", user.id);
  await audit({ actor: { type: "platform_user", id: user.id, name: user.name }, action: "auth.login", entityType: "PlatformUser", entityId: user.id, summary: "Signed in to the admin console", ipAddress: meta.ip });
}

export async function platformLogout() {
  await destroySession("PLATFORM");
}
