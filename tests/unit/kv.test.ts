import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The Redis (KV) paths used on Vercel, exercised against an in-memory fake of
 * Upstash's REST pipeline API. Nothing here touches the network.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));

type Entry = { value: string; expiresAt: number | null };
function fakeUpstash() {
  const data = new Map<string, Entry>();
  let down = false;
  const live = (k: string) => {
    const e = data.get(k);
    if (e && e.expiresAt !== null && e.expiresAt <= Date.now()) data.delete(k);
    return data.get(k);
  };
  const run = (cmd: (string | number)[]): unknown => {
    const [op, key, ...args] = cmd.map(String);
    switch (op) {
      case "GET": return live(key)?.value ?? null;
      case "SET": {
        const ex = args[1] === "EX" ? Number(args[2]) : null;
        data.set(key, { value: args[0], expiresAt: ex ? Date.now() + ex * 1000 : null });
        return "OK";
      }
      case "INCR": {
        const e = live(key);
        const n = Number(e?.value ?? 0) + 1;
        data.set(key, { value: String(n), expiresAt: e?.expiresAt ?? null });
        return n;
      }
      case "EXPIRE": {
        const e = live(key);
        if (!e || (args[1] === "NX" && e.expiresAt !== null)) return 0;
        e.expiresAt = Date.now() + Number(args[0]) * 1000;
        return 1;
      }
      case "TTL": {
        const e = live(key);
        return !e ? -2 : e.expiresAt === null ? -1 : Math.ceil((e.expiresAt - Date.now()) / 1000);
      }
      default: return { error: `unsupported ${op}` };
    }
  };
  const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
    if (down) throw new Error("network down");
    expect(url).toBe("https://kv.example.test/pipeline");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    const cmds = JSON.parse(String(init.body)) as (string | number)[][];
    return new Response(JSON.stringify(cmds.map((c) => ({ result: run(c) }))), { status: 200 });
  });
  return { data, fetchImpl, setDown: (d: boolean) => (down = d) };
}

let fake: ReturnType<typeof fakeUpstash>;

beforeEach(() => {
  vi.resetModules();
  jar.clear();
  fake = fakeUpstash();
  vi.stubGlobal("fetch", fake.fetchImpl);
  vi.stubEnv("KV_REST_API_URL", "https://kv.example.test/");
  vi.stubEnv("KV_REST_API_TOKEN", "test-token");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("rate limits shared through Redis", () => {
  it("counts across calls in Redis and blocks past the limit", async () => {
    const { rateLimit, enforceRateLimit } = await import("@/server/rate-limit");
    for (let i = 0; i < 3; i++) expect((await rateLimit("login:1.2.3.4", 3, 60)).allowed).toBe(true);
    const blocked = await rateLimit("login:1.2.3.4", 3, 60);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    await expect(enforceRateLimit("login:1.2.3.4", 3, 60)).rejects.toThrow();
    expect(fake.data.get("rl:login:1.2.3.4")?.value).toBe("5");
    expect(fake.data.get("rl:login:1.2.3.4")?.expiresAt).not.toBeNull();
  });

  it("a fresh server instance sees the same count (no per-instance memory)", async () => {
    const a = await import("@/server/rate-limit");
    await a.rateLimit("reset:5.6.7.8", 2, 60);
    await a.rateLimit("reset:5.6.7.8", 2, 60);
    vi.resetModules(); // simulates another serverless instance
    const b = await import("@/server/rate-limit");
    expect((await b.rateLimit("reset:5.6.7.8", 2, 60)).allowed).toBe(false);
  });

  it("falls back to memory instead of failing when Redis is unreachable", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { rateLimit } = await import("@/server/rate-limit");
    fake.setDown(true);
    expect((await rateLimit("login:9.9.9.9", 1, 60)).allowed).toBe(true);
    expect((await rateLimit("login:9.9.9.9", 1, 60)).allowed).toBe(false);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe("demo sandbox stored in Redis", () => {
  it("survives across instances and saves changes made by demo actions", async () => {
    const s1 = await import("@/server/demo/state");
    const started = await s1.demoAction(async () => (await s1.startDemoSession()).id);
    expect(started.ok).toBe(true);
    const id = (started as { ok: true; data: string }).data;
    expect(jar.get(s1.DEMO_COOKIE)).toBe(id);
    expect(fake.data.has(`demo:${id}`)).toBe(true);

    // A different instance: memory is empty, the state comes from Redis.
    vi.resetModules();
    const s2 = await import("@/server/demo/state");
    const changed = await s2.demoAction(async () => {
      const s = (await s2.getDemoState())!;
      s.shopperSignedIn = true;
      s.wishlist.push("p-test");
    });
    expect(changed.ok).toBe(true);

    vi.resetModules();
    const s3 = await import("@/server/demo/state");
    const reread = await s3.demoAction(async () => s3.getDemoState());
    const state = (reread as { ok: true; data: Awaited<ReturnType<typeof s3.getDemoState>> }).data!;
    expect(state.id).toBe(id);
    expect(state.shopperSignedIn).toBe(true);
    expect(state.wishlist).toContain("p-test");
    // Sliding expiry: each save renews the 6-hour TTL.
    expect(fake.data.get(`demo:${id}`)!.expiresAt! - Date.now()).toBeGreaterThan(5.9 * 3600 * 1000);
  });

  it("a failed action does not save its half-made changes", async () => {
    const s = await import("@/server/demo/state");
    const started = await s.demoAction(async () => (await s.startDemoSession()).id);
    const id = (started as { ok: true; data: string }).data;
    const res = await s.demoAction(async () => {
      const st = (await s.getDemoState())!;
      st.storeOnline = false;
      throw new Error("boom");
    });
    expect(res.ok).toBe(false);
    const saved = JSON.parse(fake.data.get(`demo:${id}`)!.value);
    expect(saved.storeOnline).toBe(true);
  });
});
