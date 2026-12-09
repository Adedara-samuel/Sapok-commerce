/**
 * Tunes the database URL for pooled, serverless connections.
 *
 * Neon's pooled host (`…-pooler.…neon.tech`), which Vercel's Neon integration
 * puts in DATABASE_URL (and which can't be edited there), runs PgBouncer in
 * transaction mode. Prisma 5 then needs `pgbouncer=true`; on Vercel each
 * function instance should also hold a single connection (`connection_limit=1`)
 * so bursts of traffic don't exhaust the pool. Values already in the URL win.
 */
export function tuneDatabaseUrl(raw: string | undefined, env: Record<string, string | undefined> = process.env): string | undefined {
  if (!raw) return raw;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw;
  }
  const pooled = url.hostname.includes("-pooler.") || url.searchParams.get("pgbouncer") === "true";
  if (!pooled) return raw;
  if (!url.searchParams.has("pgbouncer")) url.searchParams.set("pgbouncer", "true");
  if (env.VERCEL && !url.searchParams.has("connection_limit")) url.searchParams.set("connection_limit", "1");
  if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "20");
  return url.toString();
}
