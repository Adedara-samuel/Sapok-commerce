import "server-only";

/**
 * Minimal Redis client over Upstash's REST API (plain fetch: works on Vercel's
 * serverless and edge runtimes, no driver or open sockets). Used for shared rate
 * limits and the demo sandbox, which must survive across serverless instances.
 *
 * Configure either name pair (Vercel's Upstash integration sets the KV_* pair):
 *   KV_REST_API_URL / KV_REST_API_TOKEN
 *   UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN
 * The demo can use its own database via DEMO_KV_REST_API_URL / DEMO_KV_REST_API_TOKEN.
 */
type Conn = { url: string; token: string };
export type KvCommand = (string | number)[];

function conn(prefix: "" | "DEMO_"): Conn | null {
  const e = process.env;
  const url = (prefix ? e.DEMO_KV_REST_API_URL : e.KV_REST_API_URL || e.UPSTASH_REDIS_REST_URL) ?? "";
  const token = (prefix ? e.DEMO_KV_REST_API_TOKEN : e.KV_REST_API_TOKEN || e.UPSTASH_REDIS_REST_TOKEN) ?? "";
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export function kvConfigured() {
  return conn("") !== null;
}

/** Runs commands in one round trip. Throws on network or Redis errors (callers decide how to degrade). */
export async function kvPipeline(commands: KvCommand[], scope: "main" | "demo" = "main"): Promise<unknown[]> {
  const c = (scope === "demo" ? conn("DEMO_") : null) ?? conn("");
  if (!c) throw new Error("Redis (KV) is not configured");
  const res = await fetch(`${c.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Redis (KV) request failed: HTTP ${res.status}`);
  const rows = (await res.json()) as { result?: unknown; error?: string }[];
  const failed = rows.find((r) => r.error);
  if (failed) throw new Error(`Redis (KV) error: ${failed.error}`);
  return rows.map((r) => r.result);
}

export function kvAvailable(scope: "main" | "demo" = "main") {
  return (scope === "demo" ? conn("DEMO_") : null) !== null || conn("") !== null;
}
