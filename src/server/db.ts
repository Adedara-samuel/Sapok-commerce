import "server-only";
import { PrismaClient, type Prisma } from "@prisma/client";
import { tuneDatabaseUrl } from "./db-url";

/**
 * Production database client. The demo environment (src/server/demo) must
 * never import this module — enforced by tests/demo-isolation.test.ts.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    // Pooled (Neon/PgBouncer) URLs get the settings Prisma needs; other URLs are used as-is.
    ...(process.env.DATABASE_URL ? { datasources: { db: { url: tuneDatabaseUrl(process.env.DATABASE_URL) } } } : {}),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Either the root client or an interactive-transaction client. */
export type Tx = Prisma.TransactionClient;
