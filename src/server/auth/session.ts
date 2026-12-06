import "server-only";
import { cookies, headers } from "next/headers";
import type { SessionRealm } from "@prisma/client";
import { db } from "../db";
import { randomToken, sha256 } from "../crypto";
import { env } from "../env";

/**
 * Opaque, server-side sessions per realm. Each realm uses its own cookie, so a
 * customer session can never be read as a vendor or platform session.
 * Cookies are httpOnly, SameSite=Lax, Secure in production, and host-only
 * (no Domain attribute) — a session for one store's hostname is not sent to another.
 */
export const REALM_COOKIE: Record<SessionRealm, string> = {
  PLATFORM: "sc_admin",
  VENDOR: "sc_vendor",
  CUSTOMER: "sc_shopper",
};

const REALM_TTL_HOURS: Record<SessionRealm, number> = {
  PLATFORM: 12,
  VENDOR: 24 * 7,
  CUSTOMER: 24 * 30,
};

export async function requestMeta() {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || null,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}

export async function createSession(realm: SessionRealm, subjectId: string, tenantId?: string | null) {
  const token = randomToken();
  const meta = await requestMeta();
  const expiresAt = new Date(Date.now() + REALM_TTL_HOURS[realm] * 3_600_000);
  await db.session.create({
    data: { realm, subjectId, tenantId: tenantId ?? null, tokenHash: sha256(token), expiresAt, ipAddress: meta.ip, userAgent: meta.userAgent },
  });
  const jar = await cookies();
  jar.set(REALM_COOKIE[realm], token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env().NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function readSession(realm: SessionRealm) {
  const jar = await cookies();
  const token = jar.get(REALM_COOKIE[realm])?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) } });
  if (!session || session.realm !== realm) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  // Touch at most every 5 minutes.
  if (Date.now() - session.lastSeenAt.getTime() > 5 * 60_000) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return session;
}

export async function destroySession(realm: SessionRealm) {
  const jar = await cookies();
  const token = jar.get(REALM_COOKIE[realm])?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(REALM_COOKIE[realm]);
}

/** Revoke every session for a subject (password reset, suspension). */
export async function revokeAllSessions(realm: SessionRealm, subjectId: string) {
  await db.session.deleteMany({ where: { realm, subjectId } });
}
