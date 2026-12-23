// Keeps every store subdomain's saved address on the current ROOT_DOMAIN.
//
// A store's full hostname (label + "." + ROOT_DOMAIN) is saved when the store is
// created or renamed. If ROOT_DOMAIN changes (e.g. sapoktech.xyz → oja.sapoktech.xyz),
// stores saved earlier would keep the old address and stop resolving. This rewrites
// them to label.<ROOT_DOMAIN>. Safe to run on every deploy: it only touches SUBDOMAIN
// rows whose address differs, and never one whose new address is already taken.
// Custom domains are never changed.
//
// Usage: node scripts/sync-store-hosts.mjs [--dry-run]   (needs DATABASE_URL and ROOT_DOMAIN)
import { PrismaClient } from "@prisma/client";

const root = (process.env.ROOT_DOMAIN ?? "").trim().toLowerCase().replace(/\.$/, "");
const dryRun = process.argv.includes("--dry-run");

if (!root || root.startsWith("localhost") || !root.includes(".")) {
  console.log(`sync-store-hosts: ROOT_DOMAIN is "${root || "(unset)"}"; nothing to sync.`);
  process.exit(0);
}

const db = new PrismaClient();
try {
  const stale = await db.$queryRaw`
    SELECT d.label, d.hostname
    FROM "TenantDomain" d
    WHERE d.type = 'SUBDOMAIN' AND d.label IS NOT NULL AND d.hostname <> d.label || '.' || ${root}`;
  if (stale.length === 0) {
    console.log(`sync-store-hosts: all store subdomains already end in .${root}`);
  } else if (dryRun) {
    for (const r of stale) console.log(`  would move ${r.hostname} → ${r.label}.${root}`);
  } else {
    const n = await db.$executeRaw`
      UPDATE "TenantDomain" d
      SET hostname = d.label || '.' || ${root}
      WHERE d.type = 'SUBDOMAIN' AND d.label IS NOT NULL AND d.hostname <> d.label || '.' || ${root}
        AND NOT EXISTS (SELECT 1 FROM "TenantDomain" x WHERE x.hostname = d.label || '.' || ${root})`;
    console.log(`sync-store-hosts: moved ${n} of ${stale.length} store address(es) to .${root}`);
    if (n < stale.length) console.log("  (the rest already had an address on the new domain and were left as they are)");
  }
} finally {
  await db.$disconnect();
}
