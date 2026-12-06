import "server-only";
import { db, type Tx } from "../db";
import { Errors } from "../errors";
import { audit, type Actor } from "../audit";
import { subdomainHost, storeUrl } from "../env";
import { RESERVED_SUBDOMAINS, subdomainSuggestions, validateSubdomainFormat } from "@/lib/slug";

export type Availability = { label: string; available: boolean; reason?: string; hostname: string; suggestions: string[] };

/**
 * Availability is checked against format rules, the built-in and admin-managed
 * reserved lists, and EVERY hostname ever issued (active or retired aliases),
 * so a vendor's old address can never be claimed by someone else.
 */
export async function checkSubdomainAvailability(labelRaw: string, opts: { tenantId?: string; city?: string | null } = {}): Promise<Availability> {
  const label = labelRaw.trim().toLowerCase();
  const hostname = subdomainHost(label);
  const fmt = validateSubdomainFormat(label);
  if (!fmt.ok) return { label, available: false, reason: fmt.reason, hostname, suggestions: [] };

  const [reserved, existing] = await Promise.all([
    db.reservedSubdomain.findUnique({ where: { label } }),
    db.tenantDomain.findUnique({ where: { hostname } }),
  ]);
  if (reserved) return { label, available: false, reason: "This name is reserved by the platform", hostname, suggestions: await freeSuggestions(label, opts.city) };
  if (existing && existing.tenantId !== opts.tenantId) {
    return {
      label,
      available: false,
      reason: existing.status === "REDIRECT" ? "This address previously belonged to another store and is protected" : "This address is already taken",
      hostname,
      suggestions: await freeSuggestions(label, opts.city),
    };
  }
  return { label, available: true, hostname, suggestions: [] };
}

async function freeSuggestions(label: string, city?: string | null) {
  const candidates = subdomainSuggestions(label, { city });
  const taken = await db.tenantDomain.findMany({ where: { hostname: { in: candidates.map(subdomainHost) } }, select: { hostname: true } });
  const takenSet = new Set(taken.map((t) => t.hostname));
  return candidates.filter((c) => !takenSet.has(subdomainHost(c)) && !RESERVED_SUBDOMAINS.has(c)).slice(0, 4);
}

/** Create the primary subdomain inside the vendor-provisioning transaction. Unique index is the final guard. */
export async function createPrimarySubdomain(tx: Tx, tenantId: string, label: string) {
  return tx.tenantDomain.create({
    data: { tenantId, hostname: subdomainHost(label), label, type: "SUBDOMAIN", status: "ACTIVE", isPrimary: true, verifiedAt: new Date() },
  });
}

/**
 * Rename a store subdomain. The old hostname is kept as a REDIRECT alias
 * (301 to the new one) and stays owned by the tenant, so existing links keep working.
 */
export async function renameSubdomain(tenantId: string, newLabelRaw: string, actor: Actor) {
  const newLabel = newLabelRaw.trim().toLowerCase();
  const avail = await checkSubdomainAvailability(newLabel, { tenantId });
  if (!avail.available) throw Errors.conflict(avail.reason ?? "Subdomain unavailable");

  return db.$transaction(async (tx) => {
    const current = await tx.tenantDomain.findFirst({ where: { tenantId, type: "SUBDOMAIN", isPrimary: true } });
    if (current?.label === newLabel) return current;
    if (current) {
      await tx.tenantDomain.update({ where: { id: current.id }, data: { isPrimary: false, status: "REDIRECT", retiredAt: new Date() } });
    }
    const hostname = subdomainHost(newLabel);
    const reused = await tx.tenantDomain.findUnique({ where: { hostname } });
    const domain = reused
      ? await tx.tenantDomain.update({ where: { id: reused.id }, data: { isPrimary: true, status: "ACTIVE", retiredAt: null } })
      : await tx.tenantDomain.create({ data: { tenantId, hostname, label: newLabel, type: "SUBDOMAIN", status: "ACTIVE", isPrimary: true, verifiedAt: new Date() } });
    await tx.tenant.update({ where: { id: tenantId }, data: { slug: newLabel } });
    await audit(
      { actor, tenantId, action: "domain.renamed", entityType: "Tenant", entityId: tenantId, summary: `Subdomain changed ${current?.label ?? "—"} → ${newLabel}`, metadata: { from: current?.hostname ?? null, to: hostname } },
      tx,
    );
    return domain;
  });
}

export type ResolvedStore = {
  tenantId: string;
  slug: string;
  primaryHost: string;
  /** set when the requested host is a retired alias that must redirect */
  redirectTo: string | null;
};

/** Resolve a storefront by subdomain label or full hostname. */
export async function resolveStoreHost(input: { label?: string; hostname?: string }): Promise<ResolvedStore | null> {
  const hostname = input.hostname ?? (input.label ? subdomainHost(input.label) : null);
  if (!hostname) return null;
  const domain = await db.tenantDomain.findUnique({
    where: { hostname },
    include: { tenant: { select: { id: true, slug: true, deletedAt: true } } },
  });
  if (!domain || domain.tenant.deletedAt || domain.status === "PENDING") return null;
  const primary =
    domain.isPrimary && domain.status === "ACTIVE"
      ? domain
      : await db.tenantDomain.findFirst({ where: { tenantId: domain.tenantId, isPrimary: true, status: "ACTIVE" } });
  if (!primary) return null;
  return {
    tenantId: domain.tenantId,
    slug: domain.tenant.slug,
    primaryHost: primary.hostname,
    redirectTo: domain.id === primary.id ? null : storeUrl(primary.hostname),
  };
}

export async function primaryStoreUrl(tenantId: string) {
  const d = await db.tenantDomain.findFirst({ where: { tenantId, isPrimary: true, status: "ACTIVE" } });
  return d ? storeUrl(d.hostname) : null;
}
