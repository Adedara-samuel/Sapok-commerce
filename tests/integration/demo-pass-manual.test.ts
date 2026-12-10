import { describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";

/**
 * Demo access granted by an admin from a bank-transfer receipt: the private
 * link unlocks the demo, a new link replaces the old one, and ending access works.
 */
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));

const ADMIN = { type: "platform_user" as const, id: "00000000-0000-4000-8000-000000000001", name: "Ada (Finance)" };
const tokenOf = (url: string) => url.split("/demo/access/")[1];

describe("manual demo passes", async () => {
  const dp = await import("@/server/marketing/demo-pass");

  it("grants access from a receipt and the private link unlocks the demo", async () => {
    jar.clear();
    const r = await dp.grantManualDemoPass({ name: "Tunde Bello", email: "Tunde@Example.com", amountNaira: 4170, days: 14, receiptUrl: "https://res.cloudinary.com/x/image/upload/receipt.png", note: "GTBank", sendEmail: false }, ADMIN);
    expect(r.accessUrl).toMatch(/\/demo\/access\/[A-Za-z0-9_-]{20,}$/);
    const pass = await db.demoPass.findUniqueOrThrow({ where: { id: r.id } });
    expect(pass).toMatchObject({ method: "MANUAL", status: "SUCCESS", amountMinor: 417000, email: "tunde@example.com", grantedBy: "Ada (Finance)", accessDays: 14 });
    expect(pass.tokenHash).not.toContain(tokenOf(r.accessUrl)); // only the hash is stored

    expect((await dp.currentDemoPass()).pass).toBeNull();
    expect(await dp.redeemDemoLink(tokenOf(r.accessUrl))).toBe(true);
    const now = await dp.currentDemoPass();
    expect(now.pass?.id).toBe(r.id);
  });

  it("a new link replaces the old one, and ending access locks the demo", async () => {
    jar.clear();
    const r = await dp.grantManualDemoPass({ name: "Kemi Ade", email: "kemi@example.com", amountNaira: 4170, days: 7, receiptUrl: "https://res.cloudinary.com/x/image/upload/r2.png", sendEmail: false }, ADMIN);
    const fresh = await dp.reissueDemoLink(r.id, ADMIN);
    expect(await dp.redeemDemoLink(tokenOf(r.accessUrl))).toBe(false);
    expect(await dp.redeemDemoLink(tokenOf(fresh.accessUrl))).toBe(true);

    await dp.revokeDemoPass(r.id, ADMIN);
    jar.clear();
    expect(await dp.redeemDemoLink(tokenOf(fresh.accessUrl))).toBe(false);
  });

  it("refuses a grant without a receipt", async () => {
    await expect(dp.grantManualDemoPass({ name: "No Receipt", email: "nr@example.com", amountNaira: 4170, days: 7, receiptUrl: "", sendEmail: false }, ADMIN)).rejects.toThrow();
  });
});
