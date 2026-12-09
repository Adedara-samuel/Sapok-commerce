import "server-only";
import { Errors } from "./errors";
import { kvConfigured, kvPipeline } from "./kv";
import { logEvent } from "./log";

/**
 * Fixed-window rate limiter. With Redis (KV) configured, counts are shared by
 * every server instance, which is required on Vercel, where each request may hit
 * a different instance. Without it (local development), counts are kept in this
 * process's memory. If Redis is unreachable we fall back to memory rather than
 * locking everyone out. Keys must not contain raw secrets.
 */
type Bucket = { count: number; resetAt: number };
type Result = { allowed: boolean; remaining: number; retryAfter?: number };
const memory = new Map<string, Bucket>();
let lastSweep = Date.now();
let warned = false;

function memoryHit(key: string, limit: number, windowSeconds: number): Result {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    for (const [k, b] of memory) if (b.resetAt <= now) memory.delete(k);
    lastSweep = now;
  }
  const b = memory.get(key);
  if (!b || b.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1 };
  }
  b.count += 1;
  return { allowed: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<Result> {
  if (!kvConfigured()) {
    if (!warned && process.env.NODE_ENV === "production" && process.env.VERCEL) {
      warned = true;
      logEvent("warn", "rate_limit.memory_only", { hint: "Set KV_REST_API_URL and KV_REST_API_TOKEN so limits are shared across instances" });
    }
    return memoryHit(key, limit, windowSeconds);
  }
  const k = `rl:${key}`;
  try {
    // INCR, then start the window only on the first hit (NX), then read what's left of it.
    const [count, , ttl] = (await kvPipeline([["INCR", k], ["EXPIRE", k, windowSeconds, "NX"], ["TTL", k]])) as [number, number, number];
    return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfter: ttl > 0 ? ttl : windowSeconds };
  } catch (e) {
    logEvent("error", "rate_limit.kv_failed", { error: (e as Error).message });
    return memoryHit(key, limit, windowSeconds);
  }
}

export async function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const r = await rateLimit(key, limit, windowSeconds);
  if (!r.allowed) throw Errors.rateLimited();
}

export const LIMITS = {
  login: { limit: 10, window: 15 * 60 },
  register: { limit: 5, window: 60 * 60 },
  passwordReset: { limit: 5, window: 60 * 60 },
  checkout: { limit: 20, window: 10 * 60 },
  publicApi: { limit: 120, window: 60 },
  subdomainCheck: { limit: 60, window: 60 },
} as const;
