import "server-only";
import type { SessionRealm, TokenPurpose } from "@prisma/client";
import { db, type Tx } from "../db";
import { randomToken, sha256 } from "../crypto";
import { Errors } from "../errors";

const TTL_HOURS: Record<TokenPurpose, number> = {
  VENDOR_INVITATION: 72,
  STAFF_INVITATION: 72,
  PASSWORD_RESET: 1,
  EMAIL_VERIFICATION: 48,
  GOOGLE_HANDOFF: 2 / 60, // two minutes
};

/** Issue a single-use token. Previous unused tokens for the same subject+purpose are invalidated. */
export async function issueToken(
  opts: { purpose: TokenPurpose; realm: SessionRealm; subjectId: string; tenantId?: string | null },
  tx: Tx = db,
) {
  await tx.authToken.updateMany({
    where: { subjectId: opts.subjectId, purpose: opts.purpose, usedAt: null },
    data: { usedAt: new Date() },
  });
  const token = randomToken();
  await tx.authToken.create({
    data: {
      purpose: opts.purpose,
      realm: opts.realm,
      subjectId: opts.subjectId,
      tenantId: opts.tenantId ?? null,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + TTL_HOURS[opts.purpose] * 3_600_000),
    },
  });
  return { token, expiresHours: TTL_HOURS[opts.purpose] };
}

export async function peekToken(token: string, purpose: TokenPurpose) {
  const row = await db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

/** Atomically consume a token (prevents double use under concurrency). */
export async function consumeToken(tx: Tx, token: string, purpose: TokenPurpose) {
  const hash = sha256(token);
  const row = await tx.authToken.findUnique({ where: { tokenHash: hash } });
  if (!row || row.purpose !== purpose || row.usedAt || row.expiresAt < new Date()) {
    throw Errors.validation("This link is invalid or has expired. Please request a new one.");
  }
  const res = await tx.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  if (res.count !== 1) throw Errors.validation("This link has already been used.");
  return row;
}
