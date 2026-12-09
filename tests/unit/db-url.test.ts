import { describe, expect, it } from "vitest";
import { tuneDatabaseUrl } from "@/server/db-url";

const NEON_POOLED = "postgresql://user:pw@ep-cool-name-123456-pooler.eu-west-2.aws.neon.tech/neondb?sslmode=require";
const NEON_DIRECT = "postgresql://user:pw@ep-cool-name-123456.eu-west-2.aws.neon.tech/neondb?sslmode=require";

describe("tuneDatabaseUrl", () => {
  it("adds PgBouncer settings to Neon's pooled URL on Vercel", () => {
    const u = new URL(tuneDatabaseUrl(NEON_POOLED, { VERCEL: "1" })!);
    expect(u.searchParams.get("pgbouncer")).toBe("true");
    expect(u.searchParams.get("connection_limit")).toBe("1");
    expect(u.searchParams.get("sslmode")).toBe("require");
    expect(u.password).toBe("pw");
  });

  it("does not cap connections outside Vercel", () => {
    const u = new URL(tuneDatabaseUrl(NEON_POOLED, {})!);
    expect(u.searchParams.get("pgbouncer")).toBe("true");
    expect(u.searchParams.has("connection_limit")).toBe(false);
  });

  it("leaves direct and local URLs untouched", () => {
    expect(tuneDatabaseUrl(NEON_DIRECT, { VERCEL: "1" })).toBe(NEON_DIRECT);
    const local = "postgresql://sapok:pw@localhost:5435/sapok_commerce?schema=public";
    expect(tuneDatabaseUrl(local, { VERCEL: "1" })).toBe(local);
  });

  it("keeps values already in the URL", () => {
    const u = new URL(tuneDatabaseUrl(`${NEON_POOLED}&connection_limit=5&pgbouncer=true`, { VERCEL: "1" })!);
    expect(u.searchParams.get("connection_limit")).toBe("5");
  });

  it("passes through empty or unparsable values", () => {
    expect(tuneDatabaseUrl(undefined)).toBeUndefined();
    expect(tuneDatabaseUrl("not a url")).toBe("not a url");
  });
});
