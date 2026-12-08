/**
 * Integration tests run against a dedicated, disposable database (TEST_DATABASE_URL).
 * They migrate it and wipe it first, so they refuse anything that looks like real data.
 */
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

export function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Set TEST_DATABASE_URL (a separate database such as sapok_commerce_test) to run integration tests.");
  const name = new URL(url).pathname.replace(/^\//, "");
  if (url === process.env.DATABASE_URL || !/test/i.test(name)) {
    throw new Error(`Refusing to run: TEST_DATABASE_URL must be a separate database whose name contains "test" (got "${name}").`);
  }
  return url;
}

export default async function setup() {
  const url = testDatabaseUrl();
  execSync("pnpm exec prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    const tables = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    if (tables.length) await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"public"."${t.tablename}"`).join(", ")} CASCADE`);
  } finally {
    await db.$disconnect();
  }
}
