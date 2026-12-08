import { createHmac, randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

// env() is parsed once, so configure it before the modules under test load.
beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

const SECRET = "sk_test_unit_only_not_a_real_key";
const sign = (body: string, secret = SECRET) => createHmac("sha512", secret).update(body).digest("hex");

describe("Paystack webhook signatures", async () => {
  const { PaystackGateway } = await import("@/server/payments/paystack");
  const gw = new PaystackGateway(SECRET, "https://paystack.invalid", (() => {
    throw new Error("no network in unit tests");
  }) as unknown as typeof fetch);
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ORD-1" } });

  it("accepts a correct HMAC-SHA512 signature", () => {
    expect(gw.verifyWebhook(body, sign(body))).toBe(true);
  });

  it("rejects missing, wrong-key and tampered signatures", () => {
    expect(gw.verifyWebhook(body, null)).toBe(false);
    expect(gw.verifyWebhook(body, sign(body, "sk_test_other"))).toBe(false);
    expect(gw.verifyWebhook(body.replace("ORD-1", "ORD-2"), sign(body))).toBe(false);
    expect(gw.verifyWebhook(body, "short")).toBe(false);
  });

  it("refuses to run without a key", () => {
    expect(() => new PaystackGateway("")).toThrow(/not configured/);
  });
});

describe("Paystack verification mapping", async () => {
  const { PaystackGateway } = await import("@/server/payments/paystack");
  const fakeFetch = (data: unknown, ok = true) =>
    (async () => new Response(JSON.stringify({ status: ok, message: ok ? "ok" : "Invalid key", data }), { status: ok ? 200 : 401 })) as unknown as typeof fetch;

  it("maps a successful transaction and keeps only safe fields in raw", async () => {
    const gw = new PaystackGateway(SECRET, "https://paystack.invalid", fakeFetch({
      reference: "ORD-1", status: "success", amount: 1_500_000, currency: "NGN", paid_at: "2026-06-01T10:00:00Z",
      channel: "card", gateway_response: "Approved", customer: { email: "a@b.co" },
      authorization: { authorization_code: "AUTH_x", reusable: true, last4: "4081", brand: "visa", bin: "408408" },
    }));
    const v = await gw.verify("ORD-1");
    expect(v).toMatchObject({ status: "success", amountMinor: 1_500_000, currency: "NGN", channel: "card" });
    expect(v.authorization?.last4).toBe("4081");
    expect(JSON.stringify(v.raw)).not.toMatch(/AUTH_x|408408|a@b\.co/);
  });

  it("treats unknown statuses as pending, never as success", async () => {
    const gw = new PaystackGateway(SECRET, "https://paystack.invalid", fakeFetch({ reference: "R", status: "ongoing", amount: 1, currency: "NGN", paid_at: null, channel: null, gateway_response: null }));
    expect((await gw.verify("R")).status).toBe("pending");
  });

  it("surfaces provider errors without leaking the key", async () => {
    const gw = new PaystackGateway(SECRET, "https://paystack.invalid", fakeFetch(null, false));
    const err = await gw.verify("R").catch((e: Error) => e);
    expect(String((err as Error).message)).toMatch(/Invalid key/);
    expect(String((err as Error).message)).not.toContain(SECRET);
  });
});

describe("secret encryption", async () => {
  const { decryptSecret, encryptSecret, safeEqual, sha256 } = await import("@/server/crypto");

  it("round-trips and never stores plaintext", () => {
    const sealed = encryptSecret("sk_live_vendor_secret");
    expect(sealed).not.toContain("sk_live_vendor_secret");
    expect(decryptSecret(sealed)).toBe("sk_live_vendor_secret");
    expect(encryptSecret("x")).not.toBe(encryptSecret("x"));
  });

  it("detects tampering", () => {
    const [v, iv, tag, ct] = encryptSecret("secret").split(".");
    const flipped = ct.slice(0, -2) + (ct.endsWith("A") ? "B" : "A") + ct.slice(-1);
    expect(() => decryptSecret([v, iv, tag, flipped].join("."))).toThrow();
  });

  it("compares in constant time and hashes deterministically", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(sha256("x")).toHaveLength(64);
  });
});
