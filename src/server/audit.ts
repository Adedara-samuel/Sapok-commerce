import "server-only";
import type { Prisma } from "@prisma/client";
import { db, type Tx } from "./db";

export type Actor =
  | { type: "platform_user"; id: string; name?: string }
  | { type: "vendor_user"; id: string; tenantId: string; name?: string }
  | { type: "customer"; id: string; name?: string }
  | { type: "system"; id?: null; name?: string };

export async function audit(
  entry: {
    actor: Actor;
    action: string;
    entityType: string;
    entityId?: string | null;
    tenantId?: string | null;
    summary?: string;
    metadata?: Prisma.InputJsonValue;
    ipAddress?: string | null;
  },
  tx: Tx = db,
) {
  await tx.auditLog.create({
    data: {
      actorType: entry.actor.type,
      actorId: entry.actor.id ?? null,
      actorName: entry.actor.name ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      tenantId: entry.tenantId ?? ("tenantId" in entry.actor ? entry.actor.tenantId : null),
      summary: entry.summary,
      metadata: entry.metadata,
      ipAddress: entry.ipAddress ?? null,
    },
  });
}
