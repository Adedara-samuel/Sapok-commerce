import { describe, expect, it } from "vitest";
import { allowedTransitions, canTransition, ORDER_STATUSES, RELEASES_STOCK } from "@/lib/order-status";
import { slugify, subdomainSuggestions, validateSubdomainFormat } from "@/lib/slug";
import { addInterval, computeLicenseStatus, dashboardAccess, storefrontOpen } from "@/lib/licensing";
import { resolveEntitlements, UNLIMITED, withinLimit, formatLimit } from "@/lib/entitlements";
import { dayKeys, parseRange } from "@/lib/range";
import { classifyHost } from "@/lib/hosts";
import { applyBps, toMinor } from "@/lib/money";

describe("order status machine", () => {
  it("never lets a vendor mark an unpaid order as confirmed", () => {
    expect(canTransition("PENDING_PAYMENT", "CONFIRMED")).toBe(false);
    expect(allowedTransitions("PENDING_PAYMENT")).toEqual(["CANCELLED"]);
  });

  it("keeps terminal states terminal", () => {
    for (const s of ["CANCELLED", "REJECTED", "RETURNED"] as const) {
      for (const to of ORDER_STATUSES) expect(canTransition(s, to)).toBe(false);
    }
  });

  it("hides delivery steps for pickup orders and pickup steps for delivery orders", () => {
    expect(allowedTransitions("PROCESSING", "PICKUP")).not.toContain("DISPATCHED");
    expect(allowedTransitions("PROCESSING", "DELIVERY")).not.toContain("READY_FOR_PICKUP");
  });

  it("releases stock only for cancellations of unfulfilled orders", () => {
    expect(RELEASES_STOCK).toEqual(["CANCELLED", "REJECTED"]);
  });
});

describe("slugs and subdomains", () => {
  it("slugifies business names", () => {
    expect(slugify("Dara Fashion House & Co.")).toBe("dara-fashion-house-and-co");
    expect(slugify("Ọ̀yọ́ Crafts")).toBe("oyo-crafts");
  });

  it.each([
    ["ab", false],
    ["-dara", false],
    ["dara--shop", false],
    ["12345", false],
    ["admin", false],
    ["sapok", false],
    ["Dara", false],
    ["dara-fashion", true],
  ])("validates %s → %s", (label, ok) => {
    expect(validateSubdomainFormat(label).ok).toBe(ok);
  });

  it("only suggests valid alternatives", () => {
    const s = subdomainSuggestions("dara", { city: "Lagos" });
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) expect(validateSubdomainFormat(x).ok).toBe(true);
  });
});

describe("licensing", () => {
  const day = 86_400_000;
  const exp = new Date("2026-06-01T00:00:00Z");

  it("moves active licenses into grace, then to expired", () => {
    expect(computeLicenseStatus({ status: "ACTIVE", expiresAt: exp }, 7, new Date(exp.getTime() - day)).status).toBe("ACTIVE");
    expect(computeLicenseStatus({ status: "ACTIVE", expiresAt: exp }, 7, new Date(exp.getTime() + day)).status).toBe("GRACE_PERIOD");
    expect(computeLicenseStatus({ status: "ACTIVE", expiresAt: exp }, 7, new Date(exp.getTime() + 8 * day)).status).toBe("EXPIRED");
  });

  it("gives trials no grace period", () => {
    expect(computeLicenseStatus({ status: "TRIAL", expiresAt: exp }, 7, new Date(exp.getTime() + day)).status).toBe("EXPIRED");
  });

  it("keeps suspension sticky regardless of dates", () => {
    expect(computeLicenseStatus({ status: "SUSPENDED", expiresAt: new Date("2030-01-01") }, 7, exp).status).toBe("SUSPENDED");
  });

  it("restricts access but never removes data", () => {
    expect(storefrontOpen("GRACE_PERIOD")).toBe(true);
    expect(storefrontOpen("EXPIRED")).toBe(false);
    expect(dashboardAccess("EXPIRED")).toBe("billing_only");
    expect(dashboardAccess("SUSPENDED")).toBe("blocked");
  });

  it("clamps month-end renewals", () => {
    expect(addInterval(new Date("2026-01-31T00:00:00Z"), "MONTHLY").toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(addInterval(new Date("2026-03-15T00:00:00Z"), "ANNUAL").toISOString().slice(0, 10)).toBe("2027-03-15");
  });
});

describe("entitlements", () => {
  it("falls back to catalog defaults for keys a plan does not set", () => {
    const m = resolveEntitlements([{ key: "products.max", enabled: true, limit: 1000 }]);
    expect(m["products.max"].limit).toBe(1000);
    expect(m["discounts"].enabled).toBe(false);
    expect(m["staff.max"].limit).toBe(1);
  });

  it("checks limits, unlimited and disabled features", () => {
    expect(withinLimit({ enabled: true, limit: 25 }, 24)).toBe(true);
    expect(withinLimit({ enabled: true, limit: 25 }, 25)).toBe(false);
    expect(withinLimit({ enabled: true, limit: UNLIMITED }, 1e6)).toBe(true);
    expect(withinLimit({ enabled: false, limit: null }, 0)).toBe(false);
    expect(formatLimit({ enabled: true, limit: UNLIMITED })).toBe("Unlimited");
  });
});

describe("date ranges", () => {
  it("parses explicit ranges inclusively in UTC", () => {
    const r = parseRange({ from: "2026-01-01", to: "2026-01-31" });
    expect(r.days).toBe(31);
    expect(r.to.toISOString()).toBe("2026-01-31T23:59:59.999Z");
  });

  it("falls back on bad input and caps the span", () => {
    expect(parseRange({ from: "2026-02-30", to: "nope" }, 30).days).toBe(30);
    expect(parseRange({ from: "2000-01-01", to: "2026-01-01" }, 30, 366).days).toBe(366);
  });

  it("lists every day key", () => {
    expect(dayKeys(new Date("2026-01-30T00:00:00Z"), new Date("2026-02-01T23:59:59Z"))).toEqual(["2026-01-30", "2026-01-31", "2026-02-01"]);
  });
});

describe("host classification", () => {
  const cfg = { rootDomain: "sapoktech.xyz", appHosts: ["commerce.sapoktech.xyz"], demoHost: "demo.sapoktech.xyz" };
  it.each([
    ["commerce.sapoktech.xyz", { kind: "app" }],
    ["sapoktech.xyz", { kind: "app" }],
    ["demo.sapoktech.xyz", { kind: "demo" }],
    ["DaraFashion.SapokTech.xyz.", { kind: "subdomain", label: "darafashion" }],
    ["a.b.sapoktech.xyz", { kind: "app" }],
    ["shop.dara.ng", { kind: "custom", hostname: "shop.dara.ng" }],
  ])("%s", (host, kind) => {
    expect(classifyHost(host, cfg)).toEqual(kind);
  });
});

describe("money", () => {
  it("parses user amounts into kobo", () => {
    expect(toMinor("12,500.50")).toBe(1_250_050);
    expect(toMinor("₦15000")).toBe(1_500_000);
    expect(toMinor("1.234")).toBeNull();
    expect(toMinor("-5")).toBeNull();
    expect(toMinor("99999999999")).toBeNull();
  });

  it("rounds basis points half up", () => {
    expect(applyBps(1001, 5000)).toBe(501);
  });
});
