import "server-only";
import { Errors } from "./errors";

/**
 * Fixed-window rate limiter. In-process memory by default; for multi-instance
 * deployments set REDIS_URL and swap `store` for a Redis INCR/EXPIRE adapter
 * (documented in docs/DEPLOYMENT.md). Keys must not contain raw secrets.
 */
type Bucket = { count: number; resetAt: number };
const store = new Map<string, Bucket>();
let lastSweep = Date.now();

export function rateLimit(key: string, limit: number, windowSeconds: number) {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
    lastSweep = now;
  }
  const b = store.get(key);
  if (!b || b.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1 };
  }
  b.count += 1;
  return { allowed: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}

export function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const r = rateLimit(key, limit, windowSeconds);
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
